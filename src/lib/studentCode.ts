/**
 * studentCode.ts — validació del codi/àlies d'alumne.
 * Rebutja espais, DNI/NIE i caràcters no permesos per mantenir la
 * pseudonimització de les dades d'aula.
 */

const DNI_OR_NIE = /^(\d{8}[A-Za-z]|[XYZxyz]\d{7}[A-Za-z])$/;
const ALLOWED_CODE = /^[A-Za-z0-9._-]+$/;

export type StudentCodeError = 'required' | 'too_short' | 'spaces' | 'dni' | 'chars';

export const STUDENT_CODE_ERROR_TEXT: Record<StudentCodeError, string> = {
  required: 'Escriu el codi o àlies que et va donar el docent.',
  too_short: 'El codi ha de tenir com a mínim 2 caràcters.',
  spaces: 'El codi no pot tenir espais (fes servir A01, A02…).',
  dni: 'No hi escriguis el DNI ni el NIE: fes servir el codi o àlies d’aula.',
  chars: 'Només s’admeten lletres, xifres, punt, guionet i guió baix (màx. 20).',
};

/** Valida el codi/àlies d'alumne. Retorna el codi d'error o null si és vàlid. */
export function validateStudentCode(raw: string): StudentCodeError | null {
  const code = raw.trim();
  if (code.length === 0) return 'required';
  if (/\s/.test(code)) return 'spaces';
  if (DNI_OR_NIE.test(code)) return 'dni';
  if (!ALLOWED_CODE.test(code)) return 'chars';
  if (code.length < 2) return 'too_short';
  if (code.length > 20) return 'chars';
  return null;
}
