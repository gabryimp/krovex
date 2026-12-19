using System.IO.Pipes;
using System.Security.AccessControl;
using System.Security.Cryptography;
using System.Security.Principal;
using System.Text;
using System.Text.Json;
using Krovex.Helper.Engine;
using Krovex.Helper.Models;

namespace Krovex.Helper.Ipc;

public sealed class NamedPipeServer
{
    private readonly string _pipeName;
    private readonly byte[] _sessionTokenBytes;
    private readonly TweakEngine _engine;
    private readonly BoostService _boost;
    private readonly HardwareTuningService _tuning;
    private readonly IAuditLogger _logger;
    private readonly Action? _onShutdown;

    public NamedPipeServer(
        string pipeName,
        string sessionToken,
        TweakEngine engine,
        BoostService boost,
        HardwareTuningService tuning,
        IAuditLogger logger,
        Action? onShutdown = null)
    {
        _pipeName = pipeName;
        _sessionTokenBytes = Encoding.UTF8.GetBytes(sessionToken);
        _engine = engine;
        _boost = boost;
        _tuning = tuning;
        _logger = logger;
        _onShutdown = onShutdown;
    }

    public async Task RunAsync(CancellationToken cancellationToken)
    {
        // Keep 12 concurrent pipe server instances listening so parallel requests never saturate
        var workers = Enumerable.Range(0, 12)
            .Select(_ => RunWorkerLoopAsync(cancellationToken))
            .ToArray();
        await Task.WhenAll(workers);
    }

