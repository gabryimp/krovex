import { motion } from 'framer-motion';
import {
  Activity,
  BookOpenCheck,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Gamepad2,
  KeyRound,
  Microchip,
  Network,
  ScrollText,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Waypoints,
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
  section: 'main' | 'system';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', icon: Activity, section: 'main' },
  { id: 'autoconfig', icon: Sparkles, section: 'main' },
  { id: 'boost', icon: Zap, section: 'main' },
  { id: 'tweaks', icon: SlidersHorizontal, section: 'main' },
  { id: 'tuning', icon: Cpu, section: 'main' },
  { id: 'bios', icon: Microchip, section: 'main' },
  { id: 'guide', icon: BookOpenCheck, section: 'main' },
  { id: 'network', icon: Network, section: 'main' },
  { id: 'route', icon: Waypoints, section: 'main' },
  { id: 'cleaner', icon: Trash2, section: 'main' },
  { id: 'games', icon: Gamepad2, section: 'main' },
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

  const mainItems = NAV_ITEMS.filter((i) => i.section === 'main');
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
            isActive ? 'text-kx-accent drop-shadow-[0_0_8px_rgb(var(--kx-accent-rgb)/0.55)]' : 'text-kx-muted group-hover:text-kx-text'
          )}
        />
        {!collapsed && <span className="relative z-10 truncate">{label}</span>}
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
      animate={{ width: collapsed ? 68 : 224 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="relative z-10 flex h-full shrink-0 flex-col justify-between border-r border-kx-border/90 bg-gradient-to-b from-[#0A0B0F] via-[#08090C] to-[#07080B] px-2.5 py-3"
    >
      <nav className="flex flex-col gap-0.5 overflow-y-auto pr-0.5" aria-label="Primary navigation">
        {!collapsed && (
          <div className="mb-1 px-3 font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-kx-subtle">
            Engine
          </div>
        )}
        {mainItems.map(renderItem)}

        <div className="my-2.5 border-t border-kx-border/80" />

        {!collapsed && (
          <div className="mb-1 px-3 font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-kx-subtle">
            System
          </div>
        )}
        {systemItems.map(renderItem)}
      </nav>

      <div className="border-t border-kx-border/80 pt-2.5">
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
