using System.Text.Json;
using Krovex.Helper.Models;

namespace Krovex.Helper.Engine;

public sealed class TweakEngine
{
    // Services monitored by FiveM / PC-check / Windows security — Krovex must NEVER stop or disable them.
    public static readonly HashSet<string> ProtectedServices = new(StringComparer.OrdinalIgnoreCase)
    {
        "PcaSvc", "DPS", "DiagTrack", "SysMain", "EventLog", "Appinfo",
        "DusmSvc", "Dnscache", "Bam", "dam", "WinDefend", "SecurityHealthService",
        "BFE", "MpsSvc", "wscsvc", "dmwappushservice", "PlugPlay", "RpcSs",
    };

    // Registry paths for Windows Defender / Antivirus / UAC / HVCI that Krovex must NEVER modify.
    public static readonly string[] ProtectedRegistryPrefixes =
    [
        @"SOFTWARE\Policies\Microsoft\Windows Defender",
        @"SOFTWARE\Microsoft\Windows Defender",
        @"SYSTEM\CurrentControlSet\Services\WinDefend",
        @"SYSTEM\CurrentControlSet\Services\SecurityHealthService",
        @"SYSTEM\CurrentControlSet\Control\DeviceGuard\Scenarios\HypervisorEnforcedCodeIntegrity",
        @"SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System",
    ];

    private readonly IReadOnlyList<TweakDefinition> _catalog;
    private readonly ISystemOperations _sys;
    private readonly IBackupStore _backupStore;
    private readonly IAuditLogger _logger;
    private readonly object _lock = new();

    private BackupStateFile _state;
    private bool _restorePointAttempted;
    private bool _restorePointCreatedThisSession;
    private bool _rebootRequired;

    public TweakEngine(
        IReadOnlyList<TweakDefinition> catalog,
        ISystemOperations sys,
        IBackupStore backupStore,
        IAuditLogger logger)
    {
        _catalog = catalog;
        _sys = sys;
        _backupStore = backupStore;
        _logger = logger;
        _state = _backupStore.Load();
    }

    public HelperStatus GetStatus() => new()
    {
        Connected = true,
        Elevated = _sys.IsElevated(),
        Version = "0.1.0",
        RestorePointCreatedThisSession = _restorePointCreatedThisSession,
        RebootRequired = _rebootRequired,
    };

    public IReadOnlyList<TweakWithState> GetAllStates()
    {
        lock (_lock)
        {
            var build = _sys.GetWindowsBuildNumber();
            var list = new List<TweakWithState>(_catalog.Count);

            foreach (var def in _catalog)
            {
                var hasBackup = _state.Backups.ContainsKey(def.Id);
                var applied = IsTweakApplied(def, hasBackup);
                list.Add(new TweakWithState
                {
                    Id = def.Id,
                    Category = def.Category,
                    Title = def.Title,
                    Description = def.Description,
                    Risk = def.Risk,
                    Recommended = def.Recommended,
                    RequiresReboot = def.RequiresReboot,
                    MinWindowsBuild = def.MinWindowsBuild,
                    Notes = def.Notes,
                    Steps = def.Steps,
                    Applied = applied,
                    HasBackup = hasBackup,
                    Supported = build >= def.MinWindowsBuild,
                });
            }

            return list;
        }
    }

    public TweakActionResult Apply(string tweakId)
    {
        lock (_lock)
        {
            return ApplyCore(tweakId);
        }
    }

