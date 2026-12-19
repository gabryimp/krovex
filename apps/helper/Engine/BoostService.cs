using System.Diagnostics;
using System.Runtime.InteropServices;
using System.ServiceProcess;
using System.Text.Json.Serialization;
using Microsoft.Win32;
using Krovex.Helper.Models;

namespace Krovex.Helper.Engine;

public sealed class BoostStatusModel
{
    [JsonPropertyName("active")]
    public bool Active { get; set; }

    [JsonPropertyName("preset")]
    public string? Preset { get; set; }

    [JsonPropertyName("startedAt")]
    public string? StartedAt { get; set; }

    [JsonPropertyName("activeGameName")]
    public string? ActiveGameName { get; set; }

    [JsonPropertyName("timerResolutionActive")]
    public bool TimerResolutionActive { get; set; }

    [JsonPropertyName("previousPowerPlan")]
    public string? PreviousPowerPlan { get; set; }

    [JsonPropertyName("closedProcesses")]
    public List<string> ClosedProcesses { get; set; } = [];

    [JsonPropertyName("stepsLog")]
    public List<string> StepsLog { get; set; } = [];
}

public sealed class RunningAppCandidateModel
{
    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;

    [JsonPropertyName("processName")]
    public string ProcessName { get; set; } = string.Empty;

    [JsonPropertyName("ramMb")]
    public int RamMb { get; set; }
}

public sealed class FiveMServiceStatusModel
{
    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;

    [JsonPropertyName("displayName")]
    public string DisplayName { get; set; } = string.Empty;

    [JsonPropertyName("status")]
    public string Status { get; set; } = "Unknown";

    [JsonPropertyName("startType")]
    public string StartType { get; set; } = "Unknown";

    [JsonPropertyName("healthy")]
    public bool Healthy { get; set; }

    [JsonPropertyName("isDriver")]
    public bool IsDriver { get; set; }
}

public sealed class FiveMPcCheckReportModel
{
    [JsonPropertyName("ready")]
    public bool Ready { get; set; }

    [JsonPropertyName("defenderHealthy")]
    public bool DefenderHealthy { get; set; }

    [JsonPropertyName("checkedAt")]
    public string CheckedAt { get; set; } = DateTime.UtcNow.ToString("O");

    [JsonPropertyName("services")]
    public List<FiveMServiceStatusModel> Services { get; set; } = new();

    [JsonPropertyName("unhealthyCount")]
    public int UnhealthyCount { get; set; }

    [JsonPropertyName("error")]
    public string? Error { get; set; }
}

public sealed class BoostService : IDisposable
{
    [DllImport("winmm.dll")]
    private static extern uint timeBeginPeriod(uint uPeriod);

    [DllImport("winmm.dll")]
    private static extern uint timeEndPeriod(uint uPeriod);

    // Strictly protected Windows/system processes that Krovex must NEVER terminate
    private static readonly HashSet<string> ProtectedProcesses = new(StringComparer.OrdinalIgnoreCase)
    {
        "System", "Idle", "Registry", "smss", "csrss", "wininit", "services", "lsass",
        "svchost", "winlogon", "dwm", "explorer", "fontdrvhost", "sihost", "taskhostw",
        "RuntimeBroker", "SearchHost", "StartMenuExperienceHost", "ShellExperienceHost",
        "SecurityHealthService", "MsMpEng", "NisSrv", "audiodg", "spoolsv", "WmiPrvSE",
        "conhost", "Krovex.Helper", "electron", "krovex",
    };

    // Whitelisted common user-facing background apps safe to close on user request
    private static readonly Dictionary<string, string> KnownBackgroundApps = new(StringComparer.OrdinalIgnoreCase)
    {
        ["chrome"] = "Google Chrome",
        ["msedge"] = "Microsoft Edge",
        ["firefox"] = "Mozilla Firefox",
        ["brave"] = "Brave Browser",
        ["opera"] = "Opera Browser",
        ["Discord"] = "Discord",
        ["Spotify"] = "Spotify",
        ["Teams"] = "Microsoft Teams",
        ["ms-teams"] = "Microsoft Teams",
        ["Slack"] = "Slack",
        ["OneDrive"] = "Microsoft OneDrive",
        ["EpicGamesLauncher"] = "Epic Games Launcher",
        ["EADesktop"] = "EA App",
        ["upc"] = "Ubisoft Connect",
        ["Battle.net"] = "Battle.net",
        ["AdobeIPCBroker"] = "Adobe Creative Cloud",
        ["obs64"] = "OBS Studio",
        ["WallpaperEngine"] = "Wallpaper Engine",
        ["wallpaper32"] = "Wallpaper Engine",
        ["wallpaper64"] = "Wallpaper Engine",
    };

