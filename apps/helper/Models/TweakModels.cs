using System.Text.Json;
using System.Text.Json.Serialization;

namespace Krovex.Helper.Models;

public sealed class TweakStep
{
    [JsonPropertyName("type")]
    public string Type { get; set; } = string.Empty;

    [JsonPropertyName("hive")]
    public string? Hive { get; set; }

    [JsonPropertyName("path")]
    public string? Path { get; set; }

    [JsonPropertyName("name")]
    public string? Name { get; set; }

    [JsonPropertyName("valueType")]
    public string? ValueType { get; set; }

    [JsonPropertyName("value")]
    public JsonElement? Value { get; set; }

    [JsonPropertyName("serviceName")]
    public string? ServiceName { get; set; }

    [JsonPropertyName("startMode")]
    public string? StartMode { get; set; }

    [JsonPropertyName("action")]
    public string? Action { get; set; }

    [JsonPropertyName("command")]
    public string? Command { get; set; }

    [JsonPropertyName("revertCommand")]
    public string? RevertCommand { get; set; }

    [JsonPropertyName("primary")]
    public string? Primary { get; set; }

    [JsonPropertyName("secondary")]
    public string? Secondary { get; set; }
}

public sealed class TweakDefinition
{
    [JsonPropertyName("id")]
    public string Id { get; set; } = string.Empty;

    [JsonPropertyName("category")]
    public string Category { get; set; } = string.Empty;

    [JsonPropertyName("title")]
    public string Title { get; set; } = string.Empty;

    [JsonPropertyName("description")]
    public string Description { get; set; } = string.Empty;

    [JsonPropertyName("risk")]
    public string Risk { get; set; } = "safe";

    [JsonPropertyName("recommended")]
    public bool Recommended { get; set; }

    [JsonPropertyName("requiresReboot")]
    public bool RequiresReboot { get; set; }

    [JsonPropertyName("minWindowsBuild")]
    public int MinWindowsBuild { get; set; }

    [JsonPropertyName("notes")]
    public string? Notes { get; set; }

    [JsonPropertyName("steps")]
    public List<TweakStep> Steps { get; set; } = [];
}

public sealed class TweakWithState
{
    [JsonPropertyName("id")]
    public string Id { get; set; } = string.Empty;

    [JsonPropertyName("category")]
    public string Category { get; set; } = string.Empty;

    [JsonPropertyName("title")]
    public string Title { get; set; } = string.Empty;

    [JsonPropertyName("description")]
    public string Description { get; set; } = string.Empty;

    [JsonPropertyName("risk")]
    public string Risk { get; set; } = string.Empty;

    [JsonPropertyName("recommended")]
    public bool Recommended { get; set; }

    [JsonPropertyName("requiresReboot")]
    public bool RequiresReboot { get; set; }

    [JsonPropertyName("minWindowsBuild")]
    public int MinWindowsBuild { get; set; }

    [JsonPropertyName("notes")]
    public string? Notes { get; set; }

    [JsonPropertyName("steps")]
    public List<TweakStep> Steps { get; set; } = [];

    [JsonPropertyName("applied")]
    public bool Applied { get; set; }

    [JsonPropertyName("hasBackup")]
    public bool HasBackup { get; set; }

    [JsonPropertyName("supported")]
    public bool Supported { get; set; }
}

public sealed class StepBackupRecord
{
    public int StepIndex { get; set; }
    public string StepType { get; set; } = string.Empty;
    public string Target { get; set; } = string.Empty;
    public bool Existed { get; set; }
    public string? PreviousValue { get; set; }
    public string? PreviousValueType { get; set; }
    public Dictionary<string, string?> Extra { get; set; } = [];
}

public sealed class TweakBackupEntry
{
    public string TweakId { get; set; } = string.Empty;
    public DateTimeOffset AppliedAtUtc { get; set; }
    public List<StepBackupRecord> Steps { get; set; } = [];
}

public sealed class BackupStateFile
{
    public Dictionary<string, TweakBackupEntry> Backups { get; set; } = [];
    public List<string> ActionHistory { get; set; } = [];
}

public sealed class TweakActionResult
{
    [JsonPropertyName("ok")]
    public bool Ok { get; set; }

    [JsonPropertyName("tweakId")]
    public string TweakId { get; set; } = string.Empty;

    [JsonPropertyName("applied")]
    public bool? Applied { get; set; }

    [JsonPropertyName("requiresReboot")]
    public bool? RequiresReboot { get; set; }

    [JsonPropertyName("error")]
    public string? Error { get; set; }
}

public sealed class AuditLogEntry
{
    [JsonPropertyName("id")]
    public string Id { get; set; } = Guid.NewGuid().ToString("N")[..12];

    [JsonPropertyName("timestamp")]
    public string Timestamp { get; set; } = DateTimeOffset.UtcNow.ToString("O");

    [JsonPropertyName("action")]
    public string Action { get; set; } = string.Empty;

    [JsonPropertyName("tweakId")]
    public string TweakId { get; set; } = string.Empty;

    [JsonPropertyName("target")]
    public string Target { get; set; } = string.Empty;

    [JsonPropertyName("oldValue")]
    public string OldValue { get; set; } = string.Empty;

    [JsonPropertyName("newValue")]
    public string NewValue { get; set; } = string.Empty;

    [JsonPropertyName("result")]
    public string Result { get; set; } = "ok";

    [JsonPropertyName("message")]
    public string? Message { get; set; }
}

public sealed class HelperStatus
{
    [JsonPropertyName("connected")]
    public bool Connected { get; set; } = true;

    [JsonPropertyName("elevated")]
    public bool Elevated { get; set; }

    [JsonPropertyName("version")]
    public string Version { get; set; } = "0.1.0";

    [JsonPropertyName("restorePointCreatedThisSession")]
    public bool RestorePointCreatedThisSession { get; set; }

    [JsonPropertyName("rebootRequired")]
    public bool RebootRequired { get; set; }
}

public sealed class PipeRequest
{
    [JsonPropertyName("id")]
    public string Id { get; set; } = string.Empty;

    [JsonPropertyName("token")]
    public string Token { get; set; } = string.Empty;

    [JsonPropertyName("method")]
    public string Method { get; set; } = string.Empty;

    [JsonPropertyName("tweakId")]
    public string? TweakId { get; set; }

    [JsonPropertyName("payload")]
    public JsonElement? Payload { get; set; }
}

public sealed class PipeResponse
{
    [JsonPropertyName("id")]
    public string Id { get; set; } = string.Empty;

    [JsonPropertyName("ok")]
    public bool Ok { get; set; }

    [JsonPropertyName("error")]
    public string? Error { get; set; }

    [JsonPropertyName("data")]
    public object? Data { get; set; }
}
