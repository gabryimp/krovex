import { useCallback, useEffect, useState } from 'react';
import { Download, FileText, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { AuditLogEntry } from '@krovex/shared';
import { Badge, Button, Card, StaggerContainer, StaggerItem, toast } from '@/components/ui';

export function LogsPage() {
  const { t } = useTranslation();
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(async () => {
    if (!window.krovex) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await window.krovex.logs.list();
      setLogs(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const handleExport = async () => {
    if (!window.krovex) return;
    const res = await window.krovex.logs.exportTxt();
    if (res.ok && res.filePath) {
      toast(`Log exported to ${res.filePath}`, 'success');
    }
  };

  const handleExportDiagnostics = async () => {
    if (!window.krovex) return;
    const res = await window.krovex.logs.exportDiagnostics();
    if (res.ok && res.filePath) {
      toast(`Support diagnostic report saved to ${res.filePath}`, 'success');
    }
  };

  return (
    <StaggerContainer className="space-y-5">
      <StaggerItem className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-kx-text">
              {t('pages.logs.title')}
            </h1>
            <Badge variant="neutral">{logs.length} entries</Badge>
          </div>
          <p className="mt-1 text-xs text-kx-muted">{t('pages.logs.subtitle')}</p>
        </div>

        <div className="flex items-center gap-2">
          <Button size="sm" variant="ghost" onClick={() => void loadLogs()}>
            <RefreshCw className="h-3.5 w-3.5" />
            {t('ui.common.refresh')}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => void handleExportDiagnostics()}>
            <FileText className="h-3.5 w-3.5" />
            {t('ui.logs.exportDiagnostics')}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={logs.length === 0}
            onClick={() => void handleExport()}
          >
            <Download className="h-3.5 w-3.5" />
            {t('pages.logs.exportTxt')}
          </Button>
        </div>
      </StaggerItem>

      <StaggerItem>
        <Card padding="none" className="overflow-hidden font-mono text-xs">
          {loading ? (
            <div className="p-6 text-center text-kx-muted">...</div>
          ) : logs.length === 0 ? (
            <div className="p-8 text-center text-kx-muted">{t('ui.logs.noLogs')}</div>
          ) : (
            <div className="divide-y divide-kx-border/60">
              {logs.map((entry) => (
                <div
                  key={entry.id}
                  className="flex flex-wrap items-center gap-3 px-4 py-3 transition-colors hover:bg-kx-surface-hover/50"
                >
                  <span className="tabular-nums-mono shrink-0 text-[11px] text-kx-subtle">
                    {new Date(entry.timestamp).toLocaleString()}
                  </span>
                  <span className="shrink-0 text-kx-accent">{entry.action}</span>
                  <span className="shrink-0 text-kx-muted">{entry.tweakId}</span>
                  <span className="min-w-0 flex-1 truncate text-kx-text">
                    {entry.target}: <span className="text-kx-muted">{entry.oldValue}</span> →{' '}
                    <span className="text-kx-text">{entry.newValue}</span>
                    {entry.message ? ` (${entry.message})` : ''}
                  </span>
                  <Badge
                    variant={
                      entry.result === 'ok'
                        ? 'success'
                        : entry.result === 'skipped'
                          ? 'warning'
                          : 'danger'
                    }
                  >
                    {entry.result.toUpperCase()}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </StaggerItem>
    </StaggerContainer>
  );
}