    private async Task RunWorkerLoopAsync(CancellationToken cancellationToken)
    {
        while (!cancellationToken.IsCancellationRequested)
        {
            await using var server = CreateSecurePipe();
            try
            {
                await server.WaitForConnectionAsync(cancellationToken);
                await HandleClientAsync(server, cancellationToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }
            catch
            {
                // Keep listener alive on transient client disconnect
            }
        }
    }

    private NamedPipeServerStream CreateSecurePipe()
    {
        var security = new PipeSecurity();
        var currentUser = WindowsIdentity.GetCurrent().User;
        if (currentUser is not null)
        {
            security.AddAccessRule(new PipeAccessRule(
                currentUser,
                PipeAccessRights.FullControl,
                AccessControlType.Allow));
        }

        // Allow interactive desktop user to connect when helper is elevated via UAC/Service
        security.AddAccessRule(new PipeAccessRule(
            new SecurityIdentifier(WellKnownSidType.AuthenticatedUserSid, null),
            PipeAccessRights.ReadWrite,
            AccessControlType.Allow));

        return NamedPipeServerStreamAcl.Create(
            _pipeName,
            PipeDirection.InOut,
            maxNumberOfServerInstances: 16,
            PipeTransmissionMode.Byte,
            PipeOptions.Asynchronous,
            inBufferSize: 65536,
            outBufferSize: 65536,
            security);
    }

    private async Task HandleClientAsync(NamedPipeServerStream stream, CancellationToken ct)
    {
        using var reader = new StreamReader(stream, Encoding.UTF8, detectEncodingFromByteOrderMarks: false, leaveOpen: true);
        await using var writer = new StreamWriter(stream, new UTF8Encoding(false), leaveOpen: true) { AutoFlush = true };

        while (stream.IsConnected && !ct.IsCancellationRequested)
        {
            var line = await reader.ReadLineAsync(ct);
            if (line is null) break;
            if (string.IsNullOrWhiteSpace(line)) continue;

            PipeResponse response;
            try
            {
                var req = JsonSerializer.Deserialize<PipeRequest>(line);
                if (req is null)
                {
                    response = new PipeResponse { Ok = false, Error = "Invalid JSON request" };
                }
                else if (!VerifyToken(req.Token))
                {
                    response = new PipeResponse { Id = req.Id, Ok = false, Error = "Unauthorized session token" };
                }
                else
                {
                    response = Dispatch(req);
                }
            }
            catch (Exception ex)
            {
                response = new PipeResponse { Ok = false, Error = ex.Message };
            }

            var payload = JsonSerializer.Serialize(response);
            await writer.WriteLineAsync(payload);
        }
    }

    private bool VerifyToken(string candidate)
    {
        if (string.IsNullOrEmpty(candidate)) return false;
        var candidateBytes = Encoding.UTF8.GetBytes(candidate);
        if (candidateBytes.Length != _sessionTokenBytes.Length) return false;
        return CryptographicOperations.FixedTimeEquals(candidateBytes, _sessionTokenBytes);
    }

    private PipeResponse Dispatch(PipeRequest req)
    {
        return req.Method switch
        {
            "ping" => new PipeResponse { Id = req.Id, Ok = true, Data = "pong" },
            "shutdown" => HandleShutdown(req),
            "status" => new PipeResponse { Id = req.Id, Ok = true, Data = _engine.GetStatus() },
            "tweaks.list" => new PipeResponse { Id = req.Id, Ok = true, Data = _engine.GetAllStates() },
            "tweaks.apply" => new PipeResponse { Id = req.Id, Ok = true, Data = _engine.Apply(req.TweakId ?? "") },
            "tweaks.revert" => new PipeResponse { Id = req.Id, Ok = true, Data = _engine.Revert(req.TweakId ?? "") },
            "tweaks.applyRecommended" => new PipeResponse { Id = req.Id, Ok = true, Data = _engine.ApplyRecommended() },
            "tweaks.revertLast" => new PipeResponse { Id = req.Id, Ok = true, Data = _engine.RevertLast() },
            "tweaks.restoreAll" => new PipeResponse { Id = req.Id, Ok = true, Data = _engine.RestoreAll() },
            "logs.list" => new PipeResponse { Id = req.Id, Ok = true, Data = _logger.ReadAll() },
            "boost.status" => new PipeResponse { Id = req.Id, Ok = true, Data = _boost.GetStatus() },
            "boost.apps" => new PipeResponse { Id = req.Id, Ok = true, Data = _boost.ListClosableApps() },
            "boost.start" => HandleBoostStart(req),
            "boost.stop" => new PipeResponse { Id = req.Id, Ok = true, Data = _boost.Stop() },
            "game.applySettings" => HandleGameApplySettings(req),
            "game.setPriority" => HandleGameSetPriority(req),
            "network.applyDns" => HandleNetworkApplyDns(req),
            "network.reset" => HandleNetworkReset(req),
            "system.hwid" => new PipeResponse { Id = req.Id, Ok = true, Data = HwidProvider.Compute() },
            "system.repairHealth" => HandleSystemRepairHealth(req),
            "fivem.pcCheckStatus" => new PipeResponse { Id = req.Id, Ok = true, Data = _boost.GetFiveMPcCheckStatus() },
            "fivem.pcCheckRepair" => new PipeResponse { Id = req.Id, Ok = true, Data = _boost.RepairFiveMPcCheckServices() },
            "tuning.gpuInfo" => new PipeResponse { Id = req.Id, Ok = true, Data = _tuning.GetGpuInfo() },
            "tuning.gpuApply" => HandleTuningGpuApply(req),
            "tuning.gpuReset" => new PipeResponse { Id = req.Id, Ok = true, Data = _tuning.ResetGpuTuning() },
            "tuning.fanGet" => new PipeResponse { Id = req.Id, Ok = true, Data = _tuning.GetFanCurve() },
            "tuning.fanApply" => HandleTuningFanApply(req),
            "tuning.cpuTopology" => new PipeResponse { Id = req.Id, Ok = true, Data = _tuning.GetCpuTopology() },
            "tuning.interruptsList" => new PipeResponse { Id = req.Id, Ok = true, Data = _tuning.ListInterruptDevices() },
            "tuning.interruptsApply" => HandleTuningInterruptsApply(req),
            "tuning.interruptsAuto" => new PipeResponse { Id = req.Id, Ok = true, Data = _tuning.AutoOptimizeInterrupts() },
            "tuning.interruptsReset" => new PipeResponse { Id = req.Id, Ok = true, Data = _tuning.ResetInterruptDevice(req.TweakId ?? "") },
            _ => new PipeResponse { Id = req.Id, Ok = false, Error = $"Unknown method: {req.Method}" },
        };
    }

    private PipeResponse HandleBoostStart(PipeRequest req)
    {
        var preset = "competitive";
        var closeApps = new List<string>();
        string? gameName = null;

        if (req.Payload is JsonElement el && el.ValueKind == JsonValueKind.Object)
        {
            if (el.TryGetProperty("preset", out var p) && p.ValueKind == JsonValueKind.String)
                preset = p.GetString() ?? "competitive";
            if (el.TryGetProperty("activeGameName", out var g) && g.ValueKind == JsonValueKind.String)
                gameName = g.GetString();
            if (el.TryGetProperty("closeApps", out var apps) && apps.ValueKind == JsonValueKind.Array)
            {
                foreach (var item in apps.EnumerateArray())
                {
                    if (item.ValueKind == JsonValueKind.String)
                    {
                        var val = item.GetString();
                        if (!string.IsNullOrWhiteSpace(val)) closeApps.Add(val);
                    }
                }
            }
        }

        return new PipeResponse { Id = req.Id, Ok = true, Data = _boost.Start(preset, closeApps, gameName) };
    }

    private PipeResponse HandleShutdown(PipeRequest req)
    {
        _ = Task.Run(async () =>
        {
            await Task.Delay(50);
            _onShutdown?.Invoke();
        });
        return new PipeResponse { Id = req.Id, Ok = true, Data = "shutting_down" };
    }

    private PipeResponse HandleGameApplySettings(PipeRequest req)
    {
        if (req.Payload is not JsonElement el || el.ValueKind != JsonValueKind.Object)
            return new PipeResponse { Id = req.Id, Ok = false, Error = "Missing payload" };

        var exePath = el.TryGetProperty("exePath", out var p) && p.ValueKind == JsonValueKind.String ? p.GetString() ?? "" : "";
        var gpuHigh = el.TryGetProperty("gpuHighPerformance", out var g) && g.ValueKind == JsonValueKind.True;
        var disableFso = el.TryGetProperty("disableFso", out var f) && f.ValueKind == JsonValueKind.True;
        var ifeoHigh = el.TryGetProperty("ifeoHighPriority", out var ih) && ih.ValueKind == JsonValueKind.True;

        var ok = _boost.ApplyGameWindowsSettings(exePath, gpuHigh, disableFso, ifeoHigh);
        return new PipeResponse { Id = req.Id, Ok = true, Data = ok };
    }

    private PipeResponse HandleGameSetPriority(PipeRequest req)
    {
        if (req.Payload is not JsonElement el || el.ValueKind != JsonValueKind.Object)
            return new PipeResponse { Id = req.Id, Ok = false, Error = "Missing payload" };

        var exeName = el.TryGetProperty("exeName", out var e) ? e.GetString() ?? "" : "";
        var priority = el.TryGetProperty("priority", out var pr) ? pr.GetString() ?? "Normal" : "Normal";

        var ok = _boost.SetRunningGamePriority(exeName, priority);
        return new PipeResponse { Id = req.Id, Ok = true, Data = ok };
    }

    private PipeResponse HandleNetworkApplyDns(PipeRequest req)
    {
        if (req.Payload is not JsonElement el || el.ValueKind != JsonValueKind.Object)
            return new PipeResponse { Id = req.Id, Ok = false, Error = "Missing DNS payload" };

        var primary = el.TryGetProperty("primary", out var p) ? p.GetString() ?? "" : "";
        var secondary = el.TryGetProperty("secondary", out var s) ? s.GetString() ?? "" : "";
        var (ok, err) = _boost.ApplyCustomDns(primary, secondary);
        return new PipeResponse { Id = req.Id, Ok = true, Data = new { ok, error = err } };
    }

    private PipeResponse HandleNetworkReset(PipeRequest req)
    {
        var (ok, err) = _boost.ResetNetworkStack();
        return new PipeResponse { Id = req.Id, Ok = true, Data = new { ok, error = err } };
    }

    private PipeResponse HandleSystemRepairHealth(PipeRequest req)
    {
        var (ok, summary, err) = _boost.RepairSystemFiles();
        return new PipeResponse { Id = req.Id, Ok = true, Data = new { ok, summary, error = err } };
    }

    private PipeResponse HandleTuningGpuApply(PipeRequest req)
    {
        if (req.Payload is not JsonElement el || el.ValueKind != JsonValueKind.Object)
            return new PipeResponse { Id = req.Id, Ok = false, Error = "Missing GPU tuning payload" };
        return new PipeResponse { Id = req.Id, Ok = true, Data = _tuning.ApplyGpuTuning(el) };
    }

    private PipeResponse HandleTuningFanApply(PipeRequest req)
    {
        if (req.Payload is not JsonElement el || el.ValueKind != JsonValueKind.Object)
            return new PipeResponse { Id = req.Id, Ok = false, Error = "Missing fan curve payload" };
        return new PipeResponse { Id = req.Id, Ok = true, Data = _tuning.ApplyFanCurve(el) };
    }

    private PipeResponse HandleTuningInterruptsApply(PipeRequest req)
    {
        if (req.Payload is not JsonElement el || el.ValueKind != JsonValueKind.Object)
            return new PipeResponse { Id = req.Id, Ok = false, Error = "Missing interrupt policy payload" };
        return new PipeResponse { Id = req.Id, Ok = true, Data = _tuning.ApplyInterruptPolicy(el) };
    }
}