    private readonly ISystemOperations _sys;
    private readonly IAuditLogger _logger;
    private readonly object _lock = new();
    private readonly BoostStatusModel _status = new();

    public BoostService(ISystemOperations sys, IAuditLogger logger)
    {
        _sys = sys;
        _logger = logger;
    }

    public BoostStatusModel GetStatus()
    {
        lock (_lock)
        {
            return new BoostStatusModel
            {
                Active = _status.Active,
                Preset = _status.Preset,
                StartedAt = _status.StartedAt,
                ActiveGameName = _status.ActiveGameName,
                TimerResolutionActive = _status.TimerResolutionActive,
                PreviousPowerPlan = _status.PreviousPowerPlan,
                ClosedProcesses = [.. _status.ClosedProcesses],
                StepsLog = [.. _status.StepsLog],
            };
        }
    }

    public IReadOnlyList<RunningAppCandidateModel> ListClosableApps()
    {
        var grouped = new Dictionary<string, (string DisplayName, long Bytes)>(StringComparer.OrdinalIgnoreCase);

        foreach (var proc in Process.GetProcesses())
        {
            try
            {
                var name = proc.ProcessName;
                if (ProtectedProcesses.Contains(name)) continue;
                if (!KnownBackgroundApps.TryGetValue(name, out var displayName)) continue;

                var mem = proc.WorkingSet64;
                if (grouped.TryGetValue(name, out var existing))
                {
                    grouped[name] = (displayName, existing.Bytes + mem);
                }
                else
                {
                    grouped[name] = (displayName, mem);
                }
            }
            catch
            {
                // Ignore processes we cannot inspect
            }
            finally
            {
                proc.Dispose();
            }
        }

        return grouped
            .Select(kvp => new RunningAppCandidateModel
            {
                ProcessName = kvp.Key,
                Name = kvp.Value.DisplayName,
                RamMb = (int)Math.Round(kvp.Value.Bytes / (1024.0 * 1024.0)),
            })
            .OrderByDescending(x => x.RamMb)
            .ToList();
    }