    private TweakActionResult ApplyCore(string tweakId)
    {
        var def = _catalog.FirstOrDefault(t => t.Id == tweakId);
        if (def is null)
        {
            return new TweakActionResult { Ok = false, TweakId = tweakId, Error = $"Unknown tweak: {tweakId}" };
        }

        var build = _sys.GetWindowsBuildNumber();
        if (build < def.MinWindowsBuild)
        {
            return new TweakActionResult
            {
                Ok = false,
                TweakId = tweakId,
                Error = $"Requires Windows build {def.MinWindowsBuild}+ (current: {build}).",
            };
        }

        if (RequiresElevation(def) && !_sys.IsElevated())
        {
            return new TweakActionResult
            {
                Ok = false,
                TweakId = tweakId,
                Error = "Administrator privileges required. Click 'Elevate Helper' to grant UAC access.",
            };
        }

        EnsureSessionRestorePoint();

        var backupEntry = new TweakBackupEntry
        {
            TweakId = def.Id,
            AppliedAtUtc = DateTimeOffset.UtcNow,
            Steps = [],
        };

        try
        {
            for (var i = 0; i < def.Steps.Count; i++)
            {
                var step = def.Steps[i];
                var record = CaptureAndApplyStep(def.Id, i, step);
                backupEntry.Steps.Add(record);
            }

            // Persist backup immediately before reporting success
            if (!_state.Backups.ContainsKey(def.Id))
            {
                _state.Backups[def.Id] = backupEntry;
            }
            _state.ActionHistory.Remove(def.Id);
            _state.ActionHistory.Add(def.Id);
            _backupStore.Save(_state);

            if (def.RequiresReboot)
            {
                _rebootRequired = true;
            }

            return new TweakActionResult
            {
                Ok = true,
                TweakId = def.Id,
                Applied = true,
                RequiresReboot = def.RequiresReboot,
            };
        }
        catch (Exception ex)
        {
            // Roll back any steps already applied before the failure
            for (var j = backupEntry.Steps.Count - 1; j >= 0; j--)
            {
                try
                {
                    var rec = backupEntry.Steps[j];
                    if (rec.StepIndex >= 0 && rec.StepIndex < def.Steps.Count)
                    {
                        RevertStep(def.Id, def.Steps[rec.StepIndex], rec);
                    }
                }
                catch
                {
                    // best-effort rollback
                }
            }

            _logger.Log(new AuditLogEntry
            {
                Action = "apply",
                TweakId = def.Id,
                Target = def.Id,
                OldValue = "-",
                NewValue = "-",
                Result = "error",
                Message = ex.Message,
            });
            return new TweakActionResult
            {
                Ok = false,
                TweakId = def.Id,
                Applied = false,
                Error = ex.Message,
            };
        }
    }

    public TweakActionResult Revert(string tweakId)
    {
        lock (_lock)
        {
            return RevertCore(tweakId);
        }
    }

    private TweakActionResult RevertCore(string tweakId)
    {
        var def = _catalog.FirstOrDefault(t => t.Id == tweakId);
        if (def is null)
        {
            return new TweakActionResult { Ok = false, TweakId = tweakId, Error = $"Unknown tweak: {tweakId}" };
        }

        if (!_state.Backups.TryGetValue(tweakId, out var backup))
        {
            return new TweakActionResult
            {
                Ok = false,
                TweakId = tweakId,
                Error = "No saved backup exists for this tweak.",
            };
        }

        if (RequiresElevation(def) && !_sys.IsElevated())
        {
            return new TweakActionResult
            {
                Ok = false,
                TweakId = tweakId,
                Error = "Administrator privileges required to revert this tweak.",
            };
        }

        try
        {
            for (var i = backup.Steps.Count - 1; i >= 0; i--)
            {
                var record = backup.Steps[i];
                var step = def.Steps[record.StepIndex];
                RevertStep(def.Id, step, record);
            }

            _state.Backups.Remove(tweakId);
            _state.ActionHistory.Remove(tweakId);
            _backupStore.Save(_state);

            return new TweakActionResult
            {
                Ok = true,
                TweakId = tweakId,
                Applied = false,
                RequiresReboot = def.RequiresReboot,
            };
        }
        catch (Exception ex)
        {
            _logger.Log(new AuditLogEntry
            {
                Action = "revert",
                TweakId = tweakId,
                Target = tweakId,
                OldValue = "-",
                NewValue = "-",
                Result = "error",
                Message = ex.Message,
            });
            return new TweakActionResult { Ok = false, TweakId = tweakId, Error = ex.Message };
        }
    }

