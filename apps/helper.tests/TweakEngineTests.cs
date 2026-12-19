using System.Text.Json;
using Krovex.Helper.Engine;
using Krovex.Helper.Models;
using Xunit;

namespace Krovex.Helper.Tests;

internal sealed class FakeSystemOperations : ISystemOperations
{
    public bool Elevated { get; set; } = true;
    public int BuildNumber { get; set; } = 22631;
    public int RestorePointCalls { get; private set; }

    public Dictionary<string, (string Value, string ValueType)> Registry { get; } = new(StringComparer.OrdinalIgnoreCase);
    public Dictionary<string, string> Services { get; } = new(StringComparer.OrdinalIgnoreCase)
    {
        ["SysMain"] = "Automatic",
        ["DiagTrack"] = "Automatic",
    };

    public string ActivePowerPlan { get; set; } = "381b4222-f694-41f0-9685-ff5bb260df2e"; // Balanced
    public string HighPerfPlan { get; set; } = "8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c";
    public int CoreParkingMinCores { get; set; } = 5;
    public List<string> NetshLog { get; } = [];
    public string ActiveDns { get; set; } = "dhcp";

    public bool IsElevated() => Elevated;
    public int GetWindowsBuildNumber() => BuildNumber;

    public (bool Ok, string Message) CreateRestorePoint(string description)
    {
        RestorePointCalls++;
        return (true, $"Created: {description}");
    }

    private static string Key(string hive, string path, string name) => $"{hive}\\{path}\\{name}";

    public RegistryReadResult ReadRegistry(string hive, string path, string name)
    {
        return Registry.TryGetValue(Key(hive, path, name), out var entry)
            ? new RegistryReadResult(true, entry.Value, entry.ValueType)
            : new RegistryReadResult(false, null, null);
    }

    public void WriteRegistry(string hive, string path, string name, string valueType, object value)
    {
        Registry[Key(hive, path, name)] = (value.ToString() ?? "", valueType);
    }

    public void DeleteRegistryValue(string hive, string path, string name)
    {
        Registry.Remove(Key(hive, path, name));
    }

    public IReadOnlyList<string> GetActiveTcpInterfaceSubkeys() =>
        [@"SYSTEM\CurrentControlSet\Services\Tcpip\Parameters\Interfaces\{TEST-NIC-1}"];

    public string? GetServiceStartMode(string serviceName) =>
        Services.TryGetValue(serviceName, out var mode) ? mode : null;

    public void SetServiceStartMode(string serviceName, string startMode) =>
        Services[serviceName] = startMode;

    public string GetActivePowerPlanGuid() => ActivePowerPlan;
    public void SetPowerPlanGuid(string guid) => ActivePowerPlan = guid;
    public string? FindHighPerformancePowerPlanGuid() => HighPerfPlan;
    public void SetCoreParkingMinCores(int percent) => CoreParkingMinCores = percent;
    public bool UsbPciePowerSavingDisabled { get; private set; }
    public void SetUsbAndPciePowerSaving(bool disablePowerSaving) => UsbPciePowerSavingDisabled = disablePowerSaving;
    public void RunNetsh(string arguments) => NetshLog.Add(arguments);

    public (string InterfaceName, string PreviousDns) SetActiveAdapterDns(string primary, string secondary)
    {
        var prev = ActiveDns;
        ActiveDns = $"{primary},{secondary}";
        return ("Ethernet", prev);
    }

    public void ResetAdapterDns(string interfaceName, string previousDns) => ActiveDns = previousDns;
    public void FlushDns() { }
}

internal sealed class InMemoryBackupStore : IBackupStore
{
    public BackupStateFile State { get; private set; } = new();
    public BackupStateFile Load() => State;
    public void Save(BackupStateFile state) => State = state;
}

internal sealed class InMemoryAuditLogger : IAuditLogger
{
    public List<AuditLogEntry> Entries { get; } = [];
    public void Log(AuditLogEntry entry) => Entries.Add(entry);
    public IReadOnlyList<AuditLogEntry> ReadAll(int limit = 250) => Entries.TakeLast(limit).Reverse().ToList();
}

public sealed class TweakEngineTests
{
    private static List<TweakDefinition> LoadRealCatalog()
    {
        var path = Path.Combine(AppContext.BaseDirectory, "tweaks.catalog.json");
        var json = File.ReadAllText(path);
        return JsonSerializer.Deserialize<List<TweakDefinition>>(json) ?? [];
    }

    [Fact]
    public void RegistryTweak_ApplyAndRevert_RestoresOriginalValueAndDeletesNewKey()
    {
        var catalog = LoadRealCatalog();
        var sys = new FakeSystemOperations();
        // Existing value before tweak
        sys.WriteRegistry("HKCU", @"System\GameConfigStore", "GameDVR_Enabled", "DWORD", 1);
        // HKLM policy key does NOT exist initially

        var store = new InMemoryBackupStore();
        var logger = new InMemoryAuditLogger();
        var engine = new TweakEngine(catalog, sys, store, logger);

        var applyRes = engine.Apply("perf.disable_game_dvr");
        Assert.True(applyRes.Ok);
        Assert.Equal("0", sys.ReadRegistry("HKCU", @"System\GameConfigStore", "GameDVR_Enabled").Value);
        Assert.Equal("0", sys.ReadRegistry("HKLM", @"SOFTWARE\Policies\Microsoft\Windows\GameDVR", "AllowGameDVR").Value);

        var revertRes = engine.Revert("perf.disable_game_dvr");
        Assert.True(revertRes.Ok);
        // Existing key restored to 1
        Assert.Equal("1", sys.ReadRegistry("HKCU", @"System\GameConfigStore", "GameDVR_Enabled").Value);
        // Previously missing key deleted cleanly
        Assert.False(sys.ReadRegistry("HKLM", @"SOFTWARE\Policies\Microsoft\Windows\GameDVR", "AllowGameDVR").Exists);
    }

