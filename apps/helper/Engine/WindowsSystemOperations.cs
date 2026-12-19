using System.Diagnostics;
using System.Net.NetworkInformation;
using System.Security.Principal;
using System.ServiceProcess;
using System.Text.RegularExpressions;
using Microsoft.Win32;

namespace Krovex.Helper.Engine;

public sealed class WindowsSystemOperations : ISystemOperations
{
    public bool IsElevated()
    {
        using var identity = WindowsIdentity.GetCurrent();
        var principal = new WindowsPrincipal(identity);
        return principal.IsInRole(WindowsBuiltInRole.Administrator);
    }

    public int GetWindowsBuildNumber()
    {
        return Environment.OSVersion.Version.Build;
    }

    public (bool Ok, string Message) CreateRestorePoint(string description)
    {
        if (!IsElevated())
        {
            return (false, "Skipped: helper is not elevated.");
        }

        try
        {
            var safeDesc = description.Replace("'", string.Empty);
            var (exitCode, stdout, stderr) = RunProcess(
                "powershell.exe",
                $"-NoProfile -NonInteractive -Command \"Checkpoint-Computer -Description '{safeDesc}' -RestorePointType 'MODIFY_SETTINGS'\"",
                20_000
            );

            if (exitCode == 0)
            {
                return (true, "System Restore Point created.");
            }

            var combined = (stderr + " " + stdout).Trim();
            if (combined.Contains("1440", StringComparison.OrdinalIgnoreCase) ||
                combined.Contains("frequency", StringComparison.OrdinalIgnoreCase))
            {
                return (true, "Restore point already created within the last 24h (Windows limit).");
            }

            return (false, string.IsNullOrWhiteSpace(combined) ? $"Exit code {exitCode}" : combined);
        }
        catch (Exception ex)
        {
            return (false, ex.Message);
        }
    }

    public RegistryReadResult ReadRegistry(string hive, string path, string name)
    {
        using var baseKey = OpenBaseKey(hive);
        using var subKey = baseKey.OpenSubKey(path, writable: false);
        if (subKey is null) return new RegistryReadResult(false, null, null);

        var val = subKey.GetValue(name, null, RegistryValueOptions.DoNotExpandEnvironmentNames);
        if (val is null) return new RegistryReadResult(false, null, null);

        var kind = subKey.GetValueKind(name);
        var mappedKind = kind switch
        {
            RegistryValueKind.DWord => "DWORD",
            RegistryValueKind.QWord => "QWORD",
            _ => "STRING",
        };
        return new RegistryReadResult(true, val.ToString(), mappedKind);
    }

    public void WriteRegistry(string hive, string path, string name, string valueType, object value)
    {
        using var baseKey = OpenBaseKey(hive);
        using var subKey = baseKey.CreateSubKey(path, writable: true)
            ?? throw new InvalidOperationException($"Cannot open or create registry key {hive}\\{path}");

        switch (valueType.ToUpperInvariant())
        {
            case "DWORD":
                subKey.SetValue(name, Convert.ToInt32(value), RegistryValueKind.DWord);
                break;
            case "QWORD":
                subKey.SetValue(name, Convert.ToInt64(value), RegistryValueKind.QWord);
                break;
            default:
                subKey.SetValue(name, value.ToString() ?? string.Empty, RegistryValueKind.String);
                break;
        }
    }

    public void DeleteRegistryValue(string hive, string path, string name)
    {
        using var baseKey = OpenBaseKey(hive);
        using var subKey = baseKey.OpenSubKey(path, writable: true);
        subKey?.DeleteValue(name, throwOnMissingValue: false);
    }

    public IReadOnlyList<string> GetActiveTcpInterfaceSubkeys()
    {
        const string basePath = @"SYSTEM\CurrentControlSet\Services\Tcpip\Parameters\Interfaces";
        var activeIds = NetworkInterface.GetAllNetworkInterfaces()
            .Where(n => n.OperationalStatus == OperationalStatus.Up &&
                        n.NetworkInterfaceType != NetworkInterfaceType.Loopback)
            .Select(n => n.Id)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        var result = new List<string>();
        using var root = RegistryKey.OpenBaseKey(RegistryHive.LocalMachine, RegistryView.Registry64)
            .OpenSubKey(basePath, writable: false);
        if (root is null) return result;

        foreach (var name in root.GetSubKeyNames())
        {
            if (activeIds.Count == 0 || activeIds.Contains(name))
            {
                result.Add($@"{basePath}\{name}");
            }
        }

        return result;
    }

