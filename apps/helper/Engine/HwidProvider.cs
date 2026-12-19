using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json.Serialization;
using Microsoft.Win32;

namespace Krovex.Helper.Engine;

public sealed class HwidPayload
{
    [JsonPropertyName("hwid")]
    public string Hwid { get; set; } = string.Empty;

    [JsonPropertyName("shortHwid")]
    public string ShortHwid { get; set; } = string.Empty;

    [JsonPropertyName("componentsCount")]
    public int ComponentsCount { get; set; }

    [JsonPropertyName("debuggerAttached")]
    public bool DebuggerAttached { get; set; }
}

public static class HwidProvider
{
    public static HwidPayload Compute()
    {
        var components = new List<string>();

        var machineGuid = ReadHklmString(@"SOFTWARE\Microsoft\Cryptography", "MachineGuid");
        if (!string.IsNullOrWhiteSpace(machineGuid)) components.Add($"mg:{machineGuid}");

        var cpuName = ReadHklmString(@"HARDWARE\DESCRIPTION\System\CentralProcessor\0", "ProcessorNameString");
        if (!string.IsNullOrWhiteSpace(cpuName)) components.Add($"cpu:{cpuName.Trim()}");

        var boardProduct = ReadHklmString(@"HARDWARE\DESCRIPTION\System\BIOS", "BaseBoardProduct");
        var sysVendor = ReadHklmString(@"HARDWARE\DESCRIPTION\System\BIOS", "SystemManufacturer");
        if (!string.IsNullOrWhiteSpace(boardProduct) || !string.IsNullOrWhiteSpace(sysVendor))
        {
            components.Add($"mb:{sysVendor?.Trim()}:{boardProduct?.Trim()}");
        }

        var machineName = Environment.MachineName;
        if (!string.IsNullOrWhiteSpace(machineName)) components.Add($"host:{machineName}");

        var raw = string.Join("|", components);
        var hashBytes = SHA256.HashData(Encoding.UTF8.GetBytes($"krovex-hwid-v1:{raw}"));
        var hex = Convert.ToHexString(hashBytes).ToLowerInvariant();

        return new HwidPayload
        {
            Hwid = hex,
            ShortHwid = $"{hex[..8].ToUpperInvariant()}-{hex[8..16].ToUpperInvariant()}",
            ComponentsCount = components.Count,
            DebuggerAttached = Debugger.IsAttached,
        };
    }

    private static string? ReadHklmString(string path, string name)
    {
        try
        {
            using var key = RegistryKey
                .OpenBaseKey(RegistryHive.LocalMachine, RegistryView.Registry64)
                .OpenSubKey(path, writable: false);
            return key?.GetValue(name)?.ToString();
        }
        catch
        {
            return null;
        }
    }
}
