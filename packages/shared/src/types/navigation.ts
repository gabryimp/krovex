export type NavPageId =
  | 'dashboard'
  | 'autoconfig'
  | 'boost'
  | 'tweaks'
  | 'tuning'
  | 'bios'
  | 'network'
  | 'route'
  | 'cleaner'
  | 'games'
  | 'logs'
  | 'settings'
  | 'license';

export const NAV_PAGE_IDS: readonly NavPageId[] = [
  'dashboard',
  'autoconfig',
  'boost',
  'tweaks',
  'tuning',
  'bios',
  'network',
  'route',
  'cleaner',
  'games',
  'logs',
  'settings',
  'license',
] as const;