    public string? GetServiceStartMode(string serviceName)
    {
        try
        {
            using var sc = new ServiceController(serviceName);
            return sc.StartType switch
            {
                ServiceStartMode.Disabled => "Disabled",
                ServiceStartMode.Manual => "Manual",
                ServiceStartMode.Automatic => "Automatic",
                _ => sc.StartType.ToString(),
            };
        }
        catch
        {
            return null;
        }
    }

    public void SetServiceStartMode(string serviceName, string startMode)
    {
        var scArg = startMode switch
        {
            "Disabled" => "disabled",
            "Manual" => "demand",
            "Automatic" => "auto",
            _ => throw new ArgumentException($"Unsupported service start mode: {startMode}"),
        };

        var (exitCode, _, stderr) = RunProcess("sc.exe", $"config \"{serviceName}\" start= {scArg}", 8_000);
        if (exitCode != 0)
        {
            throw new InvalidOperationException($"sc config failed ({exitCode}): {stderr}");
        }

        if (startMode == "Disabled")
        {
            RunProcess("sc.exe", $"stop \"{serviceName}\"", 8_000);
        }
    }

    public string GetActivePowerPlanGuid()
    {
        var (_, stdout, _) = RunProcess("powercfg.exe", "/getactivescheme", 5_000);
        var match = Regex.Match(stdout, @"[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}");
        return match.Success ? match.Value.ToLowerInvariant() : string.Empty;
    }

    public void SetPowerPlanGuid(string guid)
    {
        var (exitCode, _, stderr) = RunProcess("powercfg.exe", $"/setactive {guid}", 5_000);
        if (exitCode != 0)
        {
            throw new InvalidOperationException($"powercfg /setactive failed ({exitCode}): {stderr}");
        }
    }

    public string? FindHighPerformancePowerPlanGuid()
    {
        var (_, stdout, _) = RunProcess("powercfg.exe", "/list", 5_000);
        var lines = stdout.Split(['\r', '\n'], StringSplitOptions.RemoveEmptyEntries);

        // Prefer Ultimate Performance if present, otherwise High Performance
        string? highPerf = null;
        foreach (var line in lines)
        {
            var match = Regex.Match(line, @"[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}");
            if (!match.Success) continue;
            var guid = match.Value.ToLowerInvariant();
            if (guid == "e9a42b02-d5df-448d-aa00-03f14749eb61" ||
                line.Contains("Ultimate", StringComparison.OrdinalIgnoreCase) ||
                line.Contains("Eccellenti", StringComparison.OrdinalIgnoreCase))
            {
                return guid;
            }
            if (guid == "8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c" ||
                line.Contains("High performance", StringComparison.OrdinalIgnoreCase) ||
                line.Contains("Prestazioni elevate", StringComparison.OrdinalIgnoreCase))
            {
                highPerf = guid;
            }
        }

        return highPerf;
    }

    public void SetCoreParkingMinCores(int percent)
    {
        var clamped = Math.Clamp(percent, 0, 100);
        var (exitCode, _, stderr) = RunProcess(
            "powercfg.exe",
            $"-setacvalueindex scheme_current sub_processor CPMINCORES {clamped}",
            5_000
        );
        if (exitCode != 0)
        {
            throw new InvalidOperationException($"powercfg CPMINCORES failed ({exitCode}): {stderr}");
        }
        RunProcess("powercfg.exe", "/setactive scheme_current", 5_000);
    }

    public void SetUsbAndPciePowerSaving(bool disablePowerSaving)
    {
        var usbVal = disablePowerSaving ? 0 : 1;
        var pcieVal = disablePowerSaving ? 0 : 1;
        // USB Selective Suspend (0 = Disabled, 1 = Enabled)
        RunProcess("powercfg.exe", $"-setacvalueindex scheme_current 2a737441-1930-4402-8d77-b2bebba308a3 48e6b7a6-50f5-4782-a5d4-53bb8f07e226 {usbVal}", 5_000);
        // PCIe Link State Power Management (0 = Off, 1 = Moderate)
        RunProcess("powercfg.exe", $"-setacvalueindex scheme_current 501a4d13-42af-4429-9fd1-a8218c268e20 ee12f906-d277-404b-b6da-e5fa1a576df5 {pcieVal}", 5_000);
        // Wi-Fi Power Saving Mode (0 = Maximum Performance, 1 = Low Power Saving)
        RunProcess("powercfg.exe", $"-setacvalueindex scheme_current 19cbb8fa-5279-450e-9fac-8a3d5fedd0c1 12bbebe6-58d6-4636-95bb-3217ef867c1a {pcieVal}", 5_000);
        RunProcess("powercfg.exe", "/setactive scheme_current", 5_000);
    }

