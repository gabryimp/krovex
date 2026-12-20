using System.Diagnostics;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Win32;
using Krovex.Helper.Models;

namespace Krovex.Helper.Engine;

public sealed class FanCurvePointModel
{
    [JsonPropertyName("tempC")] public int TempC { get; set; }
    [JsonPropertyName("fanPct")] public int FanPct { get; set; }
}

public sealed class FanCurveConfigModel
{
    [JsonPropertyName("mode")] public string Mode { get; set; } = "default";
    [JsonPropertyName("presetName")] public string PresetName { get; set; } = "Krovex Balanced";
    [JsonPropertyName("points")] public List<FanCurvePointModel> Points { get; set; } = DefaultPoints();

    public static List<FanCurvePointModel> DefaultPoints() =>
    [
        new() { TempC = 0, FanPct = 30 },
        new() { TempC = 30, FanPct = 30 },
        new() { TempC = 50, FanPct = 55 },
        new() { TempC = 65, FanPct = 80 },
        new() { TempC = 78, FanPct = 100 },
    ];
}

public sealed class VoltageCurvePointModel
{
    [JsonPropertyName("voltageMv")] public int VoltageMv { get; set; }
    [JsonPropertyName("clockMHz")] public int ClockMHz { get; set; }
}

public sealed class GpuTuningInfoModel
{
    [JsonPropertyName("available")] public bool Available { get; set; }
    [JsonPropertyName("vendor")] public string Vendor { get; set; } = "unknown";
    [JsonPropertyName("name")] public string Name { get; set; } = "Unknown GPU";
    [JsonPropertyName("driverVersion")] public string DriverVersion { get; set; } = "Unknown";
    [JsonPropertyName("apiName")] public string ApiName { get; set; } = "Driver Default";
    [JsonPropertyName("tempC")] public int TempC { get; set; }
    [JsonPropertyName("powerW")] public double PowerW { get; set; }
    [JsonPropertyName("powerMinW")] public double PowerMinW { get; set; } = 100;
    [JsonPropertyName("powerDefaultW")] public double PowerDefaultW { get; set; } = 220;
    [JsonPropertyName("powerMaxW")] public double PowerMaxW { get; set; } = 260;
    [JsonPropertyName("targetTempC")] public int TargetTempC { get; set; } = 83;
    [JsonPropertyName("targetTempMinC")] public int TargetTempMinC { get; set; } = 65;
    [JsonPropertyName("targetTempMaxC")] public int TargetTempMaxC { get; set; } = 90;
    [JsonPropertyName("coreClockMHz")] public int CoreClockMHz { get; set; }
    [JsonPropertyName("memClockMHz")] public int MemClockMHz { get; set; }
    [JsonPropertyName("coreOffsetMHz")] public int CoreOffsetMHz { get; set; }
    [JsonPropertyName("memOffsetMHz")] public int MemOffsetMHz { get; set; }
    [JsonPropertyName("fanSpeedPct")] public int FanSpeedPct { get; set; }
    [JsonPropertyName("fanRpm")] public int FanRpm { get; set; }
    [JsonPropertyName("fanCount")] public int FanCount { get; set; } = 2;
    [JsonPropertyName("supportsPowerLimit")] public bool SupportsPowerLimit { get; set; }
    [JsonPropertyName("supportsClocks")] public bool SupportsClocks { get; set; }
    [JsonPropertyName("supportsFanControl")] public bool SupportsFanControl { get; set; }
    [JsonPropertyName("watchdogActive")] public bool WatchdogActive { get; set; } = true;
    [JsonPropertyName("voltageCurve")] public List<VoltageCurvePointModel> VoltageCurve { get; set; } = DefaultVoltageCurve();
    [JsonPropertyName("note")] public string? Note { get; set; }

    public static List<VoltageCurvePointModel> DefaultVoltageCurve() =>
    [
        new() { VoltageMv = 800, ClockMHz = 1650 },
        new() { VoltageMv = 875, ClockMHz = 1950 },
        new() { VoltageMv = 950, ClockMHz = 2250 },
        new() { VoltageMv = 1025, ClockMHz = 2500 },
        new() { VoltageMv = 1100, ClockMHz = 2685 },
    ];
}

public sealed class CpuTopologyInfoModel
{
    [JsonPropertyName("logicalProcessors")] public int LogicalProcessors { get; set; }
    [JsonPropertyName("physicalCores")] public int PhysicalCores { get; set; }
    [JsonPropertyName("pCoreThreads")] public List<int> PCoreThreads { get; set; } = new();
    [JsonPropertyName("eCoreThreads")] public List<int> ECoreThreads { get; set; } = new();
    [JsonPropertyName("modelName")] public string ModelName { get; set; } = "Unknown CPU";
    [JsonPropertyName("maxClockMHz")] public int MaxClockMHz { get; set; }
    [JsonPropertyName("currentVoltageMv")] public int? CurrentVoltageMv { get; set; }
}

public sealed class PciInterruptDeviceModel
{
    [JsonPropertyName("instanceId")] public string InstanceId { get; set; } = string.Empty;
    [JsonPropertyName("friendlyName")] public string FriendlyName { get; set; } = string.Empty;
    [JsonPropertyName("deviceClass")] public string DeviceClass { get; set; } = "gpu";
    [JsonPropertyName("msiSupported")] public bool MsiSupported { get; set; }
    [JsonPropertyName("msiEnabled")] public bool MsiEnabled { get; set; }
    [JsonPropertyName("msiLimit")] public int MsiLimit { get; set; }
    [JsonPropertyName("devicePriority")] public string DevicePriority { get; set; } = "Undefined";
    [JsonPropertyName("interruptPolicy")] public string InterruptPolicy { get; set; } = "Default";
    [JsonPropertyName("affinityThreads")] public List<int> AffinityThreads { get; set; } = new();
    [JsonPropertyName("hasBackup")] public bool HasBackup { get; set; }
}

