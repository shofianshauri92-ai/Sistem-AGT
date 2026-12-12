import React, { useState } from 'react';
import {
  Calendar,
  Plus,
  CheckCircle2,
  ArrowUpRight,
  Bell,
  History,
  Trash2,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext.tsx';
import { useData } from '../../context/DataContext.tsx';
import { clampStr, db, generateSafeId } from '../../lib/firebase.ts';
import { formatTimestamp } from '../../lib/utils.ts';

export const AcademicSettingsModule: React.FC = () => {
  const { firebaseUser, isAdmin } = useAuth();
  const {
    schoolYears,
    classes,
    students,
    notifications,
    activityLogs,
    createItem,
    deleteItem,
    setActiveSchoolYear,
    logActivity,
    pushToast,
  } = useData();

  const [yearForm, setYearForm] = useState({
    name: '2026/2027',
    semester: 'Ganjil' as 'Ganjil' | 'Genap',
    curriculum: 'Kurikulum Merdeka' as 'Kurikulum Merdeka' | 'Kurikulum 2013' | 'Keduanya',
    gradingStart: '2026-07-15',
    gradingEnd: '2026-12-20',
    isActive: false,
  });

  // Class promotion state
  const [sourceClassId, setSourceClassId] = useState('');
  const [targetClassId, setTargetClassId] = useState('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [promoting, setPromoting] = useState(false);

  // Reminder creation state
  const [notifForm, setNotifForm] = useState({
    title: '',
    message: '',
    linkTab: 'dashboard',
  });

  const sourceStudents = students.filter((s) => s.classId === sourceClassId);

  const handleAddSchoolYear = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = clampStr(yearForm.name, 30);
    if (cleanedName.length < 4) {
      pushToast('Nama tahun ajaran minimal 4 karakter (contoh: 2026/2027).', 'error');
      return;
    }
    try {
      await createItem(
        'school_years',
        {
          name: cleanedName,
          semester: yearForm.semester,
          curriculum: yearForm.curriculum,
          isActive: yearForm.isActive && schoolYears.length === 0,
          gradingStart: clampStr(yearForm.gradingStart, 20),
          gradingEnd: clampStr(yearForm.gradingEnd, 20),
        },
        'sy',
        `Menambah Tahun Ajaran ${cleanedName} (${yearForm.semester})`
      );
      pushToast('Tahun ajaran baru berhasil ditambahkan.');
    } catch {
      pushToast('Gagal menambahkan tahun ajaran baru.', 'error');
    }
  };

  const handlePromoteStudents = async () => {
    const targetCls = classes.find((c) => c.id === targetClassId);
    if (!targetCls || selectedStudentIds.length === 0) {
      pushToast('Pilih kelas tujuan dan minimal 1 siswa.', 'error');
      return;
    }

    const movable = sourceStudents.filter(
      (s) => selectedStudentIds.includes(s.id) && (isAdmin || s.ownerUid === firebaseUser?.uid)
    );
    if (movable.length === 0) {
      pushToast('Anda hanya dapat memindahkan siswa yang berada dalam kewenangan Anda.', 'error');
      return;
    }

    setPromoting(true);
    try {
      const batch = writeBatch(db);
      movable.forEach((stu) => {
        batch.update(doc(db, 'students', stu.id), {
          classId: targetCls.id,
          className: targetCls.name,
          schoolYearId: targetCls.schoolYearId,
          schoolYearName: targetCls.schoolYearName || '',
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      await logActivity(
        'Kenaikan Kelas',
        'Data Siswa',
        `Memindahkan ${movable.length} siswa ke kelas ${targetCls.name}`
      );
      pushToast(`${movable.length} siswa berhasil dipindahkan ke kelas ${targetCls.name}.`);
      setSelectedStudentIds([]);
    } catch {
      pushToast('Gagal memindahkan siswa antar kelas.', 'error');
    } finally {
      setPromoting(false);
    }
  };

  const handleCreateReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const id = generateSafeId('ntf');
    try {
      await setDoc(doc(db, 'notifications', id), {
        recipientUid: firebaseUser.uid,
        type: 'pengingat',
        title: clampStr(notifForm.title, 180),
        message: clampStr(notifForm.message, 500),
        isRead: false,
        linkTab: clampStr(notifForm.linkTab, 50),
        ownerUid: firebaseUser.uid,
        createdAt: serverTimestamp(),
      });
      setNotifForm({ title: '', message: '', linkTab: 'dashboard' });
      pushToast('Pengingat jadwal / administrasi berhasil ditambahkan.');
    } catch {
      pushToast('Gagal menambahkan pengingat.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          Pengaturan Tahun Ajaran, Kenaikan Kelas & Log Aktivitas
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Data historis semester sebelumnya tetap tersimpan aman meskipun tahun ajaran aktif berganti.
        </p>
      </div>

      {/* School Years Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleAddSchoolYear}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
        >
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
            <Calendar className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Tambah Tahun Ajaran / Semester
            </h3>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Tahun Ajaran *</label>
            <input
              type="text"
              required
              value={yearForm.name}
              onChange={(e) => setYearForm({ ...yearForm, name: e.target.value })}
              placeholder="2026/2027"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium mb-1">Semester</label>
              <select
                value={yearForm.semester}
                onChange={(e) =>
                  setYearForm({ ...yearForm, semester: e.target.value as 'Ganjil' | 'Genap' })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Kurikulum</label>
              <select
                value={yearForm.curriculum}
                onChange={(e) =>
                  setYearForm({
                    ...yearForm,
                    curriculum: e.target.value as 'Kurikulum Merdeka' | 'Kurikulum 2013' | 'Keduanya',
                  })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                <option value="Kurikulum Merdeka">Kurikulum Merdeka</option>
                <option value="Kurikulum 2013">Kurikulum 2013</option>
                <option value="Keduanya">Keduanya</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium mb-1">Mulai Penilaian</label>
              <input
                type="date"
                value={yearForm.gradingStart}
                onChange={(e) => setYearForm({ ...yearForm, gradingStart: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Akhir Penilaian</label>
              <input
                type="date"
                value={yearForm.gradingEnd}
                onChange={(e) => setYearForm({ ...yearForm, gradingEnd: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#0E294B] text-white text-xs font-semibold hover:bg-blue-900"
          >
            <Plus className="w-4 h-4" />
            Simpan Tahun Ajaran
          </button>
        </form>

        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Daftar Tahun Ajaran & Semester
            </h3>
            {!isAdmin && (
              <span className="text-[11px] text-slate-500">
                Aktivasi tahun ajaran aktif dikelola oleh Admin Sekolah
              </span>
            )}
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {schoolYears.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">
                Belum ada data tahun ajaran tersimpan.
              </p>
            ) : (
              schoolYears.map((sy) => (
                <div key={sy.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {sy.name} · Semester {sy.semester}
                      </p>
                      {sy.isActive && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Aktif
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {sy.curriculum} · Penilaian: {sy.gradingStart || '-'} s/d {sy.gradingEnd || '-'}
                    </p>
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-2 shrink-0">
                      {!sy.isActive && (
                        <button
                          onClick={async () => {
                            try {
                              await setActiveSchoolYear(sy.id);
                            } catch {
                              pushToast('Gagal mengaktifkan tahun ajaran.', 'error');
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
                        >
                          Jadikan Aktif
                        </button>
                      )}
                      {!sy.isActive && (
                        <button
                          onClick={async () => {
                            try {
                              await deleteItem('school_years', sy.id, `Menghapus tahun ajaran ${sy.name}`);
                              pushToast('Tahun ajaran berhasil dihapus.');
                            } catch {
                              pushToast('Gagal menghapus tahun ajaran.', 'error');
                            }
                          }}
                          className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                          title="Hapus"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Student Class Promotion */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <ArrowUpRight className="w-4 h-4 text-blue-600" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Perpindahan & Kenaikan Siswa Antar Kelas
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium mb-1">Kelas Asal</label>
            <select
              value={sourceClassId}
              onChange={(e) => {
                setSourceClassId(e.target.value);
                setSelectedStudentIds([]);
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              <option value="">-- Pilih Kelas Asal --</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.schoolYearName || '-'})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Kelas Tujuan</label>
            <select
              value={targetClassId}
              onChange={(e) => setTargetClassId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              <option value="">-- Pilih Kelas Tujuan --</option>
              {classes
                .filter((c) => c.id !== sourceClassId)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.schoolYearName || '-'})
                  </option>
                ))}
            </select>
          </div>
          <button
            onClick={handlePromoteStudents}
            disabled={promoting || selectedStudentIds.length === 0 || !targetClassId}
            className="px-4 py-2 rounded-lg bg-[#0E294B] text-white text-xs font-semibold hover:bg-blue-900 disabled:opacity-50"
          >
            {promoting ? 'Memproses...' : `Pindahkan (${selectedStudentIds.length}) Siswa`}
          </button>
        </div>

        {sourceClassId && (
          <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 max-h-56 overflow-y-auto space-y-2">
            <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="font-semibold">Daftar Siswa di Kelas Asal ({sourceStudents.length})</span>
              <button
                type="button"
                onClick={() =>
                  setSelectedStudentIds(
                    selectedStudentIds.length === sourceStudents.length
                      ? []
                      : sourceStudents.map((s) => s.id)
                  )
                }
                className="text-blue-600 font-medium"
              >
                {selectedStudentIds.length === sourceStudents.length ? 'Batal Pilih Semua' : 'Pilih Semua'}
              </button>
            </div>
            {sourceStudents.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">Tidak ada siswa di kelas ini.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {sourceStudents.map((s) => (
                  <label
                    key={s.id}
                    className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-xs cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedStudentIds.includes(s.id)}
                      onChange={(e) => {
                        if (e.target.checked) setSelectedStudentIds((p) => [...p, s.id]);
                        else setSelectedStudentIds((p) => p.filter((id) => id !== s.id));
                      }}
                    />
                    <span className="truncate font-medium">{s.fullName}</span>
                    <span className="text-[11px] text-slate-400 ml-auto">{s.nis}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Reminders & Audit Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Pengingat & Notifikasi Administrasi
            </h3>
          </div>
          <form onSubmit={handleCreateReminder} className="space-y-2.5">
            <input
              type="text"
              required
              value={notifForm.title}
              onChange={(e) => setNotifForm({ ...notifForm, title: e.target.value })}
              placeholder="Judul pengingat (mis: Batas Input Nilai PTS)"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={notifForm.message}
                onChange={(e) => setNotifForm({ ...notifForm, message: e.target.value })}
                placeholder="Isi pesan pengingat..."
                className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg bg-[#0E294B] text-white text-xs font-semibold shrink-0"
              >
                Tambah
              </button>
            </div>
          </form>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-60 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="py-4 text-xs text-slate-500 text-center">Belum ada pengingat.</p>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className="py-2.5 flex items-start justify-between gap-2 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{n.title}</p>
                    <p className="text-slate-500">{n.message}</p>
                  </div>
                  <button
                    onClick={async () => {
                      try {
                        await deleteItem('notifications', n.id);
                        pushToast('Pengingat dihapus.');
                      } catch {
                        pushToast('Gagal menghapus pengingat.', 'error');
                      }
                    }}
                    className="p-1 text-slate-400 hover:text-red-600 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Audit Log Perubahan Data
              </h3>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">{activityLogs.length} log</span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
            {activityLogs.length === 0 ? (
              <p className="py-6 text-xs text-slate-500 text-center">Belum ada aktivitas tercatat.</p>
            ) : (
              [...activityLogs]
                .reverse()
                .slice(0, 40)
                .map((log) => (
                  <div key={log.id} className="py-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {log.action} · {log.module}
                      </span>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {formatTimestamp(log.createdAt)}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 mt-0.5">{log.summary}</p>
                    <p className="text-[11px] text-slate-400">Oleh: {log.actorName || '-'}</p>
                  </div>
                ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