    public IReadOnlyList<TweakActionResult> ApplyRecommended()
    {
        lock (_lock)
        {
            var results = new List<TweakActionResult>();
            foreach (var def in _catalog.Where(t => t.Recommended))
            {
                if (_state.Backups.ContainsKey(def.Id)) continue;
                results.Add(ApplyCore(def.Id));
            }
            return results;
        }
    }

    public TweakActionResult RevertLast()
    {
        lock (_lock)
        {
            if (_state.ActionHistory.Count == 0)
            {
                return new TweakActionResult { Ok = false, TweakId = "", Error = "No previous action to revert." };
            }

            var lastId = _state.ActionHistory[^1];
            return RevertCore(lastId);
        }
    }

    public IReadOnlyList<TweakActionResult> RestoreAll()
    {
        lock (_lock)
        {
            var ids = _state.ActionHistory.AsEnumerable().Reverse().ToList();
            foreach (var id in _state.Backups.Keys)
            {
                if (!ids.Contains(id)) ids.Add(id);
            }

            var results = new List<TweakActionResult>();
            foreach (var id in ids)
            {
                results.Add(RevertCore(id));
            }

            _logger.Log(new AuditLogEntry
            {
                Action = "restore_all",
                TweakId = "*",
                Target = "all",
                OldValue = $"{ids.Count} tweaks",
                NewValue = "defaults",
                Result = results.All(r => r.Ok) ? "ok" : "error",
            });

            return results;
        }
    }

    private void EnsureSessionRestorePoint()
    {
        if (_restorePointCreatedThisSession || (_restorePointAttempted && !_sys.IsElevated())) return;
        _restorePointAttempted = true;
        var (ok, message) = _sys.CreateRestorePoint("Krovex Pre-Optimization Snapshot");
        if (ok) _restorePointCreatedThisSession = true;
        _logger.Log(new AuditLogEntry
        {
            Action = "restore_point",
            TweakId = "system",
            Target = "Windows System Restore",
            OldValue = "-",
            NewValue = "Krovex Pre-Optimization Snapshot",
            Result = ok ? "ok" : "skipped",
            Message = message,
        });
    }

    private static bool IsProtectedRegistryPath(string rawPath)
    {
        var normalized = rawPath.Trim().TrimStart('\\');
        while (normalized.Contains(@"\\", StringComparison.Ordinal))
            normalized = normalized.Replace(@"\\", @"\", StringComparison.Ordinal);

        if (ProtectedRegistryPrefixes.Any(prefix =>
            normalized.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)))
        {
            return true;
        }

        // Also block registry edits targeting any FiveM/security ProtectedService under CurrentControlSet or ControlSetNNN
        var parts = normalized.Split('\\');
        if (parts.Length >= 4 &&
            parts[0].Equals("SYSTEM", StringComparison.OrdinalIgnoreCase) &&
            (parts[1].Equals("CurrentControlSet", StringComparison.OrdinalIgnoreCase) ||
             parts[1].StartsWith("ControlSet", StringComparison.OrdinalIgnoreCase)) &&
            parts[2].Equals("Services", StringComparison.OrdinalIgnoreCase) &&
            ProtectedServices.Contains(parts[3]))
        {
            return true;
        }

        return false;
    }

