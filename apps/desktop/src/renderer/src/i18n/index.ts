import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { en } from './en';
import { it } from './it';
import { es } from './es';
import { fr } from './fr';
import { de } from './de';
import { pt } from './pt';
import { UI_TRANSLATIONS } from './ui';
import { AUTOCONFIG_TRANSLATIONS } from './autoconfig';
import { EXTRA_TRANSLATIONS } from './extra';

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: { ...en, ui: UI_TRANSLATIONS.en, autoconfig: AUTOCONFIG_TRANSLATIONS.en, extra: EXTRA_TRANSLATIONS.en } },
    it: { translation: { ...it, ui: UI_TRANSLATIONS.it, autoconfig: AUTOCONFIG_TRANSLATIONS.it, extra: EXTRA_TRANSLATIONS.it } },
    es: { translation: { ...es, ui: UI_TRANSLATIONS.es, autoconfig: AUTOCONFIG_TRANSLATIONS.es, extra: EXTRA_TRANSLATIONS.es } },
    fr: { translation: { ...fr, ui: UI_TRANSLATIONS.fr, autoconfig: AUTOCONFIG_TRANSLATIONS.fr, extra: EXTRA_TRANSLATIONS.fr } },
    de: { translation: { ...de, ui: UI_TRANSLATIONS.de, autoconfig: AUTOCONFIG_TRANSLATIONS.de, extra: EXTRA_TRANSLATIONS.de } },
    pt: { translation: { ...pt, ui: UI_TRANSLATIONS.pt, autoconfig: AUTOCONFIG_TRANSLATIONS.pt, extra: EXTRA_TRANSLATIONS.pt } },
  },
  lng: 'en',
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;
