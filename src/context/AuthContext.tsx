import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  getAdminInviteId,
  handleFirestoreError,
  logOut,
  OperationType,
  signInWithGoogle,
  testConnection,
  clampStr,
} from '../lib/firebase.ts';
import type { TeacherProfile, UserProfile, UserRole } from '../types/index.ts';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  userProfile: UserProfile | null;
  teacherProfile: TeacherProfile | null;
  role: UserRole;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isDark: boolean;
  authError: string | null;
  adminAccessNotice: string | null;
  toggleTheme: () => void;
  login: (mode?: 'guru' | 'admin') => Promise<void>;
  logout: () => Promise<void>;
  continueAsGuru: () => void;
  clearAdminAccessNotice: () => void;
  refreshProfile: () => Promise<void>;
  updateOwnProfile: (updates: {
    displayName?: string;
    phone?: string;
    photoUrl?: string;
    nip?: string;
    nuptk?: string;
    pangkatGolongan?: string;
    jabatan?: string;
    pendidikan?: string;
    bebanMengajarJam?: number;
    riwayatPelatihan?: string;
  }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [teacherProfile, setTeacherProfile] = useState<TeacherProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [adminAccessNotice, setAdminAccessNotice] = useState<string | null>(null);
  const pendingAdminLoginRef = useRef(false);
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('siguru_theme') === 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      localStorage.setItem('siguru_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('siguru_theme', 'light');
    }
  }, [isDark]);

  const toggleTheme = () => setIsDark((prev) => !prev);

  const syncUserDocuments = async (user: User) => {
    const uid = user.uid;
    const email = user.email || 'pengguna@sekolah.belajar.id';
    const displayName = clampStr(user.displayName || email.split('@')[0], 150) || 'Guru SMAN 1 Cilamaya';
    const photoUrl = clampStr(user.photoURL || '', 1000);
    const isBootstrap = email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

    let invitedRole: UserRole | null = null;
    if (!isBootstrap && email) {
      try {
        const inviteId = getAdminInviteId(email);
        if (inviteId) {
          const invSnap = await getDoc(doc(db, 'admin_invites', inviteId));
          if (invSnap.exists()) {
            const invData = invSnap.data() as { role?: UserRole };
            if (invData.role === 'super_admin' || invData.role === 'admin_sekolah') {
              invitedRole = invData.role;
            }
          }
        }
      } catch {
        // No invite exists or not readable
      }
    }

    const defaultRole: UserRole = isBootstrap ? 'super_admin' : invitedRole || 'guru';

    let existingUser: UserProfile | null = null;
    try {
      const userRef = doc(db, 'users', uid);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        existingUser = { id: userSnap.id, ...(userSnap.data() as Omit<UserProfile, 'id'>) };
        if (invitedRole && existingUser.role === 'guru') {
          await updateDoc(userRef, {
            role: invitedRole,
            updatedAt: serverTimestamp(),
          });
          existingUser = { ...existingUser, role: invitedRole };
        }
      } else {
        const newUserPayload = {
          uid,
          email: clampStr(email, 200),
          displayName,
          role: defaultRole,
          status: 'active' as const,
          photoUrl,
          phone: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(userRef, newUserPayload);
        const createdSnap = await getDoc(userRef);
        existingUser = createdSnap.exists()
          ? { id: createdSnap.id, ...(createdSnap.data() as Omit<UserProfile, 'id'>) }
          : { id: uid, ...newUserPayload, createdAt: null, updatedAt: null };
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
    }

    let existingTeacher: TeacherProfile | null = null;
    try {
      const tpRef = doc(db, 'teacher_profiles', uid);
      const tpSnap = await getDoc(tpRef);
      if (tpSnap.exists()) {
        existingTeacher = { id: tpSnap.id, ...(tpSnap.data() as Omit<TeacherProfile, 'id'>) };
        if (invitedRole && existingTeacher.role === 'guru') {
          await updateDoc(tpRef, {
            role: invitedRole,
            updatedAt: serverTimestamp(),
          });
          existingTeacher = { ...existingTeacher, role: invitedRole };
        }
      } else {
        const resolvedRole = existingUser?.role || defaultRole;
        const newTeacherPayload = {
          uid,
          fullName: displayName,
          nip: '',
          nuptk: '',
          pangkatGolongan: '',
          jabatan: isBootstrap || resolvedRole !== 'guru' ? 'Administrator Sekolah & Guru' : 'Guru Mata Pelajaran',
          pendidikan: 'S1 Pendidikan',
          bebanMengajarJam: 24,
          riwayatPelatihan: 'Implementasi Kurikulum Merdeka',
          photoUrl,
          role: resolvedRole,
          status: 'active' as const,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(tpRef, newTeacherPayload);
        const createdTpSnap = await getDoc(tpRef);
        existingTeacher = createdTpSnap.exists()
          ? { id: createdTpSnap.id, ...(createdTpSnap.data() as Omit<TeacherProfile, 'id'>) }
          : { id: uid, ...newTeacherPayload, createdAt: null, updatedAt: null };
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `teacher_profiles/${uid}`);
    }

    setUserProfile(existingUser);
    setTeacherProfile(existingTeacher);

    const effectiveIsAdmin =
      isBootstrap ||
      existingUser?.role === 'super_admin' ||
      existingUser?.role === 'admin_sekolah';

    if (pendingAdminLoginRef.current) {
      pendingAdminLoginRef.current = false;
      if (!effectiveIsAdmin) {
        setAdminAccessNotice(
          `Akun ${email} saat ini terdaftar dengan peran Guru. Untuk masuk melalui Portal Admin Sekolah, minta Super Admin menetapkan peran Admin pada akun ini di menu Admin Guru & Akun, atau lanjut masuk ke Portal Guru.`
        );
      } else {
        setAdminAccessNotice(null);
      }
    }
  };

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          setAuthError(null);
          await syncUserDocuments(user);
        } catch (err) {
          console.error('Failed syncing user profile:', err);
          setAuthError('Gagal memuat profil pengguna dari database pusat.');
        }
      } else {
        setUserProfile(null);
        setTeacherProfile(null);
        setAdminAccessNotice(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const login = async (mode: 'guru' | 'admin' = 'guru') => {
    setAuthError(null);
    setAdminAccessNotice(null);
    pendingAdminLoginRef.current = mode === 'admin';
    try {
      await signInWithGoogle();
    } catch (err) {
      pendingAdminLoginRef.current = false;
      const msg = err instanceof Error ? err.message : 'Login gagal.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Login Google tidak dapat diselesaikan. Pastikan popup tidak diblokir.');
      }
    }
  };

  const logout = async () => {
    pendingAdminLoginRef.current = false;
    setAdminAccessNotice(null);
    await logOut();
    setUserProfile(null);
    setTeacherProfile(null);
  };

  const continueAsGuru = () => {
    setAdminAccessNotice(null);
  };

  const clearAdminAccessNotice = () => {
    setAdminAccessNotice(null);
  };

  const refreshProfile = async () => {
    if (firebaseUser) {
      await syncUserDocuments(firebaseUser);
    }
  };

  const updateOwnProfile: AuthContextValue['updateOwnProfile'] = async (updates) => {
    if (!firebaseUser || !userProfile) return;
    const uid = firebaseUser.uid;
    try {
      const userUpdates: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (updates.displayName !== undefined) userUpdates.displayName = clampStr(updates.displayName, 150) || userProfile.displayName;
      if (updates.phone !== undefined) userUpdates.phone = clampStr(updates.phone, 40);
      if (updates.photoUrl !== undefined) userUpdates.photoUrl = clampStr(updates.photoUrl, 1000);
      await updateDoc(doc(db, 'users', uid), userUpdates);

      const tpUpdates: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (updates.displayName !== undefined) tpUpdates.fullName = clampStr(updates.displayName, 150) || userProfile.displayName;
      if (updates.photoUrl !== undefined) tpUpdates.photoUrl = clampStr(updates.photoUrl, 1000);
      if (updates.nip !== undefined) tpUpdates.nip = clampStr(updates.nip, 40);
      if (updates.nuptk !== undefined) tpUpdates.nuptk = clampStr(updates.nuptk, 40);
      if (updates.pangkatGolongan !== undefined) tpUpdates.pangkatGolongan = clampStr(updates.pangkatGolongan, 80);
      if (updates.jabatan !== undefined) tpUpdates.jabatan = clampStr(updates.jabatan, 120);
      if (updates.pendidikan !== undefined) tpUpdates.pendidikan = clampStr(updates.pendidikan, 200);
      if (updates.bebanMengajarJam !== undefined) tpUpdates.bebanMengajarJam = Math.max(0, Math.min(100, Number(updates.bebanMengajarJam) || 0));
      if (updates.riwayatPelatihan !== undefined) tpUpdates.riwayatPelatihan = clampStr(updates.riwayatPelatihan, 2000);
      await updateDoc(doc(db, 'teacher_profiles', uid), tpUpdates);

      await refreshProfile();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
    }
  };

  const role: UserRole = userProfile?.role || 'guru';
  const isSuperAdmin = role === 'super_admin' || (firebaseUser?.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase());
  const isAdmin = isSuperAdmin || role === 'admin_sekolah';

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        userProfile,
        teacherProfile,
        role,
        isAdmin,
        isSuperAdmin,
        isDark,
        authError,
        adminAccessNotice,
        toggleTheme,
        login,
        logout,
        continueAsGuru,
        clearAdminAccessNotice,
        refreshProfile,
        updateOwnProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
