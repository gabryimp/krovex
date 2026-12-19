using System.Text.Json;
using Krovex.Helper.Engine;
using Krovex.Helper.Ipc;
using Krovex.Helper.Models;

namespace Krovex.Helper;

internal static class Program
{
    public static async Task<int> Main(string[] args)
    {
        var pipeName = GetArg(args, "--pipe") ?? "krovex-helper";
        var token = GetArg(args, "--token") ?? string.Empty;
        var catalogPath = GetArg(args, "--catalog")
            ?? Path.Combine(AppContext.BaseDirectory, "tweaks.catalog.json");

        if (string.IsNullOrWhiteSpace(token))
        {
            Console.Error.WriteLine("Krovex.Helper requires --token <sessionToken>.");
            return 2;
        }

        if (!File.Exists(catalogPath))
        {
            Console.Error.WriteLine($"Catalog not found at {catalogPath}");
            return 3;
        }

        var catalogJson = await File.ReadAllTextAsync(catalogPath);
        var catalog = JsonSerializer.Deserialize<List<TweakDefinition>>(catalogJson) ?? [];

        var dataRoot = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "Krovex");
        var backupFile = Path.Combine(dataRoot, "tweak-backups.dat");
        var logFile = Path.Combine(dataRoot, "logs", "audit.jsonl");

        var sys = new WindowsSystemOperations();
        var backupStore = new EncryptedBackupStore(backupFile, useDpapi: true);
        var logger = new FileAuditLogger(logFile);
        var engine = new TweakEngine(catalog, sys, backupStore, logger);
        using var boost = new BoostService(sys, logger);
        using var tuning = new HardwareTuningService(sys, logger, dataRoot);
        using var cts = new CancellationTokenSource();
        var server = new NamedPipeServer(pipeName, token, engine, boost, tuning, logger, () => cts.Cancel());
        Console.CancelKeyPress += (_, e) =>
        {
            e.Cancel = true;
            cts.Cancel();
        };

        await server.RunAsync(cts.Token);
        return 0;
    }

    private static string? GetArg(string[] args, string flag)
    {
        for (var i = 0; i < args.Length - 1; i++)
        {
            if (string.Equals(args[i], flag, StringComparison.OrdinalIgnoreCase))
            {
                return args[i + 1];
            }
        }
        return null;
    }
}