    [Fact]
    public void RestorePoint_IsCreatedOnlyOncePerSession()
    {
        var catalog = LoadRealCatalog();
        var sys = new FakeSystemOperations();
        var engine = new TweakEngine(catalog, sys, new InMemoryBackupStore(), new InMemoryAuditLogger());

        Assert.True(engine.Apply("perf.game_mode_on").Ok);
        Assert.True(engine.Apply("perf.disable_mouse_accel").Ok);
        Assert.Equal(1, sys.RestorePointCalls);
    }

    [Fact]
    public void PowerPlanAndRegistry_ApplyAndRestoreAll_RestoresEverything()
    {
        var catalog = LoadRealCatalog();
        var sys = new FakeSystemOperations();
        var originalPlan = sys.ActivePowerPlan;
        var engine = new TweakEngine(catalog, sys, new InMemoryBackupStore(), new InMemoryAuditLogger());

        Assert.True(engine.Apply("perf.power_plan_high").Ok);
        Assert.True(engine.Apply("perf.startup_delay_zero").Ok);
        Assert.Equal(sys.HighPerfPlan, sys.ActivePowerPlan);
        Assert.Equal("0", sys.ReadRegistry("HKCU", @"Software\Microsoft\Windows\CurrentVersion\Explorer\Serialize", "StartupDelayInMSec").Value);

        var results = engine.RestoreAll();
        Assert.All(results, r => Assert.True(r.Ok));
        Assert.Equal(originalPlan, sys.ActivePowerPlan);
        Assert.False(sys.ReadRegistry("HKCU", @"Software\Microsoft\Windows\CurrentVersion\Explorer\Serialize", "StartupDelayInMSec").Exists);
    }

    [Fact]
    public void AntiCheatSafety_CatalogContainsZeroProtectedServices_AndEngineBlocksThem()
    {
        var catalog = LoadRealCatalog();
        // Verify no tweak in the shipped catalog touches any protected service or Defender/UAC/HVCI registry key
        foreach (var tweak in catalog)
        {
            foreach (var step in tweak.Steps)
            {
                if (step.Type == "service")
                {
                    Assert.DoesNotContain(step.ServiceName ?? "", TweakEngine.ProtectedServices);
                }
                if (step.Type == "registry" && step.Path is not null)
                {
                    Assert.DoesNotContain(
                        TweakEngine.ProtectedRegistryPrefixes,
                        prefix => step.Path.StartsWith(prefix, StringComparison.OrdinalIgnoreCase));
                }
            }
        }

        // Verify engine hard-blocks even a custom injected service step for DiagTrack / SysMain / PcaSvc
        var maliciousTweak = new TweakDefinition
        {
            Id = "test.blocked_service",
            Category = "privacy",
            Title = "Blocked Service",
            Description = "Should never run",
            MinWindowsBuild = 10240,
            Steps = [new TweakStep { Type = "service", ServiceName = "DiagTrack", StartMode = "Disabled" }],
        };
        var sys = new FakeSystemOperations();
        var engine = new TweakEngine([maliciousTweak], sys, new InMemoryBackupStore(), new InMemoryAuditLogger());
        var res = engine.Apply("test.blocked_service");
        Assert.False(res.Ok);
        Assert.Equal("Automatic", sys.Services["DiagTrack"]);
    }

    [Fact]
    public void RevertLast_RevertsOnlyMostRecentAction()
    {
        var catalog = LoadRealCatalog();
        var sys = new FakeSystemOperations();
        var engine = new TweakEngine(catalog, sys, new InMemoryBackupStore(), new InMemoryAuditLogger());

        Assert.True(engine.Apply("perf.game_mode_on").Ok);
        Assert.True(engine.Apply("net.dns_cloudflare").Ok);
        Assert.Equal("1.1.1.1,1.0.0.1", sys.ActiveDns);

        var revertLast = engine.RevertLast();
        Assert.True(revertLast.Ok);
        Assert.Equal("net.dns_cloudflare", revertLast.TweakId);
        Assert.Equal("dhcp", sys.ActiveDns);
        // First tweak still active
        Assert.Equal("1", sys.ReadRegistry("HKCU", @"Software\Microsoft\GameBar", "AutoGameModeEnabled").Value);
    }

    [Fact]
    public void NonElevatedHelper_BlocksHklmAndSystemTweaks()
    {
        var catalog = LoadRealCatalog();
        var sys = new FakeSystemOperations { Elevated = false };
        var engine = new TweakEngine(catalog, sys, new InMemoryBackupStore(), new InMemoryAuditLogger());

        var res = engine.Apply("perf.mmcss_gaming");
        Assert.False(res.Ok);
        Assert.Contains("Administrator", res.Error, StringComparison.OrdinalIgnoreCase);
    }
}