    public BoostStatusModel Start(string preset, IReadOnlyList<string> closeApps, string? activeGameName = null)
    {
        lock (_lock)
        {
            if (_status.Active)
            {
                StopInternal();
            }

            _status.StepsLog.Clear();
            _status.ClosedProcesses.Clear();
            _status.Preset = preset;
            _status.ActiveGameName = activeGameName;
            _status.StartedAt = DateTimeOffset.UtcNow.ToString("O");

            // 1. Close user-selected whitelisted background apps (never protected processes)
            var closedCount = 0;
            foreach (var procName in closeApps)
            {
                if (ProtectedProcesses.Contains(procName) || !KnownBackgroundApps.ContainsKey(procName))
                {
                    continue;
                }

                // In streaming preset, never close OBS or Discord even if checked
                if (preset.Equals("streaming", StringComparison.OrdinalIgnoreCase) &&
                    (procName.Equals("obs64", StringComparison.OrdinalIgnoreCase) ||
                     procName.Equals("Discord", StringComparison.OrdinalIgnoreCase)))
                {
                    continue;
                }

                foreach (var proc in Process.GetProcessesByName(procName))
                {
                    try
                    {
                        if (!proc.CloseMainWindow())
                        {
                            proc.Kill();
                        }
                        closedCount++;
                    }
                    catch
                    {
                        // Ignore inaccessible process
                    }
                    finally
                    {
                        proc.Dispose();
                    }
                }

                _status.ClosedProcesses.Add(procName);
            }
            _status.StepsLog.Add(closedCount > 0
                ? $"Closed {closedCount} selected background process(es)."
                : "No background apps selected for closure.");

            // 2. Power Plan switch (skip High Performance on laptop-battery-safe preset)
            if (!preset.Equals("laptop", StringComparison.OrdinalIgnoreCase))
            {
                try
                {
                    var prevGuid = _sys.GetActivePowerPlanGuid();
                    var highGuid = _sys.FindHighPerformancePowerPlanGuid();
                    if (!string.IsNullOrEmpty(highGuid) && !string.Equals(prevGuid, highGuid, StringComparison.OrdinalIgnoreCase))
                    {
                        _status.PreviousPowerPlan = prevGuid;
                        _sys.SetPowerPlanGuid(highGuid);
                        _status.StepsLog.Add("Switched power scheme to High / Ultimate Performance.");
                    }
                    else
                    {
                        _status.StepsLog.Add("Power scheme already optimal.");
                    }
                }
                catch (Exception ex)
                {
                    _status.StepsLog.Add($"Power scheme unchanged ({ex.Message}).");
                }
            }
            else
            {
                _status.StepsLog.Add("Laptop preset: kept current battery-friendly power scheme.");
            }

            // 3. Request 1ms timer resolution (reverted via timeEndPeriod on Stop)
            if (preset is "competitive" or "streaming")
            {
                timeBeginPeriod(1);
                _status.TimerResolutionActive = true;
                _status.StepsLog.Add("Requested 1.0 ms multimedia timer resolution.");
            }
            else
            {
                _status.StepsLog.Add("Kept default Windows timer resolution for this preset.");
            }

            // 4. Safe DNS flush
            try
            {
                _sys.FlushDns();
                _status.StepsLog.Add("Flushed DNS resolver cache.");
            }
            catch
            {
                _status.StepsLog.Add("DNS flush skipped.");
            }

            _status.Active = true;

            _logger.Log(new AuditLogEntry
            {
                Action = "apply",
                TweakId = $"boost.{preset}",
                Target = activeGameName ?? "Manual Boost",
                OldValue = "idle",
                NewValue = $"active ({preset})",
                Result = "ok",
            });

            return GetStatus();
        }
    }

    public BoostStatusModel Stop()
    {
        lock (_lock)
        {
            StopInternal();
            return GetStatus();
        }
    }

    private void StopInternal()
    {
        if (!_status.Active) return;

        if (_status.TimerResolutionActive)
        {
            timeEndPeriod(1);
            _status.TimerResolutionActive = false;
        }

        if (!string.IsNullOrEmpty(_status.PreviousPowerPlan))
        {
            try
            {
                _sys.SetPowerPlanGuid(_status.PreviousPowerPlan);
            }
            catch
            {
                // Non-fatal
            }
            _status.PreviousPowerPlan = null;
        }

        var prevPreset = _status.Preset ?? "unknown";
        var prevGame = _status.ActiveGameName ?? "Manual Boost";

        _status.Active = false;
        _status.Preset = null;
        _status.StartedAt = null;
        _status.ActiveGameName = null;
        _status.ClosedProcesses.Clear();
        _status.StepsLog.Clear();

        _logger.Log(new AuditLogEntry
        {
            Action = "revert",
            TweakId = $"boost.{prevPreset}",
            Target = prevGame,
            OldValue = "active",
            NewValue = "restored",
            Result = "ok",
        });
    }