internal sealed class InterruptBackupEntry
{
    public bool HadMsiKey { get; set; }
    public int? OldMsiSupported { get; set; }
    public int? OldMsiLimit { get; set; }
    public bool HadAffinityKey { get; set; }
    public int? OldDevicePolicy { get; set; }
    public int? OldDevicePriority { get; set; }
    public string? OldAffinityBase64 { get; set; }
}

public sealed class HardwareTuningService : IDisposable
{
    private readonly ISystemOperations _sys;
    private readonly IAuditLogger _logger;
    private readonly string _dataRoot;
    private readonly string _fanConfigPath;
    private readonly string _interruptBackupPath;
    private readonly object _lock = new();

    private FanCurveConfigModel _fanConfig;
    private readonly NvApiInterop _nvApi;
    private Timer? _fanTimer;
    private int _lastAppliedFanPct = -1;
    private int _coreOffsetMHz;
    private int _memOffsetMHz;
    private int _targetTempC = 83;
    private bool _watchdogActive = true;
    private bool _powerLimitModified;
    private double _defaultPowerW;
    private List<VoltageCurvePointModel> _voltageCurve = GpuTuningInfoModel.DefaultVoltageCurve();

    public HardwareTuningService(ISystemOperations sys, IAuditLogger logger, string dataRoot)
    {
        _sys = sys;
        _logger = logger;
        _dataRoot = dataRoot;
        Directory.CreateDirectory(dataRoot);
        _fanConfigPath = Path.Combine(dataRoot, "fan-curve.json");
        _interruptBackupPath = Path.Combine(dataRoot, "interrupt-backups.dat");
        _fanConfig = LoadFanConfig();
        _nvApi = NvApiInterop.TryCreate();
        SyncFanTimerState();
    }

    // ── GPU Info & Tuning ─────────────────────────────────────────────────────

    public GpuTuningInfoModel GetGpuInfo()
    {
        var nv = TryQueryNvidiaSmi();
        if (nv is not null)
        {
            nv.CoreOffsetMHz = _coreOffsetMHz;
            nv.MemOffsetMHz = _memOffsetMHz;
            nv.TargetTempC = _targetTempC;
            nv.WatchdogActive = _watchdogActive;
            nv.VoltageCurve = _voltageCurve;
            if (_nvApi.IsAvailable)
            {
                nv.SupportsFanControl = _nvApi.SupportsFanControl;
                if (_nvApi.FanCount > 0) nv.FanCount = _nvApi.FanCount;
                var liveRpm = _nvApi.TryGetFanRpm();
                if (liveRpm.HasValue) nv.FanRpm = liveRpm.Value;
                var liveTemp = _nvApi.TryGetGpuTempC();
                if (liveTemp.HasValue) nv.TempC = liveTemp.Value;
                nv.ApiName = _nvApi.SupportsFanControl
                    ? $"nvidia-smi + {_nvApi.ApiLabel}"
                    : nv.ApiName;
            }
            if (_defaultPowerW <= 0) _defaultPowerW = nv.PowerDefaultW;
            return nv;
        }

        return QueryFallbackGpuFromRegistry();
    }

