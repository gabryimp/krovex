import { motion } from 'framer-motion';
import {
  Activity,
  BookOpenCheck,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Eye,
  Gamepad2,
  KeyRound,
  Network,
  ScrollText,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { NavPageId } from '@krovex/shared';
import { cn } from '@/lib/cn';
import { Tooltip } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';

interface NavItem {
  id: NavPageId;
  icon: LucideIcon;
  section: 'core' | 'optimize' | 'system';
}

const NAV_ITEMS: NavItem[] = [
  // Core daily use
  { id: 'dashboard', icon: Activity, section: 'core' },
  { id: 'boost', icon: Zap, section: 'core' },
  { id: 'games', icon: Gamepad2, section: 'core' },
  // Optimization engine
  { id: 'autoconfig', icon: Sparkles, section: 'optimize' },
  { id: 'tweaks', icon: SlidersHorizontal, section: 'optimize' },
  { id: 'tuning', icon: Cpu, section: 'optimize' },
  { id: 'network', icon: Network, section: 'optimize' },
  { id: 'cleaner', icon: Trash2, section: 'optimize' },
  // Guides & System
  { id: 'guide', icon: BookOpenCheck, section: 'system' },
  { id: 'logs', icon: ScrollText, section: 'system' },
  { id: 'settings', icon: Settings, section: 'system' },
  { id: 'license', icon: KeyRound, section: 'system' },
];

export function Sidebar() {
  const { t } = useTranslation();
  const activePage = useAppStore((s) => s.activePage);
  const setActivePage = useAppStore((s) => s.setActivePage);
  const collapsed = useAppStore((s) => s.settings.sidebarCollapsed);
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const boostActive = useAppStore((s) => s.boostActive);
  const isIt = useAppStore((s) => s.settings.language === 'it');

  const coreItems = NAV_ITEMS.filter((i) => i.section === 'core');
  const optimizeItems = NAV_ITEMS.filter((i) => i.section === 'optimize');
  const systemItems = NAV_ITEMS.filter((i) => i.section === 'system');

  const renderItem = (item: NavItem) => {
    const Icon = item.icon;
    const isActive = activePage === item.id;
    const label = t(`nav.${item.id}`);

    const button = (
      <button
        key={item.id}
        type="button"
        onClick={() => setActivePage(item.id)}
        className={cn(
          'group relative flex h-9 w-full items-center gap-3 rounded-kx px-3 text-[13px] font-medium transition-colors duration-150',
          collapsed && 'justify-center px-0',
          isActive
            ? 'text-white'
            : 'text-kx-muted hover:bg-kx-surface-hover/65 hover:text-kx-text'
        )}
      >
        {isActive && (
          <motion.span
            layoutId="kx-sidebar-active-bg"
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 rounded-kx border border-kx-accent/35 bg-gradient-to-r from-kx-accent/15 via-kx-surface-elevated to-kx-surface shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
          />
        )}
        {isActive && (
          <motion.span
            layoutId="kx-sidebar-active-bar"
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-kx-accent shadow-kx-accent-sm"
          />
        )}

        <Icon
          className={cn(
            'relative z-10 h-[17px] w-[17px] shrink-0 transition-colors duration-150',
            isActive
              ? 'text-kx-accent drop-shadow-[0_0_8px_rgb(var(--kx-accent-rgb)/0.55)]'
              : 'text-kx-muted group-hover:text-kx-text'
          )}
        />
        {!collapsed && <span className="relative z-10 truncate">{label}</span>}
        {!collapsed && item.id === 'boost' && boostActive && (
          <span className="relative z-10 ml-auto rounded-full border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-300">
            ON
          </span>
        )}
      </button>
    );

    if (collapsed) {
      return (
        <Tooltip key={item.id} content={label} side="right" className="w-full">
          {button}
        </Tooltip>
      );
    }

    return button;
  };

  return (
    <motion.aside
      animate={{ width: collapsed ? 68 : 228 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="relative z-10 flex h-full shrink-0 flex-col justify-between border-r border-kx-border/90 bg-gradient-to-b from-[#0A0B0F] via-[#08090C] to-[#07080B] px-2.5 py-3"
    >
      <nav className="flex flex-col gap-0.5 overflow-y-auto pr-0.5" aria-label="Primary navigation">
        {!collapsed && (
          <div className="mb-1 px-3 font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-kx-subtle">
            {isIt ? 'Principale' : 'Core'}
          </div>
        )}
        {coreItems.map(renderItem)}

        <div className="my-2 border-t border-kx-border/75" />

        {!collapsed && (
          <div className="mb-1 px-3 font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-kx-subtle">
            {isIt ? 'Ottimizzazione' : 'Optimization'}
          </div>
        )}
        {optimizeItems.map(renderItem)}

        <div className="my-2 border-t border-kx-border/75" />

        {!collapsed && (
          <div className="mb-1 px-3 font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-kx-subtle">
            {isIt ? 'Guide & Sistema' : 'Guides & System'}
          </div>
        )}
        {systemItems.map(renderItem)}
      </nav>

      <div className="space-y-1.5 border-t border-kx-border/80 pt-2.5">
        {!collapsed && (
          <div className="flex items-center justify-between gap-2 rounded-kx border border-kx-border/80 bg-kx-surface/70 px-2.5 py-1.5 text-[11px]">
            <span className="flex items-center gap-1.5 truncate text-kx-muted">
              <span
                className={cn(
                  'h-2 w-2 shrink-0 rounded-full',
                  boostActive
                    ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                    : 'bg-kx-subtle'
                )}
              />
              <span className={boostActive ? 'font-semibold text-emerald-300' : 'text-kx-muted'}>
                {boostActive ? 'Boost ON' : 'Standby'}
              </span>
            </span>
            <button
              type="button"
              title="Toggle Overlay HUD (Ctrl+Shift+O)"
              onClick={() => void window.krovex?.overlay.toggle()}
              className="inline-flex items-center gap-1 rounded border border-kx-border bg-kx-bg px-1.5 py-0.5 font-mono text-[10px] text-kx-text transition-colors hover:border-kx-accent/50 hover:text-white"
            >
              <Eye className="h-3 w-3 text-kx-accent" />
              HUD
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => void toggleSidebar()}
          aria-label={collapsed ? t('nav.expand') : t('nav.collapse')}
          className={cn(
            'flex h-8 w-full items-center gap-2.5 rounded-kx border border-transparent px-3 text-xs text-kx-muted transition-colors hover:border-kx-border hover:bg-kx-surface hover:text-kx-text',
            collapsed && 'justify-center px-0'
          )}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4 shrink-0" />
          ) : (
            <>
              <ChevronLeft className="h-4 w-4 shrink-0" />
              <span className="truncate">{t('nav.collapse')}</span>
            </>
          )}
        </button>
      </div>
    </motion.aside>
  );
}
