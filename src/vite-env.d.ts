/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** PIN del panell docent (bloqueig d'UX, no seguretat). */
  readonly VITE_TEACHER_PIN?: string;
  /** Reservada per a desenvolupament; no afecta el comportament per defecte. */
  readonly VITE_DEV_MODE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
