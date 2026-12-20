export type NavPageId =
  | 'dashboard'
  | 'autoconfig'
  | 'boost'
  | 'tweaks'
  | 'tuning'
  | 'bios'
  | 'guide'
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
  'guide',
  'network',
  'route',
  'cleaner',
  'games',
  'logs',
  'settings',
  'license',
] as const;
