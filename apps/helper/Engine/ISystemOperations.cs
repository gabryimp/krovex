namespace Krovex.Helper.Engine;

public readonly record struct RegistryReadResult(bool Exists, string? Value, string? ValueType);

public interface ISystemOperations
{
    bool IsElevated();
    int GetWindowsBuildNumber();
    (bool Ok, string Message) CreateRestorePoint(string description);

    RegistryReadResult ReadRegistry(string hive, string path, string name);
    void WriteRegistry(string hive, string path, string name, string valueType, object value);
    void DeleteRegistryValue(string hive, string path, string name);

    IReadOnlyList<string> GetActiveTcpInterfaceSubkeys();

    string? GetServiceStartMode(string serviceName);
    void SetServiceStartMode(string serviceName, string startMode);

    string GetActivePowerPlanGuid();
    void SetPowerPlanGuid(string guid);
    string? FindHighPerformancePowerPlanGuid();
    void SetCoreParkingMinCores(int percent);
    void SetUsbAndPciePowerSaving(bool disablePowerSaving);

    void RunNetsh(string arguments);

    (string InterfaceName, string PreviousDns) SetActiveAdapterDns(string primary, string secondary);
    void ResetAdapterDns(string interfaceName, string previousDns);
    void FlushDns();
}
