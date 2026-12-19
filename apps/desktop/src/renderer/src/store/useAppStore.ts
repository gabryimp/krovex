import { create } from 'zustand';
import {
  DEFAULT_APP_SETTINGS,
  type AppInfo,
  type AppSettings,
  type LicenseActivationResult,
  type LicenseInfo,
  type NavPageId,
  type PartialAppSettings,
} from '@krovex/shared';
import i18n from '@/i18n';

interface AppState {
  initialized: boolean;
  activePage: NavPageId;
  appInfo: AppInfo;
  settings: AppSettings;
  license: LicenseInfo;
  onboardingOpen: boolean;
  boostActive: boolean;

  bootstrap: () => Promise<void>;
  setActivePage: (page: NavPageId) => void;
  setBoostActive: (active: boolean) => void;
  updateSettings: (patch: PartialAppSettings) => Promise<void>;
  toggleSidebar: () => Promise<void>;
  setOnboardingOpen: (open: boolean) => void;
  completeOnboarding: () => Promise<void>;
  activateLicense: (key: string) => Promise<LicenseActivationResult>;
  validateLicense: () => Promise<LicenseInfo>;
  deactivateLicense: () => Promise<void>;
}

const fallbackInfo: AppInfo = {
  name: 'Krovex',
  version: '0.1.0',
  platform: 'win32',
  arch: 'x64',
  isPackaged: false,
};

const fallbackLicense: LicenseInfo = {
  status: 'INACTIVE',
  plan: null,
  maskedKey: null,
  expiresAt: null,
  deviceLabel: 'LOCAL-PC',
  activatedAt: null,
};

export const useAppStore = create<AppState>((set, get) => ({
  initialized: false,
  activePage: 'dashboard',
  appInfo: fallbackInfo,
  settings: { ...DEFAULT_APP_SETTINGS },
  license: fallbackLicense,
  onboardingOpen: false,
  boostActive: false,

  bootstrap: async () => {
    if (!window.krovex) {
      set({ initialized: true, onboardingOpen: !get().settings.onboardingCompleted });
      return;
    }

    const [appInfo, settings, license] = await Promise.all([
      window.krovex.app.getInfo(),
      window.krovex.settings.get(),
      window.krovex.license.get(),
    ]);

    await i18n.changeLanguage(settings.language);

    set({
      initialized: true,
      appInfo,
      settings,
      license,
      onboardingOpen: !settings.onboardingCompleted,
    });
  },

  setActivePage: (activePage) => set({ activePage }),

  setBoostActive: (boostActive) => set({ boostActive }),

  updateSettings: async (patch) => {
    const nextLocal = { ...get().settings, ...patch };
    set({ settings: nextLocal });

    if (patch.language) {
      await i18n.changeLanguage(patch.language);
    }

    if (window.krovex) {
      const persisted = await window.krovex.settings.update(patch);
      set({ settings: persisted });
    }
  },

  toggleSidebar: async () => {
    const collapsed = !get().settings.sidebarCollapsed;
    await get().updateSettings({ sidebarCollapsed: collapsed });
  },

  setOnboardingOpen: (onboardingOpen) => set({ onboardingOpen }),

  completeOnboarding: async () => {
    set({ onboardingOpen: false });
    await get().updateSettings({ onboardingCompleted: true });
  },

  activateLicense: async (key) => {
    if (!window.krovex) {
      return { ok: false, error: 'IPC bridge unavailable outside Electron.' };
    }
    const result = await window.krovex.license.activate(key);
    if (result.ok && result.license) {
      set({ license: result.license });
    }
    return result;
  },

  validateLicense: async () => {
    if (!window.krovex) return get().license;
    const license = await window.krovex.license.validate();
    set({ license });
    return license;
  },

  deactivateLicense: async () => {
    if (!window.krovex) return;
    const license = await window.krovex.license.deactivate();
    set({ license });
  },
}));