    public void RunNetsh(string arguments)
    {
        var (exitCode, _, stderr) = RunProcess("netsh.exe", arguments, 8_000);
        if (exitCode != 0)
        {
            throw new InvalidOperationException($"netsh failed ({exitCode}): {stderr}");
        }
    }

    public (string InterfaceName, string PreviousDns) SetActiveAdapterDns(string primary, string secondary)
    {
        if (!System.Net.IPAddress.TryParse(primary, out var pIp) ||
            pIp.AddressFamily != System.Net.Sockets.AddressFamily.InterNetwork)
        {
            throw new ArgumentException($"Invalid primary IPv4 address: {primary}");
        }
        var hasSecondary = !string.IsNullOrWhiteSpace(secondary);
        if (hasSecondary &&
            (!System.Net.IPAddress.TryParse(secondary, out var sIp) ||
             sIp.AddressFamily != System.Net.Sockets.AddressFamily.InterNetwork))
        {
            throw new ArgumentException($"Invalid secondary IPv4 address: {secondary}");
        }

        var active = NetworkInterface.GetAllNetworkInterfaces()
            .FirstOrDefault(n => n.OperationalStatus == OperationalStatus.Up &&
                                 n.NetworkInterfaceType != NetworkInterfaceType.Loopback &&
                                 n.GetIPProperties().GatewayAddresses.Count > 0)
            ?? throw new InvalidOperationException("No active network interface with a gateway found.");

        // Check Tcpip Interfaces NameServer in registry to distinguish DHCP from static DNS
        var regNameServer = ReadRegistry(
            "HKLM",
            $@"SYSTEM\CurrentControlSet\Services\Tcpip\Parameters\Interfaces\{active.Id}",
            "NameServer");
        var prevDns = regNameServer.Exists && !string.IsNullOrWhiteSpace(regNameServer.Value)
            ? regNameServer.Value.Replace(' ', ',')
            : "dhcp";

        var safeName = active.Name.Replace("\"", "");
        RunNetsh($"interface ipv4 set dns name=\"{safeName}\" static {pIp}");
        if (hasSecondary)
        {
            RunNetsh($"interface ipv4 add dns name=\"{safeName}\" {secondary.Trim()} index=2");
        }
        FlushDns();

        return (active.Name, prevDns);
    }

    public void ResetAdapterDns(string interfaceName, string previousDns)
    {
        if (string.IsNullOrWhiteSpace(previousDns) || previousDns.Equals("dhcp", StringComparison.OrdinalIgnoreCase))
        {
            RunNetsh($"interface ipv4 set dns name=\"{interfaceName}\" source=dhcp");
        }
        else
        {
            var parts = previousDns.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
            if (parts.Length > 0)
            {
                RunNetsh($"interface ipv4 set dns name=\"{interfaceName}\" static {parts[0]}");
                if (parts.Length > 1)
                {
                    RunNetsh($"interface ipv4 add dns name=\"{interfaceName}\" {parts[1]} index=2");
                }
            }
        }
        FlushDns();
    }

    public void FlushDns()
    {
        RunProcess("ipconfig.exe", "/flushdns", 5_000);
    }

    private static RegistryKey OpenBaseKey(string hive)
    {
        return hive.ToUpperInvariant() switch
        {
            "HKLM" => RegistryKey.OpenBaseKey(RegistryHive.LocalMachine, RegistryView.Registry64),
            "HKCU" => RegistryKey.OpenBaseKey(RegistryHive.CurrentUser, RegistryView.Registry64),
            _ => throw new ArgumentException($"Unsupported registry hive: {hive}"),
        };
    }

    private static (int ExitCode, string Stdout, string Stderr) RunProcess(string fileName, string args, int timeoutMs)
    {
        using var proc = new Process
        {
            StartInfo = new ProcessStartInfo
            {
                FileName = fileName,
                Arguments = args,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true,
            },
        };

        proc.Start();
        var stdoutTask = proc.StandardOutput.ReadToEndAsync();
        var stderrTask = proc.StandardError.ReadToEndAsync();
        if (!proc.WaitForExit(timeoutMs))
        {
            try { proc.Kill(entireProcessTree: true); } catch { }
            return (-1, string.Empty, "Process timed out");
        }

        Task.WaitAll([stdoutTask, stderrTask], TimeSpan.FromSeconds(2));
        var stdout = stdoutTask.IsCompletedSuccessfully ? stdoutTask.Result : string.Empty;
        var stderr = stderrTask.IsCompletedSuccessfully ? stderrTask.Result : string.Empty;
        return (proc.ExitCode, stdout, stderr);
    }
}
