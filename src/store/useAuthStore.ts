/**
 * useAuthStore.ts — sessió d'alumne (persistida a localStorage) i sessió
 * docent (SEPARADA a sessionStorage: es tanca en tancar la pestanya).
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { STORAGE_PREFIX, type SimulatorRole } from '../config/simulatorConfig';
import {
  endTeacherSession,
  isTeacherSessionActive,
  startTeacherSession,
} from '../lib/teacherSession';

export type UserRole = SimulatorRole;

export interface AuthState {
  role: UserRole;
  /** Codi/àlies d'alumne (mai nom real ni DNI). */
  studentId: string;
  /** Nom visible o àlies; només s'exporta si es desactiva la pseudonimització. */
  studentAlias: string;
  hasSelectedProfile: boolean;
  /** Només estat de UI: no es persisteix. */
  isProfileModalOpen: boolean;
  selectProfile: (profile: { role: UserRole; studentId: string; studentAlias: string }) => void;
  /** Recupera la sessió docent si encara és viva a `sessionStorage`. */
  restoreTeacherSession: () => void;
  logout: () => void;
  openProfileModal: () => void;
  closeProfileModal: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      role: 'student',
      studentId: '',
      studentAlias: '',
      hasSelectedProfile: false,
      isProfileModalOpen: false,

      selectProfile: ({ role, studentId, studentAlias }) => {
        if (role === 'teacher') {
          startTeacherSession();
          set({
            role: 'teacher',
            studentId: 'docent',
            studentAlias: 'Docent',
            hasSelectedProfile: true,
            isProfileModalOpen: false,
          });
          return;
        }
        endTeacherSession();
        set({
          role,
          studentId,
          studentAlias: studentAlias || studentId,
          hasSelectedProfile: true,
          isProfileModalOpen: false,
        });
      },

      restoreTeacherSession: () => {
        if (isTeacherSessionActive()) {
          set({
            role: 'teacher',
            studentId: 'docent',
            studentAlias: 'Docent',
            hasSelectedProfile: true,
          });
        }
      },

      logout: () => {
        endTeacherSession();
        set({
          role: 'student',
          studentId: '',
          studentAlias: '',
          hasSelectedProfile: false,
          isProfileModalOpen: true,
        });
      },

      openProfileModal: () => set({ isProfileModalOpen: true }),
      closeProfileModal: () => set({ isProfileModalOpen: false }),
    }),
    {
      name: `${STORAGE_PREFIX}-auth`,
      // La sessió docent NO es persisteix a localStorage: viu només a sessionStorage.
      partialize: (s) => ({
        ...s,
        ...(s.role === 'teacher'
          ? { role: 'student' as UserRole, studentId: '', studentAlias: '', hasSelectedProfile: false }
          : {}),
        isProfileModalOpen: false,
      }),
    }
  )
);