    public bool ApplyGameWindowsSettings(string exePath, bool gpuHighPerformance, bool disableFso, bool ifeoHighPriority = false)
    {
        if (string.IsNullOrWhiteSpace(exePath)) return false;

        try
        {
            // Windows Graphics Settings (High Performance GPU preference, HKCU, zero anti-cheat risk)
            const string gpuKey = @"Software\Microsoft\DirectX\UserGpuPreferences";
            if (gpuHighPerformance)
            {
                _sys.WriteRegistry("HKCU", gpuKey, exePath, "STRING", "GpuPreference=2;");
            }
            else
            {
                _sys.DeleteRegistryValue("HKCU", gpuKey, exePath);
            }

            // Fullscreen Optimizations per-exe override (HKCU AppCompatFlags)
            const string fsoKey = @"Software\Microsoft\Windows NT\CurrentVersion\AppCompatFlags\Layers";
            if (disableFso)
            {
                _sys.WriteRegistry("HKCU", fsoKey, exePath, "STRING", "~ DISABLEDXMAXIMIZEDWINDOWEDMODE");
            }
            else
            {
                _sys.DeleteRegistryValue("HKCU", fsoKey, exePath);
            }

            // Optional Windows-native IFEO CpuPriorityClass = 3 (High) — requires elevated helper
            var exeName = Path.GetFileName(exePath);
            var procBase = Path.GetFileNameWithoutExtension(exePath);
            if (!string.IsNullOrWhiteSpace(exeName) &&
                !ProtectedProcesses.Contains(procBase) &&
                _sys.IsElevated())
            {
                var ifeoPath = $@"SOFTWARE\Microsoft\Windows NT\CurrentVersion\Image File Execution Options\{exeName}\PerfOptions";
                if (ifeoHighPriority)
                {
                    _sys.WriteRegistry("HKLM", ifeoPath, "CpuPriorityClass", "DWORD", 3);
                }
                else
                {
                    _sys.DeleteRegistryValue("HKLM", ifeoPath, "CpuPriorityClass");
                }
            }

            _logger.Log(new AuditLogEntry
            {
                Action = "apply",
                TweakId = "game.profile",
                Target = exeName,
                OldValue = "-",
                NewValue = $"GPUHighPerf={gpuHighPerformance}, DisableFSO={disableFso}, IFEOHigh={ifeoHighPriority}",
                Result = "ok",
            });

            return true;
        }
        catch
        {
            return false;
        }
    }

    public bool SetRunningGamePriority(string exeName, string priority)
    {
        if (string.IsNullOrWhiteSpace(exeName)) return false;
        var procName = Path.GetFileNameWithoutExtension(exeName);
        if (ProtectedProcesses.Contains(procName)) return false;

        // Strictly never allow RealTime priority
        var priorityClass = priority switch
        {
            "High" => ProcessPriorityClass.High,
            "AboveNormal" => ProcessPriorityClass.AboveNormal,
            _ => ProcessPriorityClass.Normal,
        };

        var updated = false;
        foreach (var proc in Process.GetProcessesByName(procName))
        {
            try
            {
                proc.PriorityClass = priorityClass;
                updated = true;
            }
            catch
            {
                // Anti-cheat protected processes may deny priority change; handle gracefully
            }
            finally
            {
                proc.Dispose();
            }
        }

        return updated;
    }

    public (bool Ok, string? Error) ApplyCustomDns(string primary, string secondary)
    {
        if (!_sys.IsElevated())
        {
            return (false, "Administrator privileges required. Click 'Elevate Helper (UAC)' in Tweaks first.");
        }

        try
        {
            var (ifaceName, prevDns) = _sys.SetActiveAdapterDns(primary, secondary);
            _logger.Log(new AuditLogEntry
            {
                Action = "apply",
                TweakId = "net.dns_custom",
                Target = $"DNS:{ifaceName}",
                OldValue = prevDns,
                NewValue = $"{primary},{secondary}",
                Result = "ok",
            });
            return (true, null);
        }
        catch (Exception ex)
        {
            return (false, ex.Message);
        }
    }

    public (bool Ok, string? Error) ResetNetworkStack()
    {
        if (!_sys.IsElevated())
        {
            return (false, "Administrator privileges required. Click 'Elevate Helper (UAC)' in Tweaks first.");
        }

        try
        {
            _sys.RunNetsh("winsock reset");
            _sys.RunNetsh("int ip reset");
            _sys.FlushDns();
            _logger.Log(new AuditLogEntry
            {
                Action = "apply",
                TweakId = "net.reset_stack",
                Target = "Winsock + TCP/IP + DNS Cache",
                OldValue = "current",
                NewValue = "reset (reboot recommended)",
                Result = "ok",
            });
            return (true, null);
        }
        catch (Exception ex)
        {
            return (false, ex.Message);
        }
    }

