import React, { useEffect, useMemo, useState } from 'react';
import {
  UserCog,
  Users,
  ShieldCheck,
  Smartphone,
  Laptop,
  Save,
  KeyRound,
  CalendarClock,
  BookOpen,
  ExternalLink,
  Plus,
  Trash2,
  Pencil,
  Search,
  X,
  AlertTriangle,
} from 'lucide-react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext.tsx';
import { useData } from '../../context/DataContext.tsx';
import { clampStr, db, handleFirestoreError, OperationType } from '../../lib/firebase.ts';
import type {
  AdminInvite,
  TeacherProfile,
  UserProfile,
  UserRole,
  UserStatus,
} from '../../types/index.ts';
import { PWAInstallButton } from '../PWAInstallButton.tsx';

interface TeacherFormState {
  teacherId?: string;
  userUid?: string;
  email?: string;
  fullName: string;
  phone: string;
  photoUrl: string;
  nip: string;
  nuptk: string;
  pangkatGolongan: string;
  jabatan: string;
  pendidikan: string;
  bebanMengajarJam: number;
  riwayatPelatihan: string;
  role: UserRole;
  status: UserStatus;
}

interface DeleteTarget {
  teacherId?: string;
  userUid?: string;
  displayName: string;
  subtitle?: string;
}

const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Super Admin',
  admin_sekolah: 'Admin Sekolah',
  guru: 'Guru',
};

