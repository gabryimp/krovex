using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Krovex.Helper.Models;

namespace Krovex.Helper.Engine;

public interface IBackupStore
{
    BackupStateFile Load();
    void Save(BackupStateFile state);
}

public sealed class EncryptedBackupStore : IBackupStore
{
    private static readonly byte[] Entropy = Encoding.UTF8.GetBytes("Krovex.BackupState.v1");
    private readonly string _filePath;
    private readonly bool _useDpapi;

    public EncryptedBackupStore(string filePath, bool useDpapi = true)
    {
        _filePath = filePath;
        _useDpapi = useDpapi;
    }

    public BackupStateFile Load()
    {
        if (!File.Exists(_filePath))
        {
            return new BackupStateFile();
        }

        try
        {
            var raw = File.ReadAllBytes(_filePath);
            var plain = _useDpapi
                ? ProtectedData.Unprotect(raw, Entropy, DataProtectionScope.CurrentUser)
                : raw;
            var json = Encoding.UTF8.GetString(plain);
            return JsonSerializer.Deserialize<BackupStateFile>(json) ?? new BackupStateFile();
        }
        catch
        {
            // Preserve unreadable/corrupt backup file instead of silently overwriting it on next Save()
            try
            {
                var corruptPath = $"{_filePath}.corrupt.{DateTime.UtcNow:yyyyMMddHHmmss}";
                File.Copy(_filePath, corruptPath, overwrite: true);
            }
            catch
            {
                // best effort
            }
            return new BackupStateFile();
        }
    }

    public void Save(BackupStateFile state)
    {
        var dir = Path.GetDirectoryName(_filePath);
        if (!string.IsNullOrEmpty(dir))
        {
            Directory.CreateDirectory(dir);
        }

        var json = JsonSerializer.Serialize(state, new JsonSerializerOptions { WriteIndented = true });
        var plain = Encoding.UTF8.GetBytes(json);
        var bytes = _useDpapi
            ? ProtectedData.Protect(plain, Entropy, DataProtectionScope.CurrentUser)
            : plain;

        var tmpPath = $"{_filePath}.{Guid.NewGuid():N}.tmp";
        File.WriteAllBytes(tmpPath, bytes);
        File.Move(tmpPath, _filePath, overwrite: true);
    }
}