    public (bool Ok, string? Summary, string? Error) RepairSystemFiles()
    {
        if (!_sys.IsElevated())
        {
            return (false, null, "Administrator privileges required. Click 'Elevate Helper (UAC)' in Tweaks first.");
        }

        try
        {
            using var dism = Process.Start(new ProcessStartInfo
            {
                FileName = "DISM.exe",
                Arguments = "/Online /Cleanup-Image /RestoreHealth",
                UseShellExecute = false,
                CreateNoWindow = true,
            });
            var dismExited = dism?.WaitForExit(180_000) ?? false;
            if (dism is not null && !dismExited)
            {
                try { dism.Kill(entireProcessTree: true); } catch { }
            }

            using var sfc = Process.Start(new ProcessStartInfo
            {
                FileName = "sfc.exe",
                Arguments = "/scannow",
                UseShellExecute = false,
                CreateNoWindow = true,
            });
            var sfcExited = sfc?.WaitForExit(180_000) ?? false;
            if (sfc is not null && !sfcExited)
            {
                try { sfc.Kill(entireProcessTree: true); } catch { }
            }

            var dismCode = dism is not null && dismExited ? dism.ExitCode : -1;
            var sfcCode = sfc is not null && sfcExited ? sfc.ExitCode : -1;
            var summary = $"DISM exit={dismCode}, SFC exit={sfcCode}";
            _logger.Log(new AuditLogEntry
            {
                Action = "verify",
                TweakId = "system.repair_health",
                Target = "DISM + SFC",
                OldValue = "-",
                NewValue = summary,
                Result = "ok",
            });

            return (true, summary, null);
        }
        catch (Exception ex)
        {
            return (false, null, ex.Message);
        }
    }

    private static readonly (string Name, string Label, int DefaultStart, bool RequireRunning, bool IsDriver)[] FiveMMonitoredServices =
    {
        ("PcaSvc", "Program Compatibility Assistant", 2, true, false),
        ("DPS", "Diagnostic Policy Service", 2, true, false),
        ("DiagTrack", "Connected User Experiences & Telemetry", 2, true, false),
        ("SysMain", "SysMain", 2, true, false),
        ("EventLog", "Windows Event Log", 2, true, false),
        ("Appinfo", "Application Information", 3, false, false),
        ("DusmSvc", "Data Usage", 2, true, false),
        ("Dnscache", "DNS Client", 2, true, false),
        ("bam", "Background Activity Moderator (BAM)", 1, false, true),
        ("WinDefend", "Microsoft Defender Antivirus", 2, true, false),
        ("SecurityHealthService", "Windows Security Service", 3, false, false),
    };

    private static int ReadServiceStartMode(string serviceName)
    {
        try
        {
            using var key = Registry.LocalMachine.OpenSubKey($@"SYSTEM\CurrentControlSet\Services\{serviceName}", false);
            var val = key?.GetValue("Start");
            if (val is int i) return i;
            if (val is not null && int.TryParse(val.ToString(), out var parsed)) return parsed;
        }
        catch
        {
            // ignore
        }
        return -1;
    }

    private static string FormatStartMode(int startMode) => startMode switch
    {
        0 => "Boot",
        1 => "System",
        2 => "Automatic",
        3 => "Manual",
        4 => "Disabled",
        _ => "Unknown",
    };

    private static bool IsDefenderPolicyHealthy()
    {
        try
        {
            using var defKey = Registry.LocalMachine.OpenSubKey(@"SOFTWARE\Policies\Microsoft\Windows Defender", false);
            if (defKey?.GetValue("DisableAntiSpyware") is int das && das == 1) return false;
            using var rtpKey = Registry.LocalMachine.OpenSubKey(@"SOFTWARE\Policies\Microsoft\Windows Defender\Real-Time Protection", false);
            if (rtpKey?.GetValue("DisableRealtimeMonitoring") is int drtm && drtm == 1) return false;
        }
        catch
        {
            // ignore
        }
        return true;
    }

