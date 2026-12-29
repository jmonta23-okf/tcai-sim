import { describe, expect, it } from 'vitest';
import { isValidStudentCode, validateStudentCode } from '../studentCode';

describe('validateStudentCode · pseudonimització estricta', () => {
  it('accepta codis curts alfanumèrics amb dígit', () => {
    for (const code of ['A01', 'HBD01', 'G205', 'a1', 'G-205', 'A_01']) {
      expect(validateStudentCode(code), code).toBeNull();
      expect(isValidStudentCode(code), code).toBe(true);
    }
  });

  it('rebutja DNI i NIE amb o sense guionet', () => {
    for (const code of ['12345678Z', '12345678-Z', '12345678_Z', 'X1234567L', 'x1234567-l', 'X1234567_L', '12345678', '612345678', '123456789']) {
      expect(validateStudentCode(code), code).toBe('dni');
    }
  });

  it('rebutja noms amb punts o espais', () => {
    expect(validateStudentCode('Maria.Garcia')).toBe('name');
    expect(validateStudentCode('Joan Marti')).toBe('spaces');
    expect(validateStudentCode('José')).toBe('name');
  });

  it('rebutja codis sense dígit, massa curts, massa llargs o amb caràcters prohibits', () => {
    expect(validateStudentCode('Alumne')).toBe('format');
    expect(validateStudentCode('A')).toBe('too_short');
    expect(validateStudentCode('ABCDEFGHIJK12')).toBe('chars');
    expect(validateStudentCode('A01/02')).toBe('chars');
    expect(validateStudentCode('   ')).toBe('required');
  });
});
