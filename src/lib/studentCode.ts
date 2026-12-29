/**
 * studentCode.ts — validació estricta del codi/àlies d'alumne.
 *
 * Pseudonimització: només codis curts alfanumèrics (A01, HBD01, G205…), amb
 * almenys un dígit, sense punts, espais ni accents. Es rebutgen explícitament
 * els patrons de DNI/NIE (12345678Z, 12345678-Z, X1234567L) i els noms amb
 * punts o espais (Maria.Garcia, Joan Marti).
 */

/** DNI (8 xifres + lletra) o NIE (X/Y/Z + 7 xifres + lletra), amb `-` o `_` opcionals. */
const DNI_OR_NIE = /^(\d{8}[-_]?[A-Za-z]|[XYZxyz][-_]?\d{7}[-_]?[A-Za-z])$/;
/** Seqüències pures de 8–9 dígits (DNI sense lletra o telèfon) també es rebutgen. */
const DIGITS_ONLY = /^\d{8,9}$/;
const ALLOWED_CODE = /^[A-Za-z0-9_-]{2,12}$/;
const HAS_DIGIT = /\d/;
/** Punt, espais, accents o signes típics d'un nom i cognoms. */
const NAME_LIKE = /[.\s@·àáâäèéêëìíîïòóôöùúûüçñ]/i;

export type StudentCodeError = 'required' | 'too_short' | 'spaces' | 'dni' | 'name' | 'chars' | 'format';

export const STUDENT_CODE_ERROR_TEXT: Record<StudentCodeError, string> = {
  required: 'Escriu el codi o àlies que et va donar el docent.',
  too_short: 'El codi ha de tenir com a mínim 2 caràcters.',
  spaces: 'El codi no pot tenir espais (fes servir A01, A02…).',
  dni: 'No hi escriguis el DNI ni el NIE: fes servir el codi o àlies d’aula.',
  name: 'No escriguis noms ni cognoms ni punts: fes servir el codi d’aula (p. ex. A01, HBD01).',
  chars: 'Només s’admeten lletres, xifres, guionet i guió baix (2–12 caràcters, sense punts).',
  format: 'El codi ha de combinar lletres i xifres (p. ex. A01, HBD01, G205).',
};

/** Valida el codi/àlies d'alumne. Retorna el codi d'error o null si és vàlid. */
export function validateStudentCode(raw: string): StudentCodeError | null {
  const code = raw.trim();
  if (code.length === 0) return 'required';
  if (/\s/.test(code)) return 'spaces';
  if (DNI_OR_NIE.test(code) || DIGITS_ONLY.test(code)) return 'dni';
  if (NAME_LIKE.test(code)) return 'name';
  if (code.length < 2) return 'too_short';
  if (!ALLOWED_CODE.test(code)) return 'chars';
  if (!HAS_DIGIT.test(code)) return 'format';
  return null;
}

/** Cert si el codi és un codi/àlies d'alumne pseudonimitzat vàlid. */
export function isValidStudentCode(raw: string): boolean {
  return validateStudentCode(raw) === null;
}