export const TeacherAdminModule: React.FC = () => {
  const {
    firebaseUser,
    userProfile,
    teacherProfile,
    role,
    isAdmin,
    isSuperAdmin,
    refreshProfile,
    updateOwnProfile,
  } = useAuth();
  const {
    schoolProfile,
    adminInvites,
    teachers,
    usersList,
    subjects,
    schedules,
    addAdminInvite,
    removeAdminInvite,
    saveTeacherRecord,
    deleteTeacherAndAccount,
    pushToast,
  } = useData();

  const [subTab, setSubTab] = useState<'profile' | 'directory' | 'accounts' | 'pwa'>('profile');
  const [savingProfile, setSavingProfile] = useState(false);

  // Admin invite state
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'admin_sekolah' | 'super_admin'>('admin_sekolah');
  const [inviteNote, setInviteNote] = useState('');
  const [editingInvite, setEditingInvite] = useState<AdminInvite | null>(null);
  const [inviting, setInviting] = useState(false);
  const [confirmDeleteInvite, setConfirmDeleteInvite] = useState<AdminInvite | null>(null);
  const [deletingInvite, setDeletingInvite] = useState(false);

  // Directory search & filter
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Teacher / Account Edit & Add Modal
  const [showTeacherModal, setShowTeacherModal] = useState(false);
  const [savingTeacher, setSavingTeacher] = useState(false);
  const [teacherForm, setTeacherForm] = useState<TeacherFormState>({
    fullName: '',
    phone: '',
    photoUrl: '',
    nip: '',
    nuptk: '',
    pangkatGolongan: '',
    jabatan: 'Guru Mata Pelajaran',
    pendidikan: 'S1 Pendidikan',
    bebanMengajarJam: 24,
    riwayatPelatihan: '',
    role: 'guru',
    status: 'active',
  });

  // Delete Teacher / Account Modal
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deletingTarget, setDeletingTarget] = useState(false);

  const [profileForm, setProfileForm] = useState({
    displayName: '',
    phone: '',
    photoUrl: '',
    nip: '',
    nuptk: '',
    pangkatGolongan: '',
    jabatan: '',
    pendidikan: '',
    bebanMengajarJam: 24,
    riwayatPelatihan: '',
  });

  useEffect(() => {
    setProfileForm({
      displayName: userProfile?.displayName || '',
      phone: userProfile?.phone || '',
      photoUrl: userProfile?.photoUrl || '',
      nip: teacherProfile?.nip || '',
      nuptk: teacherProfile?.nuptk || '',
      pangkatGolongan: teacherProfile?.pangkatGolongan || '',
      jabatan: teacherProfile?.jabatan || '',
      pendidikan: teacherProfile?.pendidikan || '',
      bebanMengajarJam: teacherProfile?.bebanMengajarJam ?? 24,
      riwayatPelatihan: teacherProfile?.riwayatPelatihan || '',
    });
  }, [userProfile, teacherProfile]);

  const mySubjects = subjects.filter((s) => s.teacherUid === firebaseUser?.uid);
  const mySchedules = schedules.filter((s) => s.teacherUid === firebaseUser?.uid);

  const filteredTeachers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return teachers
      .filter((t) => {
        if (statusFilter !== 'all' && t.status !== statusFilter) return false;
        if (!q) return true;
        const linkedUser = usersList.find((u) => u.uid === t.uid || u.id === t.uid);
        return (
          t.fullName.toLowerCase().includes(q) ||
          (t.nip || '').toLowerCase().includes(q) ||
          (t.nuptk || '').toLowerCase().includes(q) ||
          (t.jabatan || '').toLowerCase().includes(q) ||
          (linkedUser?.email || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'id'));
  }, [teachers, usersList, searchQuery, statusFilter]);

  const handleSaveOwnProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateOwnProfile(profileForm);
      pushToast('Biodata guru dan profil akun berhasil diperbarui.');
    } catch {
      pushToast('Gagal memperbarui profil guru.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAdminUpdateUser = async (
    target: UserProfile,
    nextRole: UserRole,
    nextStatus: UserStatus
  ) => {
    if (!isAdmin) return;
    if (target.uid === firebaseUser?.uid && nextStatus === 'inactive') {
      pushToast('Anda tidak dapat menonaktifkan akun Anda sendiri.', 'error');
      return;
    }
    if (!isSuperAdmin && nextRole === 'super_admin') {
      pushToast('Hanya Super Admin yang dapat menetapkan peran Super Admin.', 'error');
      return;
    }
    try {
      await updateDoc(doc(db, 'users', target.uid), {
        role: nextRole,
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      const linkedTeacher = teachers.find((t) => t.uid === target.uid || t.id === target.uid);
      if (linkedTeacher) {
        await updateDoc(doc(db, 'teacher_profiles', linkedTeacher.id), {
          role: nextRole,
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      }
      pushToast(`Hak akses ${target.displayName} diperbarui.`);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `users/${target.uid}`);
      } catch {
        pushToast('Gagal memperbarui hak akses akun.', 'error');
      }
    }
  };

  const openAddTeacherModal = () => {
    if (!isAdmin) {
      pushToast('Hanya Admin Sekolah yang dapat menambahkan data guru baru.', 'error');
      return;
    }
    setTeacherForm({
      fullName: '',
      phone: '',
      photoUrl: '',
      nip: '',
      nuptk: '',
      pangkatGolongan: '',
      jabatan: 'Guru Mata Pelajaran',
      pendidikan: 'S1 Pendidikan',
      bebanMengajarJam: 24,
      riwayatPelatihan: '',
      role: 'guru',
      status: 'active',
    });
    setShowTeacherModal(true);
  };

  const openEditFromTeacher = (t: TeacherProfile) => {
    const canEditRow = isAdmin || t.uid === firebaseUser?.uid;
    if (!canEditRow) {
      pushToast('Hanya Admin Sekolah yang dapat mengedit data guru lain.', 'error');
      return;
    }
    if (!isSuperAdmin && t.role === 'super_admin' && t.uid !== firebaseUser?.uid) {
      pushToast('Hanya Super Admin yang dapat mengedit profil Super Admin.', 'error');
      return;
    }
    const linkedUser = usersList.find((u) => u.uid === t.uid || u.id === t.uid);
    setTeacherForm({
      teacherId: t.id,
      userUid: linkedUser?.uid || t.uid,
      email: linkedUser?.email,
      fullName: t.fullName || linkedUser?.displayName || '',
      phone: linkedUser?.phone || '',
      photoUrl: t.photoUrl || linkedUser?.photoUrl || '',
      nip: t.nip || '',
      nuptk: t.nuptk || '',
      pangkatGolongan: t.pangkatGolongan || '',
      jabatan: t.jabatan || 'Guru Mata Pelajaran',
      pendidikan: t.pendidikan || '',
      bebanMengajarJam: t.bebanMengajarJam ?? 24,
      riwayatPelatihan: t.riwayatPelatihan || '',
      role: linkedUser?.role || t.role || 'guru',
      status: linkedUser?.status || t.status || 'active',
    });
    setShowTeacherModal(true);
  };

  const openEditFromUser = (u: UserProfile) => {
    if (!isAdmin) {
      pushToast('Hanya Admin Sekolah yang dapat mengedit akun pengguna.', 'error');
      return;
    }
    if (!isSuperAdmin && u.role === 'super_admin' && u.uid !== firebaseUser?.uid) {
      pushToast('Hanya Super Admin yang dapat mengedit akun Super Admin.', 'error');
      return;
    }
    const linkedTeacher = teachers.find((t) => t.uid === u.uid || t.id === u.uid);
    setTeacherForm({
      teacherId: linkedTeacher?.id,
      userUid: u.uid,
      email: u.email,
      fullName: linkedTeacher?.fullName || u.displayName || '',
      phone: u.phone || '',
      photoUrl: u.photoUrl || linkedTeacher?.photoUrl || '',
      nip: linkedTeacher?.nip || '',
      nuptk: linkedTeacher?.nuptk || '',
      pangkatGolongan: linkedTeacher?.pangkatGolongan || '',
      jabatan: linkedTeacher?.jabatan || 'Guru Mata Pelajaran',
      pendidikan: linkedTeacher?.pendidikan || '',
      bebanMengajarJam: linkedTeacher?.bebanMengajarJam ?? 24,
      riwayatPelatihan: linkedTeacher?.riwayatPelatihan || '',
      role: u.role,
      status: u.status,
    });
    setShowTeacherModal(true);
  };

  const handleSaveTeacherModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacherForm.fullName.trim()) {
      pushToast('Nama lengkap guru wajib diisi.', 'error');
      return;
    }
    if (teacherForm.userUid === firebaseUser?.uid && teacherForm.status === 'inactive') {
      pushToast('Anda tidak dapat menonaktifkan akun Anda sendiri.', 'error');
      return;
    }
    if (!isSuperAdmin && teacherForm.role === 'super_admin') {
      pushToast('Hanya Super Admin yang dapat menetapkan peran Super Admin.', 'error');
      return;
    }
    setSavingTeacher(true);
    try {
      await saveTeacherRecord({
        teacherId: teacherForm.teacherId,
        userUid: teacherForm.userUid,
        fullName: teacherForm.fullName,
        phone: teacherForm.phone,
        photoUrl: teacherForm.photoUrl,
        nip: teacherForm.nip,
        nuptk: teacherForm.nuptk,
        pangkatGolongan: teacherForm.pangkatGolongan,
        jabatan: teacherForm.jabatan,
        pendidikan: teacherForm.pendidikan,
        bebanMengajarJam: teacherForm.bebanMengajarJam,
        riwayatPelatihan: teacherForm.riwayatPelatihan,
        role: teacherForm.role,
        status: teacherForm.status,
      });
      if (teacherForm.userUid === firebaseUser?.uid || teacherForm.teacherId === firebaseUser?.uid) {
        await refreshProfile();
      }
      setShowTeacherModal(false);
      pushToast(
        teacherForm.teacherId || teacherForm.userUid
          ? 'Data guru dan akun berhasil diperbarui.'
          : 'Data guru baru berhasil ditambahkan ke direktori.'
      );
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Gagal menyimpan data guru.', 'error');
    } finally {
      setSavingTeacher(false);
    }
  };

  const requestDeleteTeacher = (t: TeacherProfile) => {
    if (!isAdmin) {
      pushToast('Hanya Admin Sekolah yang dapat menghapus data guru.', 'error');
      return;
    }
    if (t.uid === firebaseUser?.uid) {
      pushToast('Anda tidak dapat menghapus akun Anda sendiri yang sedang aktif.', 'error');
      return;
    }
    if (!isSuperAdmin && t.role === 'super_admin') {
      pushToast('Hanya Super Admin yang dapat menghapus akun Super Admin.', 'error');
      return;
    }
    const linkedUser = usersList.find((u) => u.uid === t.uid || u.id === t.uid);
    setConfirmDeleteTarget({
      teacherId: t.id,
      userUid: linkedUser?.uid,
      displayName: t.fullName,
      subtitle: linkedUser?.email || (t.nip ? `NIP ${t.nip}` : 'Data Direktori Guru'),
    });
  };

  const requestDeleteUser = (u: UserProfile) => {
    if (!isAdmin) {
      pushToast('Hanya Admin Sekolah yang dapat menghapus akun pengguna.', 'error');
      return;
    }
    if (u.uid === firebaseUser?.uid) {
      pushToast('Anda tidak dapat menghapus akun Anda sendiri yang sedang aktif.', 'error');
      return;
    }
    if (!isSuperAdmin && u.role === 'super_admin') {
      pushToast('Hanya Super Admin yang dapat menghapus akun Super Admin.', 'error');
      return;
    }
    const linkedTeacher = teachers.find((t) => t.uid === u.uid || t.id === u.uid);
    setConfirmDeleteTarget({
      teacherId: linkedTeacher?.id,
      userUid: u.uid,
      displayName: u.displayName,
      subtitle: u.email,
    });
  };

  const handleConfirmDeleteTarget = async () => {
    if (!confirmDeleteTarget) return;
    setDeletingTarget(true);
    try {
      await deleteTeacherAndAccount({
        teacherId: confirmDeleteTarget.teacherId,
        userUid: confirmDeleteTarget.userUid,
        displayName: confirmDeleteTarget.displayName,
      });
      pushToast(`Data ${confirmDeleteTarget.displayName} berhasil dihapus.`);
      setConfirmDeleteTarget(null);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Gagal menghapus data guru.', 'error');
    } finally {
      setDeletingTarget(false);
    }
  };

  const handleAddOrUpdateAdminInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (!inviteEmail.trim() || !inviteEmail.includes('@')) {
      pushToast('Masukkan alamat email Google yang valid.', 'error');
      return;
    }
    setInviting(true);
    try {
      await addAdminInvite(inviteEmail.trim(), inviteRole, inviteNote.trim());
      pushToast(
        editingInvite
          ? `Otorisasi ${inviteEmail.trim()} berhasil diperbarui.`
          : 'Email admin berhasil ditambahkan. Akun tersebut kini dapat masuk lewat Login Admin.'
      );
      setInviteEmail('');
      setInviteNote('');
      setInviteRole('admin_sekolah');
      setEditingInvite(null);
    } catch {
      pushToast('Gagal menyimpan otorisasi email admin.', 'error');
    } finally {
      setInviting(false);
    }
  };

  const handleConfirmDeleteInvite = async () => {
    if (!confirmDeleteInvite) return;
    setDeletingInvite(true);
    try {
      await removeAdminInvite(confirmDeleteInvite.id);
      if (editingInvite?.id === confirmDeleteInvite.id) {
        setEditingInvite(null);
        setInviteEmail('');
        setInviteNote('');
      }
      pushToast(`Otorisasi ${confirmDeleteInvite.email} dicabut.`);
      setConfirmDeleteInvite(null);
    } catch {
      pushToast('Gagal mencabut otorisasi admin.', 'error');
    } finally {
      setDeletingInvite(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Administrasi Guru, Profil & Manajemen Akun
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Kelola biodata kepegawaian, direktori pendidik, hak akses akun, serta pemasangan aplikasi di perangkat.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1 rounded-xl">
          {[
            { id: 'profile' as const, label: 'Profil & Biodata', icon: UserCog },
            { id: 'directory' as const, label: 'Direktori Guru', icon: Users },
            ...(isAdmin ? [{ id: 'accounts' as const, label: 'Hak Akses Akun', icon: ShieldCheck }] : []),
            { id: 'pwa' as const, label: 'Panduan Perangkat', icon: Smartphone },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setSubTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  subTab === t.id
                    ? 'bg-[#0E294B] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {subTab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleSaveOwnProfile}
            className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              {profileForm.photoUrl ? (
                <img
                  src={profileForm.photoUrl}
                  alt={profileForm.displayName}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                />
              ) : (
                <div className="w-14 h-14 rounded-full bg-[#0E294B] text-white flex items-center justify-center text-lg font-bold">
                  {(profileForm.displayName || 'G').slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                  {userProfile?.displayName}
                </h3>
                <p className="text-xs text-slate-500 truncate">{userProfile?.email}</p>
                <p className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 mt-0.5">
                  Peran: {ROLE_LABELS[role]}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Nama Lengkap & Gelar *</label>
                <input
                  type="text"
                  required
                  value={profileForm.displayName}
                  onChange={(e) => setProfileForm({ ...profileForm, displayName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Nomor Telepon / WhatsApp</label>
                <input
                  type="text"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">NIP</label>
                <input
                  type="text"
                  value={profileForm.nip}
                  onChange={(e) => setProfileForm({ ...profileForm, nip: e.target.value })}
                  placeholder="198501012010012001"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">NUPTK</label>
                <input
                  type="text"
                  value={profileForm.nuptk}
                  onChange={(e) => setProfileForm({ ...profileForm, nuptk: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Pangkat / Golongan</label>
                <input
                  type="text"
                  value={profileForm.pangkatGolongan}
                  onChange={(e) => setProfileForm({ ...profileForm, pangkatGolongan: e.target.value })}
                  placeholder="Penata Tk. I / III.d"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Jabatan</label>
                <input
                  type="text"
                  value={profileForm.jabatan}
                  onChange={(e) => setProfileForm({ ...profileForm, jabatan: e.target.value })}
                  placeholder="Guru Mata Pelajaran"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Pendidikan Terakhir</label>
                <input
                  type="text"
                  value={profileForm.pendidikan}
                  onChange={(e) => setProfileForm({ ...profileForm, pendidikan: e.target.value })}
                  placeholder="S1 Pendidikan Matematika"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Beban Mengajar (Jam/Minggu)</label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={profileForm.bebanMengajarJam}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, bebanMengajarJam: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium mb-1">URL Foto Profil (Opsional)</label>
                <input
                  type="url"
                  value={profileForm.photoUrl}
                  onChange={(e) => setProfileForm({ ...profileForm, photoUrl: clampStr(e.target.value, 1000) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium mb-1">Riwayat Pelatihan / Sertifikasi</label>
                <textarea
                  rows={3}
                  value={profileForm.riwayatPelatihan}
                  onChange={(e) => setProfileForm({ ...profileForm, riwayatPelatihan: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0E294B] text-white text-xs font-semibold hover:bg-blue-900 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {savingProfile ? 'Menyimpan...' : 'Simpan Biodata Guru'}
              </button>
            </div>
          </form>

          {/* Right Column: Teaching Load & Session Security */}
          <div className="space-y-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Mata Pelajaran Diampu
                </h3>
              </div>
              {mySubjects.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada mata pelajaran terhubung ke akun Anda.</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {mySubjects.map((s) => (
                    <li
                      key={s.id}
                      className="flex items-center justify-between py-1.5 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70"
                    >
                      <span className="font-medium">{s.name}</span>
                      <span className="text-slate-500">
                        {s.className} · {s.weeklyHours || 2} JP
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Jadwal Mengajar Saya ({mySchedules.length})
                </h3>
              </div>
              {mySchedules.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada jadwal mengajar terhubung.</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {mySchedules.slice(0, 6).map((sch) => (
                    <li
                      key={sch.id}
                      className="py-1.5 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 flex justify-between"
                    >
                      <span className="font-medium">
                        {sch.day}, {sch.startTime}-{sch.endTime}
                      </span>
                      <span className="text-slate-500">
                        {sch.className} · {sch.subjectName}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Keamanan Sesi & Kata Sandi
                </h3>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Autentikasi dilindungi oleh Google Sign-In terenkripsi. Pengelolaan ubah kata sandi, reset password, dan verifikasi dua langkah dilakukan terpusat melalui Keamanan Akun Google Anda.
              </p>
              <p className="text-[11px] text-slate-500">
                Terakhir masuk: {firebaseUser?.metadata.lastSignInTime || '-'}
              </p>
              <a
                href="https://myaccount.google.com/security"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
              >
                Kelola Kata Sandi & Keamanan Akun Google
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}

      {subTab === 'directory' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Direktori Pendidik & Tenaga Kependidikan — {schoolProfile.name}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                Menampilkan {filteredTeachers.length} dari {teachers.length} data guru
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama, NIP, jabatan..."
                  className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs w-48 sm:w-56"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                <option value="all">Semua Status</option>
                <option value="active">Aktif</option>
                <option value="inactive">Nonaktif</option>
              </select>
              <button
                type="button"
                onClick={openAddTeacherModal}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0E294B] text-white text-xs font-semibold hover:bg-blue-900"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Guru</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3 font-semibold">Nama Guru</th>
                  <th className="px-4 py-3 font-semibold">NIP / NUPTK</th>
                  <th className="px-4 py-3 font-semibold">Pangkat / Jabatan</th>
                  <th className="px-4 py-3 font-semibold">Pendidikan</th>
                  <th className="px-4 py-3 font-semibold text-right">Beban Mengajar</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredTeachers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                      Tidak ada data guru yang cocok dengan filter pencarian.
                    </td>
                  </tr>
                ) : (
                  filteredTeachers.map((t) => {
                    const linkedUser = usersList.find((u) => u.uid === t.uid || u.id === t.uid);
                    const isSelf = t.uid === firebaseUser?.uid;
                    return (
                      <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <span>{t.fullName}</span>
                            {isSelf && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                                Anda
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {ROLE_LABELS[t.role]}
                            {linkedUser?.email ? ` · ${linkedUser.email}` : ''}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300 tabular-nums">
                          {t.nip || '-'} / {t.nuptk || '-'}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                          {t.pangkatGolongan || '-'} · {t.jabatan || 'Guru'}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{t.pendidikan || '-'}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{t.bebanMengajarJam ?? 24} JP</td>
                        <td className="px-4 py-3">
                          <span
                            className={`font-semibold ${
                              t.status === 'active' ? 'text-emerald-600' : 'text-red-600'
                            }`}
                          >
                            {t.status === 'active' ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditFromTeacher(t)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium"
                              title="Edit Data Guru"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => requestDeleteTeacher(t)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 text-[11px] font-medium"
                              title="Hapus Data Guru"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Hapus</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'accounts' && isAdmin && (
        <div className="space-y-5">
          {/* Admin Invite Whitelist Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {editingInvite ? 'Edit Otorisasi Email Admin Sekolah' : 'Otorisasi Email Admin Sekolah'}
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Daftarkan email Google admin di sini agar dapat langsung masuk melalui tab Login Admin meskipun belum pernah login sebelumnya.
                </p>
              </div>
              {editingInvite && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingInvite(null);
                    setInviteEmail('');
                    setInviteNote('');
                    setInviteRole('admin_sekolah');
                  }}
                  className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 inline-flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Batal Edit</span>
                </button>
              )}
            </div>
            <form onSubmit={handleAddOrUpdateAdminInvite} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
              <input
                type="email"
                required
                disabled={Boolean(editingInvite)}
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="email.admin@guru.sma.belajar.id"
                className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-60"
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as 'admin_sekolah' | 'super_admin')}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="admin_sekolah">Admin Sekolah</option>
                {isSuperAdmin && <option value="super_admin">Super Admin</option>}
              </select>
              <button
                type="submit"
                disabled={inviting}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0E294B] text-white font-semibold hover:bg-blue-900 disabled:opacity-60"
              >
                {editingInvite ? <Save className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{inviting ? 'Menyimpan...' : editingInvite ? 'Simpan Perubahan' : 'Tambah Admin'}</span>
              </button>
              <input
                type="text"
                value={inviteNote}
                onChange={(e) => setInviteNote(e.target.value)}
                placeholder="Catatan jabatan (opsional, mis: Waka Kurikulum / Operator)"
                className="sm:col-span-4 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </form>

            {adminInvites.length > 0 && (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800 pt-2">
                {adminInvites.map((inv) => (
                  <div key={inv.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-white truncate">{inv.email}</p>
                      <p className="text-[11px] text-slate-500">
                        Peran: {inv.role === 'super_admin' ? 'Super Admin' : 'Admin Sekolah'}
                        {inv.note ? ` · ${inv.note}` : ''}
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingInvite(inv);
                          setInviteEmail(inv.email);
                          setInviteRole(inv.role);
                          setInviteNote(inv.note || '');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium"
                        title="Edit Otorisasi"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteInvite(inv)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 text-[11px] font-medium"
                        title="Cabut Otorisasi"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Manajemen Role, Akun & Biodata Pengguna
                </h3>
                <p className="text-[11px] text-slate-500">
                  Guru baru yang login otomatis terdaftar dengan peran Guru dan dapat diedit, diubah perannya, atau dihapus oleh Admin.
                </p>
              </div>
              <span className="text-xs text-slate-500 tabular-nums">{usersList.length} Akun</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Nama Pengguna</th>
                    <th className="px-4 py-3 font-semibold">Email</th>
                    <th className="px-4 py-3 font-semibold">Peran (Role)</th>
                    <th className="px-4 py-3 font-semibold">Status Akun</th>
                    <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {usersList.map((u) => {
                    const isSelf = u.uid === firebaseUser?.uid;
                    return (
                      <tr key={u.uid} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                          <div className="flex items-center gap-1.5">
                            <span>{u.displayName}</span>
                            {isSelf && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                                Anda
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{u.email}</td>
                        <td className="px-4 py-3">
                          <select
                            value={u.role}
                            disabled={!isSuperAdmin && u.role === 'super_admin'}
                            onChange={(e) => handleAdminUpdateUser(u, e.target.value as UserRole, u.status)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                          >
                            <option value="guru">Guru</option>
                            <option value="admin_sekolah">Admin Sekolah</option>
                            {isSuperAdmin && <option value="super_admin">Super Admin</option>}
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={u.status}
                            disabled={isSelf}
                            onChange={(e) => handleAdminUpdateUser(u, u.role, e.target.value as UserStatus)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                          >
                            <option value="active">Aktif</option>
                            <option value="inactive">Nonaktif</option>
                          </select>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditFromUser(u)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium"
                              title="Edit Akun & Biodata Guru"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => requestDeleteUser(u)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 text-[11px] font-medium"
                              title="Hapus Akun & Data Guru"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Hapus</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'pwa' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Instalasi Aplikasi di HP Android, iPhone & Laptop Windows
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                SiGuru {schoolProfile.shortName} berjalan sebagai Progressive Web App (PWA) dengan satu database cloud terpusat.
              </p>
            </div>
            <PWAInstallButton />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                <Smartphone className="w-4 h-4 text-blue-600" />
                <span>Android (Google Chrome)</span>
              </div>
              <ol className="list-decimal list-inside space-y-1 text-slate-600 dark:text-slate-300">
                <li>Buka tautan aplikasi di browser Chrome Android.</li>
                <li>Ketuk tombol Pasang Aplikasi atau menu ⋮ di pojok kanan atas.</li>
                <li>Pilih Instal aplikasi / Tambahkan ke Layar Utama.</li>
                <li>Ikon {schoolProfile.shortName} langsung tampil seperti aplikasi Android.</li>
              </ol>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                <Smartphone className="w-4 h-4 text-blue-600" />
                <span>iPhone / iPad (Safari)</span>
              </div>
              <ol className="list-decimal list-inside space-y-1 text-slate-600 dark:text-slate-300">
                <li>Buka aplikasi menggunakan Safari iOS.</li>
                <li>Ketuk tombol Bagikan (ikon kotak panah ke atas).</li>
                <li>Pilih Tambah ke Layar Utama (Add to Home Screen).</li>
                <li>Buka aplikasi dari Home Screen dalam tampilan layar penuh.</li>
              </ol>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                <Laptop className="w-4 h-4 text-blue-600" />
                <span>Windows / macOS (Chrome / Edge)</span>
              </div>
              <ol className="list-decimal list-inside space-y-1 text-slate-600 dark:text-slate-300">
                <li>Klik ikon Instal di sebelah kanan bilah alamat browser.</li>
                <li>Atau klik menu ⋮ → Simpan dan bagikan → Instal sebagai aplikasi.</li>
                <li>Aplikasi terbuka di jendela terpisah layaknya aplikasi desktop.</li>
                <li>Semua input di Laptop otomatis muncul di HP secara real-time.</li>
              </ol>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Guru & Akun */}
      {showTeacherModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {teacherForm.teacherId || teacherForm.userUid
                    ? 'Edit Data Guru & Hak Akses'
                    : 'Tambah Data Guru Baru'}
                </h3>
                {teacherForm.email && (
                  <p className="text-[11px] text-slate-500 mt-0.5">{teacherForm.email}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowTeacherModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTeacherModal} className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Nama Lengkap & Gelar *</label>
                  <input
                    type="text"
                    required
                    value={teacherForm.fullName}
                    onChange={(e) => setTeacherForm({ ...teacherForm, fullName: e.target.value })}
                    placeholder="Contoh: Maya Gita, S.Pd."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Nomor Telepon / WhatsApp</label>
                  <input
                    type="text"
                    value={teacherForm.phone}
                    onChange={(e) => setTeacherForm({ ...teacherForm, phone: e.target.value })}
                    placeholder="0812xxxxxxxx"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">NIP</label>
                  <input
                    type="text"
                    value={teacherForm.nip}
                    onChange={(e) => setTeacherForm({ ...teacherForm, nip: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">NUPTK</label>
                  <input
                    type="text"
                    value={teacherForm.nuptk}
                    onChange={(e) => setTeacherForm({ ...teacherForm, nuptk: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Pangkat / Golongan</label>
                  <input
                    type="text"
                    value={teacherForm.pangkatGolongan}
                    onChange={(e) => setTeacherForm({ ...teacherForm, pangkatGolongan: e.target.value })}
                    placeholder="Penata Tk. I / III.d"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Jabatan</label>
                  <input
                    type="text"
                    value={teacherForm.jabatan}
                    onChange={(e) => setTeacherForm({ ...teacherForm, jabatan: e.target.value })}
                    placeholder="Guru Mata Pelajaran"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Pendidikan Terakhir</label>
                  <input
                    type="text"
                    value={teacherForm.pendidikan}
                    onChange={(e) => setTeacherForm({ ...teacherForm, pendidikan: e.target.value })}
                    placeholder="S1 Pendidikan"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Beban Mengajar (Jam/Minggu)</label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={teacherForm.bebanMengajarJam}
                    onChange={(e) =>
                      setTeacherForm({ ...teacherForm, bebanMengajarJam: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums"
                  />
                </div>

                {isAdmin && (
                  <>
                    <div>
                      <label className="block font-medium mb-1">Peran (Role)</label>
                      <select
                        value={teacherForm.role}
                        disabled={!isSuperAdmin && teacherForm.role === 'super_admin'}
                        onChange={(e) => setTeacherForm({ ...teacherForm, role: e.target.value as UserRole })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        <option value="guru">Guru</option>
                        <option value="admin_sekolah">Admin Sekolah</option>
                        {isSuperAdmin && <option value="super_admin">Super Admin</option>}
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium mb-1">Status Kepegawaian / Akun</label>
                      <select
                        value={teacherForm.status}
                        disabled={teacherForm.userUid === firebaseUser?.uid}
                        onChange={(e) => setTeacherForm({ ...teacherForm, status: e.target.value as UserStatus })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        <option value="active">Aktif</option>
                        <option value="inactive">Nonaktif</option>
                      </select>
                    </div>
                  </>
                )}

                <div className="sm:col-span-2">
                  <label className="block font-medium mb-1">URL Foto Profil (Opsional)</label>
                  <input
                    type="url"
                    value={teacherForm.photoUrl}
                    onChange={(e) =>
                      setTeacherForm({ ...teacherForm, photoUrl: clampStr(e.target.value, 1000) })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-medium mb-1">Riwayat Pelatihan / Sertifikasi</label>
                  <textarea
                    rows={2}
                    value={teacherForm.riwayatPelatihan}
                    onChange={(e) =>
                      setTeacherForm({ ...teacherForm, riwayatPelatihan: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowTeacherModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingTeacher}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0E294B] text-white font-semibold hover:bg-blue-900 disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingTeacher ? 'Menyimpan...' : 'Simpan Data'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Guru / Akun */}
      {confirmDeleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-5 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-950/50 text-red-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Hapus Data Guru & Akun?
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  Anda akan menghapus <span className="font-semibold">{confirmDeleteTarget.displayName}</span>
                  {confirmDeleteTarget.subtitle ? ` (${confirmDeleteTarget.subtitle})` : ''} dari direktori guru dan manajemen akses akun. Tindakan ini tidak dapat dibatalkan.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingTarget}
                onClick={() => setConfirmDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingTarget}
                onClick={handleConfirmDeleteTarget}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{deletingTarget ? 'Menghapus...' : 'Ya, Hapus Data'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Cabut Otorisasi Admin */}
      {confirmDeleteInvite && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-5 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-950/50 text-red-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Cabut Otorisasi Admin?
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  Email <span className="font-semibold">{confirmDeleteInvite.email}</span> tidak akan otomatis mendapat akses Admin saat login berikutnya.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingInvite}
                onClick={() => setConfirmDeleteInvite(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingInvite}
                onClick={handleConfirmDeleteInvite}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{deletingInvite ? 'Mencabut...' : 'Ya, Cabut Otorisasi'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