    private StepBackupRecord CaptureAndApplyStep(string tweakId, int index, TweakStep step)
    {
        switch (step.Type)
        {
            case "registry":
            {
                var hive = step.Hive!;
                var path = step.Path!;
                var name = step.Name!;
                if (IsProtectedRegistryPath(path))
                {
                    throw new InvalidOperationException(
                        $"Registry path '{hive}\\{path}' is protected (Antivirus/Defender/FiveM Guard/Security policy) and cannot be modified by Krovex.");
                }
                var valueType = step.ValueType!;
                var target = $@"{hive}\{path}\{name}";
                var prev = _sys.ReadRegistry(hive, path, name);
                var rawVal = ExtractStepValue(step.Value);

                _sys.WriteRegistry(hive, path, name, valueType, rawVal);

                _logger.Log(new AuditLogEntry
                {
                    Action = "apply",
                    TweakId = tweakId,
                    Target = target,
                    OldValue = prev.Exists ? (prev.Value ?? "") : "<not set>",
                    NewValue = rawVal.ToString() ?? "",
                    Result = "ok",
                });

                return new StepBackupRecord
                {
                    StepIndex = index,
                    StepType = "registry",
                    Target = target,
                    Existed = prev.Exists,
                    PreviousValue = prev.Value,
                    PreviousValueType = prev.ValueType,
                };
            }

            case "nic_registry":
            {
                var name = step.Name!;
                var valueType = step.ValueType ?? "DWORD";
                var rawVal = ExtractStepValue(step.Value);
                var interfaces = _sys.GetActiveTcpInterfaceSubkeys();
                var record = new StepBackupRecord
                {
                    StepIndex = index,
                    StepType = "nic_registry",
                    Target = $"Tcpip\\Interfaces\\*\\{name}",
                    Existed = true,
                };

                foreach (var ifacePath in interfaces)
                {
                    var prev = _sys.ReadRegistry("HKLM", ifacePath, name);
                    record.Extra[ifacePath] = prev.Exists ? prev.Value : null;
                    _sys.WriteRegistry("HKLM", ifacePath, name, valueType, rawVal);
                }

                _logger.Log(new AuditLogEntry
                {
                    Action = "apply",
                    TweakId = tweakId,
                    Target = record.Target,
                    OldValue = $"{interfaces.Count} adapter(s)",
                    NewValue = rawVal.ToString() ?? "",
                    Result = "ok",
                });

                return record;
            }

            case "service":
            {
                var serviceName = step.ServiceName!;
                if (ProtectedServices.Contains(serviceName))
                {
                    throw new InvalidOperationException(
                        $"Service '{serviceName}' is protected for anti-cheat / FiveM PC-check safety and cannot be modified.");
                }
                var prevMode = _sys.GetServiceStartMode(serviceName);
                _sys.SetServiceStartMode(serviceName, step.StartMode!);

                _logger.Log(new AuditLogEntry
                {
                    Action = "apply",
                    TweakId = tweakId,
                    Target = $"Service:{serviceName}",
                    OldValue = prevMode ?? "Unknown",
                    NewValue = step.StartMode!,
                    Result = "ok",
                });

                return new StepBackupRecord
                {
                    StepIndex = index,
                    StepType = "service",
                    Target = serviceName,
                    Existed = prevMode is not null,
                    PreviousValue = prevMode ?? "Manual",
                };
            }

            case "powercfg":
            {
                if (step.Action == "set_high_performance")
                {
                    var prevGuid = _sys.GetActivePowerPlanGuid();
                    var targetGuid = _sys.FindHighPerformancePowerPlanGuid()
                        ?? throw new InvalidOperationException("High/Ultimate Performance power plan not found.");
                    _sys.SetPowerPlanGuid(targetGuid);

                    _logger.Log(new AuditLogEntry
                    {
                        Action = "apply",
                        TweakId = tweakId,
                        Target = "powercfg:scheme",
                        OldValue = prevGuid,
                        NewValue = targetGuid,
                        Result = "ok",
                    });

                    return new StepBackupRecord
                    {
                        StepIndex = index,
                        StepType = "powercfg",
                        Target = "set_high_performance",
                        Existed = !string.IsNullOrEmpty(prevGuid),
                        PreviousValue = prevGuid,
                    };
                }

                if (step.Action == "disable_usb_pcie_powersave")
                {
                    _sys.SetUsbAndPciePowerSaving(disablePowerSaving: true);
                    _logger.Log(new AuditLogEntry
                    {
                        Action = "apply",
                        TweakId = tweakId,
                        Target = "powercfg:USB+PCIe+WiFi",
                        OldValue = "default power saving",
                        NewValue = "disabled (max responsiveness)",
                        Result = "ok",
                    });

                    return new StepBackupRecord
                    {
                        StepIndex = index,
                        StepType = "powercfg",
                        Target = "disable_usb_pcie_powersave",
                        Existed = true,
                        PreviousValue = "enabled",
                    };
                }

                _sys.SetCoreParkingMinCores(100);
                _logger.Log(new AuditLogEntry
                {
                    Action = "apply",
                    TweakId = tweakId,
                    Target = "powercfg:CPMINCORES",
                    OldValue = "default (5%)",
                    NewValue = "100%",
                    Result = "ok",
                });

                return new StepBackupRecord
                {
                    StepIndex = index,
                    StepType = "powercfg",
                    Target = "disable_core_parking",
                    Existed = true,
                    PreviousValue = "5",
                };
            }

            case "netsh":
            {
                _sys.RunNetsh(step.Command!);
                _logger.Log(new AuditLogEntry
                {
                    Action = "apply",
                    TweakId = tweakId,
                    Target = "netsh",
                    OldValue = "default",
                    NewValue = step.Command!,
                    Result = "ok",
                });

                return new StepBackupRecord
                {
                    StepIndex = index,
                    StepType = "netsh",
                    Target = step.Command!,
                    Existed = true,
                    PreviousValue = step.RevertCommand,
                };
            }

            case "dns":
            {
                var (ifaceName, prevDns) = _sys.SetActiveAdapterDns(step.Primary!, step.Secondary!);
                _logger.Log(new AuditLogEntry
                {
                    Action = "apply",
                    TweakId = tweakId,
                    Target = $"DNS:{ifaceName}",
                    OldValue = prevDns,
                    NewValue = $"{step.Primary},{step.Secondary}",
                    Result = "ok",
                });

                return new StepBackupRecord
                {
                    StepIndex = index,
                    StepType = "dns",
                    Target = ifaceName,
                    Existed = true,
                    PreviousValue = prevDns,
                };
            }

            default:
                throw new NotSupportedException($"Unsupported tweak step type: {step.Type}");
        }
    }