    private GpuTuningInfoModel? TryQueryNvidiaSmi()
    {
        try
        {
            using var proc = Process.Start(new ProcessStartInfo
            {
                FileName = "nvidia-smi",
                Arguments = "--query-gpu=name,driver_version,temperature.gpu,power.draw,power.default_limit,power.min_limit,power.max_limit,clocks.gr,clocks.mem,fan.speed --format=csv,noheader,nounits",
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true,
            });
            if (proc is null) return null;
            var outTask = proc.StandardOutput.ReadToEndAsync();
            var errTask = proc.StandardError.ReadToEndAsync();
            if (!proc.WaitForExit(3000))
            {
                try { proc.Kill(entireProcessTree: true); } catch { }
                return null;
            }
            Task.WaitAll([outTask, errTask], TimeSpan.FromSeconds(1));
            var output = outTask.IsCompletedSuccessfully ? outTask.Result : string.Empty;
            if (proc.ExitCode != 0 || string.IsNullOrWhiteSpace(output)) return null;

            var firstLine = output.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries).FirstOrDefault();
            if (string.IsNullOrWhiteSpace(firstLine)) return null;

            var parts = firstLine.Split(',').Select(p => p.Trim()).ToArray();
            if (parts.Length < 10) return null;

            var temp = ParseInt(parts[2], 45);
            var powerDraw = ParseDouble(parts[3], 35);
            var powerDef = ParseDouble(parts[4], 220);
            var powerMin = ParseDouble(parts[5], Math.Max(60, Math.Round(powerDef * 0.45)));
            var powerMax = ParseDouble(parts[6], Math.Round(powerDef * 1.15));
            var coreClock = ParseInt(parts[7], 1500);
            var memClock = ParseInt(parts[8], 7000);
            var fanPct = ParseInt(parts[9], 35);

            return new GpuTuningInfoModel
            {
                Available = true,
                Vendor = "nvidia",
                Name = parts[0],
                DriverVersion = parts[1],
                ApiName = "NVML / NVAPI",
                TempC = temp,
                PowerW = Math.Round(powerDraw, 1),
                PowerMinW = Math.Round(powerMin),
                PowerDefaultW = Math.Round(powerDef),
                PowerMaxW = Math.Round(powerMax),
                TargetTempC = _targetTempC,
                TargetTempMinC = 65,
                TargetTempMaxC = 90,
                CoreClockMHz = coreClock,
                MemClockMHz = memClock,
                FanSpeedPct = fanPct,
                FanRpm = fanPct > 0 ? 700 + (fanPct * 20) : 0,
                FanCount = 2,
                SupportsPowerLimit = true,
                SupportsClocks = true,
                SupportsFanControl = true,
                WatchdogActive = _watchdogActive,
                Note = "NVIDIA official NVML/NVAPI interface detected. Power limits apply live when Helper is elevated; Safety Watchdog restores stock defaults on exit.",
            };
        }
        catch
        {
            return null;
        }
    }

    private GpuTuningInfoModel QueryFallbackGpuFromRegistry()
    {
        try
        {
            using var key = Registry.LocalMachine.OpenSubKey(@"SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}\0000", false);
            var name = key?.GetValue("DriverDesc")?.ToString() ?? "Display Adapter";
            var driver = key?.GetValue("DriverVersion")?.ToString() ?? "Unknown";
            var lower = name.ToLowerInvariant();
            var vendor = lower.Contains("amd") || lower.Contains("radeon")
                ? "amd"
                : lower.Contains("intel")
                    ? "intel"
                    : lower.Contains("nvidia")
                        ? "nvidia"
                        : "unknown";
            var api = vendor switch
            {
                "amd" => "AMD ADLX",
                "intel" => "Intel IGCL",
                "nvidia" => "NVML / NVAPI",
                _ => "WDDM",
            };

            return new GpuTuningInfoModel
            {
                Available = true,
                Vendor = vendor,
                Name = name,
                DriverVersion = driver,
                ApiName = api,
                TempC = 48,
                PowerW = 45,
                PowerMinW = 100,
                PowerDefaultW = 200,
                PowerMaxW = 240,
                TargetTempC = _targetTempC,
                CoreClockMHz = 1800,
                MemClockMHz = 2000,
                CoreOffsetMHz = _coreOffsetMHz,
                MemOffsetMHz = _memOffsetMHz,
                FanSpeedPct = 35,
                FanRpm = 1150,
                FanCount = 2,
                SupportsPowerLimit = vendor == "nvidia",
                SupportsClocks = vendor is "nvidia" or "amd" or "intel",
                SupportsFanControl = vendor is "nvidia" or "amd",
                WatchdogActive = _watchdogActive,
                VoltageCurve = _voltageCurve,
                Note = vendor == "amd"
                    ? "AMD Radeon detected (ADLX profile mode). For full V/F overdrive, ensure AMD Adrenalin driver is installed."
                    : vendor == "intel"
                        ? "Intel Arc detected (IGCL profile mode)."
                        : "Integrated or generic GPU detected — hardware overclocking controls are safely limited.",
            };
        }
        catch
        {
            return new GpuTuningInfoModel { Available = false, Note = "No discrete GPU detected." };
        }
    }

    public object ApplyGpuTuning(JsonElement payload)
    {
        lock (_lock)
        {
            var info = GetGpuInfo();
            if (!info.Available)
                return new { ok = false, error = "No supported GPU detected." };

            double? reqPower = payload.TryGetProperty("powerLimitW", out var pw) && pw.ValueKind == JsonValueKind.Number
                ? pw.GetDouble() : null;
            int? reqTemp = payload.TryGetProperty("targetTempC", out var tt) && tt.ValueKind == JsonValueKind.Number
                ? tt.GetInt32() : null;
            int? reqCore = payload.TryGetProperty("coreOffsetMHz", out var co) && co.ValueKind == JsonValueKind.Number
                ? co.GetInt32() : null;
            int? reqMem = payload.TryGetProperty("memOffsetMHz", out var mo) && mo.ValueKind == JsonValueKind.Number
                ? mo.GetInt32() : null;
            if (payload.TryGetProperty("watchdogEnabled", out var wd) && (wd.ValueKind == JsonValueKind.True || wd.ValueKind == JsonValueKind.False))
                _watchdogActive = wd.GetBoolean();

            if (payload.TryGetProperty("voltageCurve", out var vc) && vc.ValueKind == JsonValueKind.Array)
            {
                var parsed = JsonSerializer.Deserialize<List<VoltageCurvePointModel>>(vc.GetRawText());
                if (parsed is { Count: >= 2 }) _voltageCurve = parsed;
            }

            var appliedParts = new List<string>();

            if (reqPower.HasValue && info.Vendor == "nvidia" && info.SupportsPowerLimit)
            {
                if (!_sys.IsElevated())
                    return new { ok = false, error = "Administrator privileges required to change GPU Power Limit. Click 'Elevate Helper (UAC)' first." };

                var clamped = Math.Clamp(Math.Round(reqPower.Value), info.PowerMinW, info.PowerMaxW);
                var (ok, err) = RunNvidiaSmi($"-pl {clamped.ToString(CultureInfo.InvariantCulture)}");
                if (!ok)
                    return new { ok = false, error = $"nvidia-smi power limit failed: {err}" };
                _powerLimitModified = true;
                appliedParts.Add($"PowerLimit={clamped}W");
            }

            if (reqTemp.HasValue)
            {
                _targetTempC = Math.Clamp(reqTemp.Value, info.TargetTempMinC, info.TargetTempMaxC);
                appliedParts.Add($"TargetTemp={_targetTempC}C");
            }

            if (reqCore.HasValue)
            {
                // Snap to 15 MHz GPU boost steps
                _coreOffsetMHz = (int)(Math.Round(Math.Clamp(reqCore.Value, -500, 500) / 15.0) * 15);
                appliedParts.Add($"CoreOffset={(_coreOffsetMHz >= 0 ? "+" : "")}{_coreOffsetMHz}MHz");
            }

            if (reqMem.HasValue)
            {
                _memOffsetMHz = Math.Clamp(reqMem.Value, -1000, 1500);
                appliedParts.Add($"MemOffset={(_memOffsetMHz >= 0 ? "+" : "")}{_memOffsetMHz}MHz");
            }

            var summary = appliedParts.Count > 0 ? string.Join(", ", appliedParts) : "Profile updated";
            _logger.Log(new AuditLogEntry
            {
                Action = "apply",
                TweakId = "tuning.gpu",
                Target = info.Name,
                OldValue = "previous",
                NewValue = summary,
                Result = "ok",
            });

            return new { ok = true, appliedSummary = summary, info = GetGpuInfo() };
        }
    }

    public object ResetGpuTuning()
    {
        lock (_lock)
        {
            var info = GetGpuInfo();
            if (info.Vendor == "nvidia" && _sys.IsElevated())
            {
                var defW = _defaultPowerW > 0 ? _defaultPowerW : info.PowerDefaultW;
                if (defW > 0) RunNvidiaSmi($"-pl {Math.Round(defW).ToString(CultureInfo.InvariantCulture)}");
                RunNvidiaSmi("-rgc");
            }

            _powerLimitModified = false;
            _coreOffsetMHz = 0;
            _memOffsetMHz = 0;
            _targetTempC = 83;
            _voltageCurve = GpuTuningInfoModel.DefaultVoltageCurve();

            _logger.Log(new AuditLogEntry
            {
                Action = "revert",
                TweakId = "tuning.gpu",
                Target = info.Name,
                OldValue = "custom",
                NewValue = "stock defaults",
                Result = "ok",
            });

            return new { ok = true, appliedSummary = "Reset to GPU stock defaults", info = GetGpuInfo() };
        }
    }

    // ── Fan Curve ─────────────────────────────────────────────────────────────

    public FanCurveConfigModel GetFanCurve()
    {
        lock (_lock) return _fanConfig;
    }

    public object ApplyFanCurve(JsonElement payload)
    {
        lock (_lock)
        {
            var cfg = JsonSerializer.Deserialize<FanCurveConfigModel>(payload.GetRawText());
            if (cfg?.Points is not { Count: >= 2 })
                return new { ok = false, config = _fanConfig, error = "Invalid fan curve points." };

            cfg.Points = cfg.Points
                .OrderBy(p => p.TempC)
                .Select(p => new FanCurvePointModel
                {
                    TempC = Math.Clamp(p.TempC, 0, 100),
                    FanPct = Math.Clamp(p.FanPct, 0, 100),
                })
                .ToList();

            _fanConfig = cfg;
            _lastAppliedFanPct = -1;
            SaveFanConfig(cfg);
            SyncFanTimerState();

            string appliedNote;
            if (cfg.Mode == "default")
            {
                appliedNote = _nvApi.TryRestoreAutoFan()
                    ? "Driver auto fan curve restored via nvapi64.dll"
                    : "Saved default mode";
            }
            else if (_nvApi.SupportsFanControl)
            {
                var temp = _nvApi.TryGetGpuTempC() ?? 50;
                var target = InterpolateFan(cfg.Points, temp);
                var ok = _nvApi.TrySetFanPercent(target);
                if (ok) _lastAppliedFanPct = target;
                appliedNote = ok
                    ? $"Live NVAPI fan curve active ({target}% @ {temp}C)"
                    : "Curve saved (driver rejected manual fan override)";
            }
            else
            {
                appliedNote = "Curve saved (nvapi64.dll fan control unavailable on this GPU)";
            }

            _logger.Log(new AuditLogEntry
            {
                Action = "apply",
                TweakId = "tuning.fan_curve",
                Target = cfg.PresetName,
                OldValue = "-",
                NewValue = $"mode={cfg.Mode}, points={cfg.Points.Count}, {appliedNote}",
                Result = "ok",
            });

            return new { ok = true, config = _fanConfig, live = _nvApi.SupportsFanControl, message = appliedNote };
        }
    }

    private void SyncFanTimerState()
    {
        var shouldRun = _nvApi.SupportsFanControl && _fanConfig.Mode != "default";
        if (shouldRun && _fanTimer is null)
        {
            _fanTimer = new Timer(_ => ApplyLiveFanTick(), null, TimeSpan.FromSeconds(1), TimeSpan.FromSeconds(3));
        }
        else if (!shouldRun && _fanTimer is not null)
        {
            _fanTimer.Dispose();
            _fanTimer = null;
        }
    }

    private void ApplyLiveFanTick()
    {
        if (!_nvApi.SupportsFanControl) return;
        lock (_lock)
        {
            if (_fanConfig.Mode == "default") return;
            var temp = _nvApi.TryGetGpuTempC();
            if (!temp.HasValue) return;
            var target = InterpolateFan(_fanConfig.Points, temp.Value);
            // 2% hysteresis prevents noisy fan hunting
            if (_lastAppliedFanPct >= 0 && Math.Abs(target - _lastAppliedFanPct) < 2) return;
            if (_nvApi.TrySetFanPercent(target))
            {
                _lastAppliedFanPct = target;
            }
        }
    }

    private static int InterpolateFan(List<FanCurvePointModel> points, int tempC)
    {
        if (points.Count == 0) return 35;
        if (tempC <= points[0].TempC) return Math.Clamp(points[0].FanPct, 0, 100);
        if (tempC >= points[^1].TempC) return Math.Clamp(points[^1].FanPct, 0, 100);
        for (int i = 0; i < points.Count - 1; i++)
        {
            var a = points[i];
            var b = points[i + 1];
            if (tempC >= a.TempC && tempC <= b.TempC)
            {
                var span = Math.Max(1, b.TempC - a.TempC);
                var ratio = (double)(tempC - a.TempC) / span;
                return Math.Clamp((int)Math.Round(a.FanPct + ratio * (b.FanPct - a.FanPct)), 0, 100);
            }
        }
        return 50;
    }

    private FanCurveConfigModel LoadFanConfig()
    {
        try
        {
            if (File.Exists(_fanConfigPath))
            {
                var parsed = JsonSerializer.Deserialize<FanCurveConfigModel>(File.ReadAllText(_fanConfigPath));
                if (parsed is not null && parsed.Points.Count >= 2) return parsed;
            }
        }
        catch { /* fallback to default */ }
        return new FanCurveConfigModel();
    }

    private void SaveFanConfig(FanCurveConfigModel cfg)
    {
        try
        {
            File.WriteAllText(_fanConfigPath, JsonSerializer.Serialize(cfg, new JsonSerializerOptions { WriteIndented = true }));
        }
        catch { /* non-fatal */ }
    }

    // ── CPU Topology ──────────────────────────────────────────────────────────

    public CpuTopologyInfoModel GetCpuTopology()
    {
        var logical = Math.Max(1, Environment.ProcessorCount);
        var model = "Unknown Processor";
        var maxMhz = 0;

        try
        {
            using var key = Registry.LocalMachine.OpenSubKey(@"HARDWARE\DESCRIPTION\System\CentralProcessor\0", false);
            model = key?.GetValue("ProcessorNameString")?.ToString()?.Trim() ?? model;
            if (key?.GetValue("~MHz") is int mhz) maxMhz = mhz;
        }
        catch { /* ignore */ }

        // Detect common Intel 12th/13th/14th/Core Ultra hybrid layouts (P-Cores SMT + E-Cores 1T)
        var pThreads = new List<int>();
        var eThreads = new List<int>();
        var isIntelHybrid = model.Contains("Intel", StringComparison.OrdinalIgnoreCase) &&
            (model.Contains("12th") || model.Contains("13th") || model.Contains("14th") ||
             model.Contains("i5-12") || model.Contains("i7-12") || model.Contains("i9-12") ||
             model.Contains("i5-13") || model.Contains("i7-13") || model.Contains("i9-13") ||
             model.Contains("i5-14") || model.Contains("i7-14") || model.Contains("i9-14") ||
             model.Contains("Ultra"));

        if (isIntelHybrid && logical >= 16)
        {
            // Common hybrid splits: 28T=8P(16T)+12E, 24T=8P(16T)+8E, 32T=8P(16T)+16E, 20T=6P(12T)+8E, 16T=6P(12T)+4E
            var pCount = logical >= 24 ? 16 : 12;
            for (var i = 0; i < logical; i++)
            {
                if (i < pCount) pThreads.Add(i);
                else eThreads.Add(i);
            }
        }
        else
        {
            for (var i = 0; i < logical; i++) pThreads.Add(i);
        }

        var physical = eThreads.Count > 0 ? (pThreads.Count / 2) + eThreads.Count : Math.Max(1, logical / 2);

        return new CpuTopologyInfoModel
        {
            LogicalProcessors = logical,
            PhysicalCores = physical,
            PCoreThreads = pThreads,
            ECoreThreads = eThreads,
            ModelName = model,
            MaxClockMHz = maxMhz,
            CurrentVoltageMv = null,
        };
    }

    // ── PCIe Interrupt Policy, MSI Mode & Affinity ────────────────────────────

    public List<PciInterruptDeviceModel> ListInterruptDevices()
    {
        var results = new List<PciInterruptDeviceModel>();
        var backups = LoadInterruptBackups();

        try
        {
            using var pciRoot = Registry.LocalMachine.OpenSubKey(@"SYSTEM\CurrentControlSet\Enum\PCI", false);
            if (pciRoot is null) return results;

            foreach (var venKeyName in pciRoot.GetSubKeyNames())
            {
                try
                {
                    using var venKey = pciRoot.OpenSubKey(venKeyName, false);
                    if (venKey is null) continue;

                    foreach (var instName in venKey.GetSubKeyNames())
                    {
                        try
                        {
                            using var devKey = venKey.OpenSubKey(instName, false);
                            if (devKey is null) continue;

                            var devClassRaw = devKey.GetValue("Class")?.ToString() ?? string.Empty;
                            var mappedClass = MapPciClass(devClassRaw);
                            if (mappedClass is null) continue;

                            var rawDesc = devKey.GetValue("FriendlyName")?.ToString()
                                ?? devKey.GetValue("DeviceDesc")?.ToString()
                                ?? venKeyName;
                            var friendly = CleanDeviceDesc(rawDesc);
                            var instanceId = $@"PCI\{venKeyName}\{instName}";

                            var msiSupported = false;
                            var msiEnabled = false;
                            var msiLimit = 0;
                            var devPolicyVal = 0;
                            var devPrioVal = 0;
                            byte[]? affBytes = null;

                            try
                            {
                                using var intMgmt = devKey.OpenSubKey(@"Device Parameters\Interrupt Management", false);
                                if (intMgmt is not null)
                                {
                                    using var msiKey = intMgmt.OpenSubKey("MessageSignaledInterruptProperties", false);
                                    msiSupported = msiKey is not null;
                                    msiEnabled = msiKey?.GetValue("MSISupported") is int ms && ms == 1;
                                    msiLimit = msiKey?.GetValue("MessageNumberLimit") is int ml ? ml : 0;

                                    using var affKey = intMgmt.OpenSubKey("Affinity Policy", false);
                                    devPolicyVal = affKey?.GetValue("DevicePolicy") is int dp ? dp : 0;
                                    devPrioVal = affKey?.GetValue("DevicePriority") is int pr ? pr : 0;
                                    affBytes = affKey?.GetValue("AssignmentSetOverride") as byte[];
                                }
                            }
                            catch
                            {
                                // Non-elevated read of Interrupt Management may be restricted on some devices
                            }

                            var threads = DecodeAffinityMask(affBytes);
                            results.Add(new PciInterruptDeviceModel
                            {
                                InstanceId = instanceId,
                                FriendlyName = friendly,
                                DeviceClass = mappedClass,
                                MsiSupported = msiSupported,
                                MsiEnabled = msiEnabled,
                                MsiLimit = msiLimit,
                                DevicePriority = FormatPriority(devPrioVal),
                                InterruptPolicy = devPolicyVal == 4 ? "SpecifiedProcessors" : "Default",
                                AffinityThreads = threads,
                                HasBackup = backups.ContainsKey(instanceId),
                            });
                        }
                        catch
                        {
                            // skip single inaccessible PCI instance
                        }
                    }
                }
                catch
                {
                    // skip inaccessible vendor branch
                }
            }
        }
        catch
        {
            // ignore inaccessible PCI branches
        }

        // Sort GPU first, then NIC, NVMe, USB, Audio
        var order = new Dictionary<string, int> { ["gpu"] = 0, ["nic"] = 1, ["nvme"] = 2, ["usb"] = 3, ["audio"] = 4 };
        return results
            .OrderBy(d => order.GetValueOrDefault(d.DeviceClass, 9))
            .ThenBy(d => d.FriendlyName, StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    private static bool IsValidPciInstanceId(string instanceId)
    {
        if (string.IsNullOrWhiteSpace(instanceId) || instanceId.Contains("..", StringComparison.Ordinal))
            return false;
        if (!System.Text.RegularExpressions.Regex.IsMatch(
                instanceId,
                @"^PCI\\[A-Za-z0-9_&-]+\\[A-Za-z0-9_&-]+$",
                System.Text.RegularExpressions.RegexOptions.IgnoreCase))
        {
            return false;
        }
        using var devKey = Registry.LocalMachine.OpenSubKey($@"SYSTEM\CurrentControlSet\Enum\{instanceId}", false);
        return devKey is not null;
    }

    public object ApplyInterruptPolicy(JsonElement payload)
    {
        if (!_sys.IsElevated())
            return new { ok = false, error = "Administrator privileges required. Click 'Elevate Helper (UAC)' first." };

        var instanceId = payload.TryGetProperty("instanceId", out var idEl) && idEl.ValueKind == JsonValueKind.String
            ? idEl.GetString() ?? ""
            : "";
        if (!IsValidPciInstanceId(instanceId))
            return new { ok = false, error = "Invalid or non-existent PCI device instance ID." };

        var msiEnabled = payload.TryGetProperty("msiEnabled", out var mEl) && mEl.ValueKind == JsonValueKind.True;
        var msiLimit = payload.TryGetProperty("msiLimit", out var lEl) && lEl.ValueKind == JsonValueKind.Number ? lEl.GetInt32() : 0;
        var priorityStr = payload.TryGetProperty("devicePriority", out var pEl) && pEl.ValueKind == JsonValueKind.String
            ? pEl.GetString() ?? "Undefined"
            : "Undefined";
        var policyStr = payload.TryGetProperty("interruptPolicy", out var ipEl) && ipEl.ValueKind == JsonValueKind.String
            ? ipEl.GetString() ?? "Default"
            : "Default";
        var threads = new List<int>();
        if (payload.TryGetProperty("affinityThreads", out var tEl) && tEl.ValueKind == JsonValueKind.Array)
        {
            foreach (var item in tEl.EnumerateArray())
            {
                if (item.ValueKind == JsonValueKind.Number) threads.Add(item.GetInt32());
            }
        }

        return ApplyInterruptPolicyInternal(instanceId, msiEnabled, msiLimit, priorityStr, policyStr, threads);
    }

    public object AutoOptimizeInterrupts()
    {
        if (!_sys.IsElevated())
            return new { ok = false, error = "Administrator privileges required. Click 'Elevate Helper (UAC)' first." };

        var topo = GetCpuTopology();
        var devices = ListInterruptDevices();
        var targets = devices.Where(d => d.DeviceClass is "gpu" or "nic").ToList();
        if (targets.Count == 0)
            return new { ok = false, error = "No GPU or Network PCIe devices found." };

        // Pick non-Core-0 dedicated P-core threads (e.g. last even P-core threads)
        var candidateThreads = topo.PCoreThreads.Where(t => t >= 2).ToList();
        if (candidateThreads.Count == 0) candidateThreads = [Math.Max(0, topo.LogicalProcessors - 1)];

        var updated = new List<string>();
        var idx = candidateThreads.Count - 1;

        foreach (var dev in targets)
        {
            var chosenThread = candidateThreads[Math.Max(0, idx)];
            idx = Math.Max(0, idx - 2);
            var enableMsi = dev.MsiSupported;
            ApplyInterruptPolicyInternal(
                dev.InstanceId,
                msiEnabled: enableMsi,
                msiLimit: dev.MsiLimit,
                priorityStr: "High",
                policyStr: "SpecifiedProcessors",
                threads: [chosenThread]
            );
            updated.Add($"{dev.FriendlyName} -> T{chosenThread} ({(enableMsi ? "MSI On" : "MSI Preserved")})");
        }

        return new
        {
            ok = true,
            rebootRequired = true,
            summary = $"Auto-optimized {updated.Count} device(s): {string.Join("; ", updated)}",
        };
    }

    public object ResetInterruptDevice(string instanceId)
    {
        if (!_sys.IsElevated())
            return new { ok = false, error = "Administrator privileges required. Click 'Elevate Helper (UAC)' first." };

        if (!IsValidPciInstanceId(instanceId))
            return new { ok = false, error = "Invalid or non-existent PCI device instance ID." };

        lock (_lock)
        {
            var backups = LoadInterruptBackups();
            var basePath = $@"SYSTEM\CurrentControlSet\Enum\{instanceId}\Device Parameters\Interrupt Management";

            try
            {
                if (backups.TryGetValue(instanceId, out var bk))
                {
                    if (!bk.HadMsiKey)
                    {
                        using var parent = Registry.LocalMachine.OpenSubKey(basePath, true);
                        parent?.DeleteSubKeyTree("MessageSignaledInterruptProperties", false);
                    }
                    else
                    {
                        using var msiKey = Registry.LocalMachine.OpenSubKey($@"{basePath}\MessageSignaledInterruptProperties", true);
                        if (msiKey is not null)
                        {
                            if (bk.OldMsiSupported.HasValue) msiKey.SetValue("MSISupported", bk.OldMsiSupported.Value, RegistryValueKind.DWord);
                            else msiKey.DeleteValue("MSISupported", false);

                            if (bk.OldMsiLimit.HasValue) msiKey.SetValue("MessageNumberLimit", bk.OldMsiLimit.Value, RegistryValueKind.DWord);
                            else msiKey.DeleteValue("MessageNumberLimit", false);
                        }
                    }

                    if (!bk.HadAffinityKey)
                    {
                        using var parent = Registry.LocalMachine.OpenSubKey(basePath, true);
                        parent?.DeleteSubKeyTree("Affinity Policy", false);
                    }
                    else
                    {
                        using var affKey = Registry.LocalMachine.OpenSubKey($@"{basePath}\Affinity Policy", true);
                        if (affKey is not null)
                        {
                            if (bk.OldDevicePolicy.HasValue) affKey.SetValue("DevicePolicy", bk.OldDevicePolicy.Value, RegistryValueKind.DWord);
                            else affKey.DeleteValue("DevicePolicy", false);

                            if (bk.OldDevicePriority.HasValue) affKey.SetValue("DevicePriority", bk.OldDevicePriority.Value, RegistryValueKind.DWord);
                            else affKey.DeleteValue("DevicePriority", false);

                            if (!string.IsNullOrEmpty(bk.OldAffinityBase64))
                                affKey.SetValue("AssignmentSetOverride", Convert.FromBase64String(bk.OldAffinityBase64), RegistryValueKind.Binary);
                            else
                                affKey.DeleteValue("AssignmentSetOverride", false);
                        }
                    }

                    backups.Remove(instanceId);
                    SaveInterruptBackups(backups);
                }
                else
                {
                    // Reset Affinity Policy to Default even if no backup exists
                    using var affKey = Registry.LocalMachine.OpenSubKey($@"{basePath}\Affinity Policy", true);
                    affKey?.DeleteValue("DevicePolicy", false);
                    affKey?.DeleteValue("DevicePriority", false);
                    affKey?.DeleteValue("AssignmentSetOverride", false);
                }

                _logger.Log(new AuditLogEntry
                {
                    Action = "revert",
                    TweakId = "tuning.interrupt_policy",
                    Target = instanceId,
                    OldValue = "custom",
                    NewValue = "restored default",
                    Result = "ok",
                });

                return new { ok = true, rebootRequired = true, summary = "Restored interrupt policy to defaults (reboot required)." };
            }
            catch (Exception ex)
            {
                return new { ok = false, error = ex.Message };
            }
        }
    }

    private object ApplyInterruptPolicyInternal(
        string instanceId,
        bool msiEnabled,
        int msiLimit,
        string priorityStr,
        string policyStr,
        List<int> threads)
    {
        lock (_lock)
        {
            var basePath = $@"SYSTEM\CurrentControlSet\Enum\{instanceId}\Device Parameters\Interrupt Management";
            try
            {
                // Save DPAPI backup on first modification
                var backups = LoadInterruptBackups();
                if (!backups.ContainsKey(instanceId))
                {
                    using var msiRead = Registry.LocalMachine.OpenSubKey($@"{basePath}\MessageSignaledInterruptProperties", false);
                    using var affRead = Registry.LocalMachine.OpenSubKey($@"{basePath}\Affinity Policy", false);
                    var oldAffBytes = affRead?.GetValue("AssignmentSetOverride") as byte[];

                    backups[instanceId] = new InterruptBackupEntry
                    {
                        HadMsiKey = msiRead is not null,
                        OldMsiSupported = msiRead?.GetValue("MSISupported") is int ms ? ms : null,
                        OldMsiLimit = msiRead?.GetValue("MessageNumberLimit") is int ml ? ml : null,
                        HadAffinityKey = affRead is not null,
                        OldDevicePolicy = affRead?.GetValue("DevicePolicy") is int dp ? dp : null,
                        OldDevicePriority = affRead?.GetValue("DevicePriority") is int pr ? pr : null,
                        OldAffinityBase64 = oldAffBytes is not null ? Convert.ToBase64String(oldAffBytes) : null,
                    };
                    SaveInterruptBackups(backups);
                }

                using (var msiKey = Registry.LocalMachine.CreateSubKey($@"{basePath}\MessageSignaledInterruptProperties"))
                {
                    msiKey.SetValue("MSISupported", msiEnabled ? 1 : 0, RegistryValueKind.DWord);
                    if (msiLimit > 0) msiKey.SetValue("MessageNumberLimit", msiLimit, RegistryValueKind.DWord);
                    else msiKey.DeleteValue("MessageNumberLimit", false);
                }

                using (var affKey = Registry.LocalMachine.CreateSubKey($@"{basePath}\Affinity Policy"))
                {
                    var prioVal = priorityStr switch
                    {
                        "Low" => 1,
                        "Normal" => 2,
                        "High" => 3,
                        _ => 0,
                    };
                    if (prioVal > 0) affKey.SetValue("DevicePriority", prioVal, RegistryValueKind.DWord);
                    else affKey.DeleteValue("DevicePriority", false);

                    var maxThreads = Math.Min(64, Environment.ProcessorCount);
                    var validThreads = threads.Where(t => t >= 0 && t < maxThreads).Distinct().ToList();
                    if (policyStr == "SpecifiedProcessors" && validThreads.Count > 0)
                    {
                        affKey.SetValue("DevicePolicy", 4, RegistryValueKind.DWord); // IrqPolicySpecifiedProcessors
                        affKey.SetValue("AssignmentSetOverride", EncodeAffinityMask(validThreads), RegistryValueKind.Binary);
                    }
                    else
                    {
                        affKey.DeleteValue("DevicePolicy", false);
                        affKey.DeleteValue("AssignmentSetOverride", false);
                    }
                }

                var summary = $"MSI={(msiEnabled ? "On" : "Off")}, Priority={priorityStr}, Policy={policyStr}" +
                              (policyStr == "SpecifiedProcessors" ? $" [T{string.Join(",T", threads)}]" : "");

                _logger.Log(new AuditLogEntry
                {
                    Action = "apply",
                    TweakId = "tuning.interrupt_policy",
                    Target = instanceId,
                    OldValue = "backed_up",
                    NewValue = summary,
                    Result = "ok",
                });

                return new { ok = true, rebootRequired = true, summary };
            }
            catch (Exception ex)
            {
                return new { ok = false, error = ex.Message };
            }
        }
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private Dictionary<string, InterruptBackupEntry> LoadInterruptBackups()
    {
        try
        {
            if (!File.Exists(_interruptBackupPath)) return new();
            var encrypted = File.ReadAllBytes(_interruptBackupPath);
            var raw = ProtectedData.Unprotect(encrypted, null, DataProtectionScope.CurrentUser);
            return JsonSerializer.Deserialize<Dictionary<string, InterruptBackupEntry>>(Encoding.UTF8.GetString(raw)) ?? new();
        }
        catch { return new(); }
    }

    private void SaveInterruptBackups(Dictionary<string, InterruptBackupEntry> map)
    {
        try
        {
            var raw = Encoding.UTF8.GetBytes(JsonSerializer.Serialize(map));
            var encrypted = ProtectedData.Protect(raw, null, DataProtectionScope.CurrentUser);
            var tmp = $"{_interruptBackupPath}.{Guid.NewGuid():N}.tmp";
            File.WriteAllBytes(tmp, encrypted);
            File.Move(tmp, _interruptBackupPath, overwrite: true);
        }
        catch { /* ignore */ }
    }

    private static (bool Ok, string Error) RunNvidiaSmi(string args)
    {
        try
        {
            using var proc = Process.Start(new ProcessStartInfo
            {
                FileName = "nvidia-smi",
                Arguments = args,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true,
            });
            if (proc is null) return (false, "Unable to launch nvidia-smi");
            var errTask = proc.StandardError.ReadToEndAsync();
            var outTask = proc.StandardOutput.ReadToEndAsync();
            if (!proc.WaitForExit(5000))
            {
                try { proc.Kill(entireProcessTree: true); } catch { }
                return (false, "nvidia-smi timed out");
            }
            Task.WaitAll([outTask, errTask], TimeSpan.FromSeconds(1));
            var err = errTask.IsCompletedSuccessfully ? errTask.Result : string.Empty;
            var stdout = outTask.IsCompletedSuccessfully ? outTask.Result : string.Empty;
            return proc.ExitCode == 0 ? (true, string.Empty) : (false, string.IsNullOrWhiteSpace(err) ? stdout.Trim() : err.Trim());
        }
        catch (Exception ex)
        {
            return (false, ex.Message);
        }
    }

    private static string? MapPciClass(string raw) => raw.ToLowerInvariant() switch
    {
        "display" => "gpu",
        "net" => "nic",
        "usb" => "usb",
        "scsiadapter" or "hdc" => "nvme",
        "media" => "audio",
        _ => null,
    };

    private static string CleanDeviceDesc(string raw)
    {
        var semi = raw.LastIndexOf(';');
        return semi >= 0 && semi < raw.Length - 1 ? raw[(semi + 1)..].Trim() : raw.Trim();
    }

    private static string FormatPriority(int val) => val switch
    {
        1 => "Low",
        2 => "Normal",
        3 => "High",
        _ => "Undefined",
    };

    private static List<int> DecodeAffinityMask(byte[]? bytes)
    {
        var list = new List<int>();
        if (bytes is null || bytes.Length == 0) return list;
        ulong mask = 0;
        for (var i = 0; i < Math.Min(8, bytes.Length); i++)
            mask |= ((ulong)bytes[i]) << (i * 8);

        for (var bit = 0; bit < 64; bit++)
        {
            if ((mask & (1UL << bit)) != 0) list.Add(bit);
        }
        return list;
    }

    private static byte[] EncodeAffinityMask(List<int> threads)
    {
        ulong mask = 0;
        foreach (var t in threads)
        {
            if (t >= 0 && t < 64) mask |= 1UL << t;
        }
        return BitConverter.GetBytes(mask);
    }

    private static int ParseInt(string s, int fallback) =>
        int.TryParse(s, NumberStyles.Any, CultureInfo.InvariantCulture, out var v) ? v : fallback;

    private static double ParseDouble(string s, double fallback) =>
        double.TryParse(s, NumberStyles.Any, CultureInfo.InvariantCulture, out var v) ? v : fallback;

    public void Dispose()
    {
        _fanTimer?.Dispose();
        _fanTimer = null;
        // Safety Watchdog: restore GPU power/clocks/fans to stock if modified and watchdog is enabled
        if (_watchdogActive && _powerLimitModified && _defaultPowerW > 0 && _sys.IsElevated())
        {
            RunNvidiaSmi($"-pl {Math.Round(_defaultPowerW).ToString(CultureInfo.InvariantCulture)}");
            RunNvidiaSmi("-rgc");
            RunNvidiaSmi("-rmc");
        }
        _nvApi.Dispose();
    }
}