    public FiveMPcCheckReportModel GetFiveMPcCheckStatus()
    {
        var items = new List<FiveMServiceStatusModel>();
        var defenderPolicyOk = IsDefenderPolicyHealthy();
        var winDefendRunning = true;

        foreach (var (name, label, _, requireRunning, isDriver) in FiveMMonitoredServices)
        {
            var startMode = ReadServiceStartMode(name);
            var startType = FormatStartMode(startMode);
            string status;
            bool healthy;

            if (isDriver)
            {
                status = startMode == 4 ? "Disabled" : startMode >= 0 ? "Enabled" : "NotFound";
                healthy = startMode != 4 && startMode >= 0;
            }
            else
            {
                try
                {
                    using var sc = new ServiceController(name);
                    status = sc.Status.ToString();
                    var isRunning = sc.Status == ServiceControllerStatus.Running;
                    healthy = startMode >= 0 && startMode != 4 && (!requireRunning || isRunning);
                    if (name.Equals("WinDefend", StringComparison.OrdinalIgnoreCase))
                    {
                        winDefendRunning = isRunning && startMode >= 0 && startMode != 4;
                    }
                }
                catch
                {
                    status = "NotFound";
                    healthy = false;
                    if (name.Equals("WinDefend", StringComparison.OrdinalIgnoreCase))
                    {
                        winDefendRunning = false;
                    }
                }
            }

            items.Add(new FiveMServiceStatusModel
            {
                Name = name,
                DisplayName = label,
                Status = status,
                StartType = startType,
                Healthy = healthy,
                IsDriver = isDriver,
            });
        }

        var unhealthy = items.Count(i => !i.Healthy);
        var defenderHealthy = defenderPolicyOk && winDefendRunning;
        return new FiveMPcCheckReportModel
        {
            Ready = unhealthy == 0 && defenderHealthy,
            DefenderHealthy = defenderHealthy,
            CheckedAt = DateTime.UtcNow.ToString("O"),
            Services = items,
            UnhealthyCount = unhealthy,
        };
    }

    public FiveMPcCheckReportModel RepairFiveMPcCheckServices()
    {
        if (!_sys.IsElevated())
        {
            var current = GetFiveMPcCheckStatus();
            current.Error = "Administrator privileges required. Click 'Elevate Helper (UAC)' first.";
            return current;
        }

        var repaired = new List<string>();

        // 1. Remove Defender disable policies if present
        try
        {
            _sys.DeleteRegistryValue("HKLM", @"SOFTWARE\Policies\Microsoft\Windows Defender", "DisableAntiSpyware");
            _sys.DeleteRegistryValue("HKLM", @"SOFTWARE\Policies\Microsoft\Windows Defender\Real-Time Protection", "DisableRealtimeMonitoring");
        }
        catch
        {
            // ignore
        }

        // 2. Re-enable and start any disabled/stopped FiveM PC-Check monitored service
        foreach (var (name, _, defaultStart, requireRunning, isDriver) in FiveMMonitoredServices)
        {
            try
            {
                var startMode = ReadServiceStartMode(name);
                if (startMode == 4)
                {
                    if (isDriver)
                    {
                        _sys.WriteRegistry("HKLM", $@"SYSTEM\CurrentControlSet\Services\{name}", "Start", "DWORD", defaultStart);
                        repaired.Add($"{name}:start={defaultStart}");
                    }
                    else
                    {
                        var scStart = defaultStart == 2 ? "auto" : "demand";
                        using var cfg = Process.Start(new ProcessStartInfo
                        {
                            FileName = "sc.exe",
                            Arguments = $"config \"{name}\" start= {scStart}",
                            UseShellExecute = false,
                            CreateNoWindow = true,
                        });
                        if (cfg is not null && cfg.WaitForExit(10_000) && cfg.ExitCode == 0)
                        {
                            repaired.Add($"{name}:start={defaultStart}");
                        }
                    }
                }

                if (!isDriver && requireRunning)
                {
                    using var sc = new ServiceController(name);
                    if (sc.Status == ServiceControllerStatus.Stopped || sc.Status == ServiceControllerStatus.Paused)
                    {
                        sc.Start();
                        sc.WaitForStatus(ServiceControllerStatus.Running, TimeSpan.FromSeconds(8));
                        repaired.Add($"{name}:started");
                    }
                }
            }
            catch
            {
                // Some protected services (like WinDefend if tampered externally) may require reboot
            }
        }

        _logger.Log(new AuditLogEntry
        {
            Action = "verify",
            TweakId = "fivem.pc_check_repair",
            Target = "FiveM PC-Check Services",
            OldValue = "unhealthy",
            NewValue = repaired.Count > 0 ? string.Join(", ", repaired) : "verified",
            Result = "ok",
        });

        return GetFiveMPcCheckStatus();
    }

    public void Dispose()
    {
        Stop();
    }
}