    private void RevertStep(string tweakId, TweakStep step, StepBackupRecord record)
    {
        switch (record.StepType)
        {
            case "registry":
            {
                if (record.Existed && record.PreviousValue is not null)
                {
                    var restoreVal = RestoreTypedValue(record.PreviousValue, record.PreviousValueType ?? step.ValueType ?? "STRING");
                    _sys.WriteRegistry(step.Hive!, step.Path!, step.Name!, record.PreviousValueType ?? step.ValueType ?? "STRING", restoreVal);
                }
                else
                {
                    _sys.DeleteRegistryValue(step.Hive!, step.Path!, step.Name!);
                }

                _logger.Log(new AuditLogEntry
                {
                    Action = "revert",
                    TweakId = tweakId,
                    Target = record.Target,
                    OldValue = step.Value?.ToString() ?? "",
                    NewValue = record.Existed ? (record.PreviousValue ?? "") : "<deleted>",
                    Result = "ok",
                });
                break;
            }

            case "nic_registry":
            {
                foreach (var (ifacePath, prevVal) in record.Extra)
                {
                    if (prevVal is not null)
                    {
                        _sys.WriteRegistry("HKLM", ifacePath, step.Name!, "DWORD", int.Parse(prevVal));
                    }
                    else
                    {
                        _sys.DeleteRegistryValue("HKLM", ifacePath, step.Name!);
                    }
                }
                _logger.Log(new AuditLogEntry
                {
                    Action = "revert",
                    TweakId = tweakId,
                    Target = record.Target,
                    OldValue = step.Value?.ToString() ?? "",
                    NewValue = "original adapter values",
                    Result = "ok",
                });
                break;
            }

            case "service":
            {
                var prevMode = record.PreviousValue ?? "Manual";
                _sys.SetServiceStartMode(step.ServiceName!, prevMode);
                _logger.Log(new AuditLogEntry
                {
                    Action = "revert",
                    TweakId = tweakId,
                    Target = $"Service:{step.ServiceName}",
                    OldValue = step.StartMode!,
                    NewValue = prevMode,
                    Result = "ok",
                });
                break;
            }

            case "powercfg":
            {
                if (record.Target == "set_high_performance" && !string.IsNullOrEmpty(record.PreviousValue))
                {
                    _sys.SetPowerPlanGuid(record.PreviousValue);
                }
                else if (record.Target == "disable_core_parking")
                {
                    _sys.SetCoreParkingMinCores(int.TryParse(record.PreviousValue, out var pct) ? pct : 5);
                }
                else if (record.Target == "disable_usb_pcie_powersave")
                {
                    _sys.SetUsbAndPciePowerSaving(disablePowerSaving: false);
                }
                _logger.Log(new AuditLogEntry
                {
                    Action = "revert",
                    TweakId = tweakId,
                    Target = $"powercfg:{record.Target}",
                    OldValue = "tweaked",
                    NewValue = record.PreviousValue ?? "default",
                    Result = "ok",
                });
                break;
            }

            case "netsh":
            {
                if (!string.IsNullOrWhiteSpace(record.PreviousValue))
                {
                    _sys.RunNetsh(record.PreviousValue);
                }
                _logger.Log(new AuditLogEntry
                {
                    Action = "revert",
                    TweakId = tweakId,
                    Target = "netsh",
                    OldValue = step.Command ?? "",
                    NewValue = record.PreviousValue ?? "default",
                    Result = "ok",
                });
                break;
            }

            case "dns":
            {
                _sys.ResetAdapterDns(record.Target, record.PreviousValue ?? "dhcp");
                _logger.Log(new AuditLogEntry
                {
                    Action = "revert",
                    TweakId = tweakId,
                    Target = $"DNS:{record.Target}",
                    OldValue = $"{step.Primary},{step.Secondary}",
                    NewValue = record.PreviousValue ?? "dhcp",
                    Result = "ok",
                });
                break;
            }
        }
    }

