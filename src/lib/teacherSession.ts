/**
 * teacherSession.ts — sessió docent de curta durada (sessionStorage).
 *
 * ⚠️ El PIN és un BLOQUEIG PEDAGÒGIC / D'UX al navegador: no és seguretat
 * criptogràfica (qualsevol alumne amb accés al codi o a les DevTools el pot
 * veure o saltar). Serveix perquè el panell docent no s'obri per accident i
 * per separar clarament el rol docent del rol alumne.
 *
 * La sessió docent viu a `sessionStorage`: es tanca sola en tancar la pestanya
 * i NO es barreja amb el perfil d'alumne persistit a `localStorage`.
 */

import { STORAGE_PREFIX, simulatorConfig } from '../config/simulatorConfig';

export const TEACHER_SESSION_KEY = `${STORAGE_PREFIX}_teacher_session`;

/** PIN configurat a `.env` (`VITE_TEACHER_PIN`); si no n'hi ha, el de la config. */
export function getTeacherPin(): string {
  const fromEnv = (import.meta.env as Record<string, string | undefined>).VITE_TEACHER_PIN;
  return fromEnv && fromEnv.trim().length > 0
    ? fromEnv.trim()
    : simulatorConfig.defaultTeacherPinFallback;
}

/** Cert si el PIN actiu és el valor d'exemple (VITE_TEACHER_PIN no definit). */
export function teacherPinUsesFallback(): boolean {
  const fromEnv = (import.meta.env as Record<string, string | undefined>).VITE_TEACHER_PIN;
  return !fromEnv || fromEnv.trim().length === 0;
}

export function isTeacherSessionActive(): boolean {
  try {
    return globalThis.sessionStorage?.getItem(TEACHER_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function startTeacherSession(): void {
  try {
    globalThis.sessionStorage?.setItem(TEACHER_SESSION_KEY, '1');
  } catch {
    /* sense sessionStorage (mode privat) la sessió només dura la vista actual */
  }
}

export function endTeacherSession(): void {
  try {
    globalThis.sessionStorage?.removeItem(TEACHER_SESSION_KEY);
  } catch {
    /* res a fer */
  }
}
