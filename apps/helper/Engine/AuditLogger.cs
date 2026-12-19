using System.Text.Json;
using Krovex.Helper.Models;

namespace Krovex.Helper.Engine;

public interface IAuditLogger
{
    void Log(AuditLogEntry entry);
    IReadOnlyList<AuditLogEntry> ReadAll(int limit = 250);
}

public sealed class FileAuditLogger : IAuditLogger
{
    private readonly string _filePath;
    private readonly object _lock = new();

    public FileAuditLogger(string filePath)
    {
        _filePath = filePath;
    }

    public void Log(AuditLogEntry entry)
    {
        lock (_lock)
        {
            var dir = Path.GetDirectoryName(_filePath);
            if (!string.IsNullOrEmpty(dir))
            {
                Directory.CreateDirectory(dir);
            }

            var line = JsonSerializer.Serialize(entry);
            File.AppendAllText(_filePath, line + Environment.NewLine);
        }
    }

    public IReadOnlyList<AuditLogEntry> ReadAll(int limit = 250)
    {
        lock (_lock)
        {
            if (!File.Exists(_filePath))
            {
                return [];
            }

            var lines = File.ReadAllLines(_filePath);
            var results = new List<AuditLogEntry>();
            for (var i = lines.Length - 1; i >= 0 && results.Count < limit; i--)
            {
                var line = lines[i].Trim();
                if (string.IsNullOrEmpty(line)) continue;
                try
                {
                    var item = JsonSerializer.Deserialize<AuditLogEntry>(line);
                    if (item is not null) results.Add(item);
                }
                catch
                {
                    // Skip malformed log line
                }
            }

            return results;
        }
    }
}
