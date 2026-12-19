/// <reference types="vite/client" />
import type { KrovexBridge } from '@krovex/shared';

declare global {
  interface Window {
    krovex: KrovexBridge;
  }
}
