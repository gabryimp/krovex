export type KrovexThemeId = 'crimson' | 'stealth' | 'emerald' | 'gold';

export interface KrovexThemeOption {
  id: KrovexThemeId;
  name: string;
  swatch: string;
  accentRgb: string;
  accentHoverRgb: string;
}

export const KROVEX_THEMES: KrovexThemeOption[] = [
  {
    id: 'crimson',
    name: 'Krovex Crimson',
    swatch: '#FF4B2B',
    accentRgb: '255 75 43',
    accentHoverRgb: '255 97 69',
  },
  {
    id: 'stealth',
    name: 'Obsidian Stealth',
    swatch: '#D1D5DB',
    accentRgb: '209 213 219',
    accentHoverRgb: '243 244 246',
  },
  {
    id: 'emerald',
    name: 'Emerald Pro',
    swatch: '#3DDC84',
    accentRgb: '61 220 132',
    accentHoverRgb: '82 232 150',
  },
  {
    id: 'gold',
    name: 'Amber Gold',
    swatch: '#F59E0B',
    accentRgb: '245 158 11',
    accentHoverRgb: '251 191 36',
  },
];

const THEME_STORAGE_KEY = 'krovex_ui_theme_v1';

export function getSavedTheme(): KrovexThemeId {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY) as KrovexThemeId | null;
    if (raw && KROVEX_THEMES.some((t) => t.id === raw)) return raw;
  } catch {
    // ignore
  }
  return 'crimson';
}

export function applyTheme(id: KrovexThemeId): void {
  const theme = KROVEX_THEMES.find((t) => t.id === id) ?? KROVEX_THEMES[0]!;
  const root = document.documentElement;
  root.style.setProperty('--kx-accent-rgb', theme.accentRgb);
  root.style.setProperty('--kx-accent-hover-rgb', theme.accentHoverRgb);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme.id);
  } catch {
    // ignore
  }
}