    private bool IsTweakApplied(TweakDefinition def, bool hasBackup)
    {
        // For registry & service steps, verify live state directly
        var verifiableSteps = def.Steps.Where(s => s.Type is "registry" or "service").ToList();
        if (verifiableSteps.Count == 0)
        {
            return hasBackup;
        }

        foreach (var step in verifiableSteps)
        {
            if (step.Type == "registry")
            {
                var read = _sys.ReadRegistry(step.Hive!, step.Path!, step.Name!);
                var expected = ExtractStepValue(step.Value).ToString();
                if (!read.Exists || !string.Equals(read.Value, expected, StringComparison.OrdinalIgnoreCase))
                {
                    return false;
                }
            }
            else if (step.Type == "service")
            {
                var current = _sys.GetServiceStartMode(step.ServiceName!);
                if (!string.Equals(current, step.StartMode, StringComparison.OrdinalIgnoreCase))
                {
                    return false;
                }
            }
        }

        return true;
    }

    private static bool RequiresElevation(TweakDefinition def)
    {
        return def.Steps.Any(s =>
            s.Type is "service" or "netsh" or "dns" or "nic_registry" or "powercfg" ||
            (s.Type == "registry" && string.Equals(s.Hive, "HKLM", StringComparison.OrdinalIgnoreCase)));
    }

    private static object ExtractStepValue(JsonElement? el)
    {
        if (el is null) return string.Empty;
        return el.Value.ValueKind switch
        {
            JsonValueKind.Number => el.Value.TryGetInt32(out var i) ? i : el.Value.GetInt64(),
            JsonValueKind.String => el.Value.GetString() ?? string.Empty,
            _ => el.Value.ToString(),
        };
    }

    private static object RestoreTypedValue(string value, string valueType)
    {
        return valueType.ToUpperInvariant() switch
        {
            "DWORD" => int.TryParse(value, out var i) ? i : 0,
            "QWORD" => long.TryParse(value, out var l) ? l : 0L,
            _ => value,
        };
    }
}
