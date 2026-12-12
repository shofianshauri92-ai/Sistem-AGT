import React, { useMemo, useState } from 'react';
import { Plus, Edit2, Trash2, Users, BookOpen, Calendar, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useData } from '../../context/DataContext.tsx';
import { clampStr } from '../../lib/firebase.ts';
import type { DayOfWeek, Schedule, SchoolClass, Subject } from '../../types/index.ts';

const DAYS: DayOfWeek[] = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export const ClassesSubjectsModule: React.FC = () => {
  const { firebaseUser, isAdmin } = useAuth();
  const {
    classes,
    subjects,
    schedules,
    students,
    teachers,
    schoolYears,
    activeSchoolYear,
    createItem,
    updateItem,
    deleteItem,
    pushToast,
  } = useData();

  const [subTab, setSubTab] = useState<'classes' | 'subjects' | 'schedules'>('classes');

  // Class modal
  const [clsModal, setClsModal] = useState(false);
  const [editingCls, setEditingCls] = useState<SchoolClass | null>(null);
  const [confirmDeleteCls, setConfirmDeleteCls] = useState<SchoolClass | null>(null);
  const [viewStudentsCls, setViewStudentsCls] = useState<SchoolClass | null>(null);
  const [clsForm, setClsForm] = useState({
    name: '',
    gradeLevel: 'X' as SchoolClass['gradeLevel'],
    schoolYearId: '',
    homeroomTeacherUid: '',
    room: '',
    capacity: 36,
  });

  // Subject modal
  const [subModal, setSubModal] = useState(false);
  const [editingSub, setEditingSub] = useState<Subject | null>(null);
  const [confirmDeleteSub, setConfirmDeleteSub] = useState<Subject | null>(null);
  const [subForm, setSubForm] = useState({
    code: '',
    name: '',
    teacherUid: '',
    classId: '',
    weeklyHours: 4,
    schoolYearId: '',
  });

  // Schedule modal
  const [schModal, setSchModal] = useState(false);
  const [editingSch, setEditingSch] = useState<Schedule | null>(null);
  const [confirmDeleteSch, setConfirmDeleteSch] = useState<Schedule | null>(null);
  const [schForm, setSchForm] = useState({
    day: 'Senin' as DayOfWeek,
    startTime: '07:30',
    endTime: '09:00',
    subjectId: '',
    classId: '',
    room: '',
  });

  const activeSyId = activeSchoolYear?.id || schoolYears[0]?.id || 'default_sy';

  const canManage = (ownerUid?: string) => isAdmin || ownerUid === firebaseUser?.uid;

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clsForm.name.trim()) {
      pushToast('Nama kelas tidak boleh kosong.', 'error');
      return;
    }
    const sy = schoolYears.find((y) => y.id === (clsForm.schoolYearId || activeSyId));
    const teacher = teachers.find((t) => t.uid === clsForm.homeroomTeacherUid);
    const payload = {
      name: clampStr(clsForm.name, 60),
      gradeLevel: clsForm.gradeLevel,
      schoolYearId: clampStr(sy?.id || activeSyId, 128),
      schoolYearName: clampStr(sy?.name || '2026/2027', 30),
      homeroomTeacherUid: teacher?.uid || '',
      homeroomTeacherName: clampStr(teacher?.fullName || '', 150),
      room: clampStr(clsForm.room, 60),
      capacity: Math.max(1, Math.min(200, Number(clsForm.capacity) || 36)),
    };

    try {
      if (editingCls) {
        await updateItem('classes', editingCls.id, payload, `Mengubah kelas ${payload.name}`);
        pushToast('Data kelas berhasil diperbarui.');
      } else {
        await createItem('classes', payload, 'cls', `Menambahkan kelas ${payload.name}`);
        pushToast('Kelas baru berhasil ditambahkan.');
      }
      setClsModal(false);
    } catch {
      pushToast('Gagal menyimpan data kelas. Periksa izin akun Anda.', 'error');
    }
  };

  const handleSaveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subForm.code.trim() || !subForm.name.trim()) {
      pushToast('Kode dan nama mata pelajaran wajib diisi.', 'error');
      return;
    }
    const cls = classes.find((c) => c.id === subForm.classId);
    const teacher = teachers.find((t) => t.uid === subForm.teacherUid);
    const sy = schoolYears.find((y) => y.id === (subForm.schoolYearId || cls?.schoolYearId || activeSyId));
    if (!cls) {
      pushToast('Pilih kelas untuk mata pelajaran.', 'error');
      return;
    }

    const payload = {
      code: clampStr(subForm.code, 30),
      name: clampStr(subForm.name, 150),
      teacherUid: teacher?.uid || '',
      teacherName: clampStr(teacher?.fullName || '', 150),
      classId: cls.id,
      className: clampStr(cls.name, 60),
      weeklyHours: Math.max(1, Math.min(40, Number(subForm.weeklyHours) || 2)),
      schoolYearId: clampStr(sy?.id || activeSyId, 128),
      schoolYearName: clampStr(sy?.name || '2026/2027', 30),
    };

    try {
      if (editingSub) {
        await updateItem('subjects', editingSub.id, payload, `Mengubah mapel ${payload.name}`);
        pushToast('Mata pelajaran berhasil diperbarui.');
      } else {
        await createItem('subjects', payload, 'sub', `Menambahkan mapel ${payload.name}`);
        pushToast('Mata pelajaran berhasil ditambahkan.');
      }
      setSubModal(false);
    } catch {
      pushToast('Gagal menyimpan mata pelajaran. Periksa izin akun Anda.', 'error');
    }
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    const sub = subjects.find((s) => s.id === schForm.subjectId);
    const cls = classes.find((c) => c.id === (schForm.classId || sub?.classId));
    if (!sub || !cls) {
      pushToast('Pilih mata pelajaran dan kelas.', 'error');
      return;
    }

    const payload = {
      day: schForm.day,
      startTime: clampStr(schForm.startTime, 10),
      endTime: clampStr(schForm.endTime, 10),
      subjectId: sub.id,
      subjectName: clampStr(sub.name, 150),
      classId: cls.id,
      className: clampStr(cls.name, 60),
      teacherUid: sub.teacherUid || '',
      teacherName: clampStr(sub.teacherName || '', 150),
      room: clampStr(schForm.room || cls.room || '', 60),
      schoolYearId: clampStr(cls.schoolYearId || activeSyId, 128),
      semester: activeSchoolYear?.semester || 'Ganjil',
    };

    try {
      if (editingSch) {
        await updateItem('schedules', editingSch.id, payload, `Mengubah jadwal ${payload.day} ${payload.subjectName}`);
        pushToast('Jadwal mengajar berhasil diperbarui.');
      } else {
        await createItem('schedules', payload, 'sch', `Menambahkan jadwal ${payload.day} ${payload.subjectName}`);
        pushToast('Jadwal mengajar berhasil ditambahkan.');
      }
      setSchModal(false);
    } catch {
      pushToast('Gagal menyimpan jadwal mengajar. Periksa izin akun Anda.', 'error');
    }
  };

  const schedulesByDay = useMemo(() => {
    return DAYS.map((day) => ({
      day,
      items: schedules
        .filter((s) => s.day === day)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    }));
  }, [schedules]);

  return (
    <div className="space-y-5">
      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          <button
            onClick={() => setSubTab('classes')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors ${
              subTab === 'classes' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Data Kelas ({classes.length})
          </button>
          <button
            onClick={() => setSubTab('subjects')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors ${
              subTab === 'subjects' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Mata Pelajaran ({subjects.length})
          </button>
          <button
            onClick={() => setSubTab('schedules')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors ${
              subTab === 'schedules' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Jadwal Mengajar ({schedules.length})
          </button>
        </div>

        {subTab === 'classes' && (
          <button
            onClick={() => {
              setEditingCls(null);
              setClsForm({ name: '', gradeLevel: 'X', schoolYearId: activeSyId, homeroomTeacherUid: teachers[0]?.uid || '', room: '', capacity: 36 });
              setClsModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0E294B] text-white text-xs font-semibold hover:bg-blue-900"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Kelas</span>
          </button>
        )}

        {subTab === 'subjects' && (
          <button
            onClick={() => {
              setEditingSub(null);
              setSubForm({ code: '', name: '', teacherUid: teachers[0]?.uid || '', classId: classes[0]?.id || '', weeklyHours: 4, schoolYearId: activeSyId });
              setSubModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0E294B] text-white text-xs font-semibold hover:bg-blue-900"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Mapel</span>
          </button>
        )}

        {subTab === 'schedules' && (
          <button
            onClick={() => {
              setEditingSch(null);
              setSchForm({ day: 'Senin', startTime: '07:30', endTime: '09:00', subjectId: subjects[0]?.id || '', classId: classes[0]?.id || '', room: '' });
              setSchModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0E294B] text-white text-xs font-semibold hover:bg-blue-900"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Jadwal</span>
          </button>
        )}
      </div>

      {/* TAB 1: CLASSES */}
      {subTab === 'classes' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {classes.length === 0 ? (
            <div className="col-span-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-xs text-slate-500">
              Belum ada data kelas. Klik "Tambah Kelas" untuk memulai.
            </div>
          ) : (
            classes.map((cls) => {
              const clsStudents = students.filter((s) => s.classId === cls.id && s.status === 'aktif');
              const lCount = clsStudents.filter((s) => s.gender === 'L').length;
              const pCount = clsStudents.filter((s) => s.gender === 'P').length;
              return (
                <div key={cls.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs text-slate-500">Tingkat {cls.gradeLevel} · {cls.schoolYearName}</p>
                        <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">Kelas {cls.name}</h3>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => {
                            if (!canManage(cls.ownerUid)) {
                              pushToast('Hanya Admin Sekolah atau pembuat kelas ini yang dapat mengedit kelas.', 'error');
                              return;
                            }
                            setEditingCls(cls);
                            setClsForm({
                              name: cls.name,
                              gradeLevel: cls.gradeLevel,
                              schoolYearId: cls.schoolYearId,
                              homeroomTeacherUid: cls.homeroomTeacherUid || '',
                              room: cls.room || '',
                              capacity: cls.capacity || 36,
                            });
                            setClsModal(true);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-blue-600 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 rounded-md"
                          title="Edit Kelas"
                        >
                          <Edit2 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          onClick={() => {
                            if (!canManage(cls.ownerUid)) {
                              pushToast('Hanya Admin Sekolah atau pembuat kelas ini yang dapat menghapus kelas.', 'error');
                              return;
                            }
                            setConfirmDeleteCls(cls);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-red-600 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-900/50 rounded-md"
                          title="Hapus Kelas"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </div>
                    <div className="mt-3 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                      <p>Wali Kelas: <strong className="text-slate-900 dark:text-slate-200">{cls.homeroomTeacherName || '-'}</strong></p>
                      <p>Ruangan: {cls.room || '-'} · Kapasitas: {cls.capacity || 36}</p>
                      <p className="tabular-nums">Jumlah Siswa: <strong>{clsStudents.length}</strong> (L: {lCount} · P: {pCount})</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setViewStudentsCls(cls)}
                    className="mt-4 w-full py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Lihat Daftar Siswa</span>
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: SUBJECTS */}
      {subTab === 'subjects' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4">Kode</th>
                  <th className="py-3 px-4">Mata Pelajaran</th>
                  <th className="py-3 px-4">Kelas</th>
                  <th className="py-3 px-4">Guru Pengampu</th>
                  <th className="py-3 px-4">Alokasi</th>
                  <th className="py-3 px-4">Tahun Ajaran</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {subjects.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500">Belum ada mata pelajaran.</td>
                  </tr>
                ) : (
                  subjects.map((sub) => (
                    <tr key={sub.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono">{sub.code}</td>
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                        <BookOpen className="w-3.5 h-3.5 text-blue-600" />
                        <span>{sub.name}</span>
                      </td>
                      <td className="py-3 px-4">{sub.className}</td>
                      <td className="py-3 px-4">{sub.teacherName || '-'}</td>
                      <td className="py-3 px-4 tabular-nums">{sub.weeklyHours || 2} JP/minggu</td>
                      <td className="py-3 px-4">{sub.schoolYearName}</td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          onClick={() => {
                            if (!canManage(sub.ownerUid)) {
                              pushToast('Hanya Admin Sekolah atau pembuat data ini yang dapat mengedit mapel.', 'error');
                              return;
                            }
                            setEditingSub(sub);
                            setSubForm({
                              code: sub.code,
                              name: sub.name,
                              teacherUid: sub.teacherUid || '',
                              classId: sub.classId,
                              weeklyHours: sub.weeklyHours || 2,
                              schoolYearId: sub.schoolYearId,
                            });
                            setSubModal(true);
                          }}
                          className="p-1.5 text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                          title="Edit Mapel"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            if (!canManage(sub.ownerUid)) {
                              pushToast('Hanya Admin Sekolah atau pembuat data ini yang dapat menghapus mapel.', 'error');
                              return;
                            }
                            setConfirmDeleteSub(sub);
                          }}
                          className="p-1.5 text-red-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                          title="Hapus Mapel"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: SCHEDULES & WEEKLY CALENDAR */}
      {subTab === 'schedules' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {schedulesByDay.map(({ day, items }) => (
            <div key={day} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-blue-600" />
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">{day}</h4>
                </div>
                <span className="text-xs text-slate-500">{items.length} sesi</span>
              </div>
              {items.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">Tidak ada jadwal</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 mt-1">
                  {items.map((sch) => (
                    <div key={sch.id} className="py-2.5 flex items-start justify-between gap-2 text-xs">
                      <div>
                        <p className="font-mono text-blue-600 dark:text-blue-400 font-semibold">
                          {sch.startTime} – {sch.endTime}
                        </p>
                        <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                          {sch.subjectName} · {sch.className}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {sch.room || '-'} · {sch.teacherName || '-'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => {
                            if (!canManage(sch.ownerUid)) {
                              pushToast('Hanya Admin Sekolah atau pembuat jadwal ini yang dapat mengedit jadwal.', 'error');
                              return;
                            }
                            setEditingSch(sch);
                            setSchForm({
                              day: sch.day,
                              startTime: sch.startTime,
                              endTime: sch.endTime,
                              subjectId: sch.subjectId,
                              classId: sch.classId,
                              room: sch.room || '',
                            });
                            setSchModal(true);
                          }}
                          className="p-1 text-blue-600"
                          title="Edit Jadwal"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            if (!canManage(sch.ownerUid)) {
                              pushToast('Hanya Admin Sekolah atau pembuat jadwal ini yang dapat menghapus jadwal.', 'error');
                              return;
                            }
                            setConfirmDeleteSch(sch);
                          }}
                          className="p-1 text-red-600"
                          title="Hapus Jadwal"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* View Class Students Modal */}
      {viewStudentsCls && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold">Daftar Siswa Kelas {viewStudentsCls.name}</h3>
              <button onClick={() => setViewStudentsCls(null)} className="p-1 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {students.filter((s) => s.classId === viewStudentsCls.id).length === 0 ? (
                <p className="py-6 text-center text-slate-500">Belum ada siswa di kelas ini.</p>
              ) : (
                students
                  .filter((s) => s.classId === viewStudentsCls.id)
                  .map((s, i) => (
                    <div key={s.id} className="py-2.5 flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">{i + 1}. {s.fullName}</p>
                        <p className="text-[11px] font-mono text-slate-500">NIS {s.nis} · {s.gender}</p>
                      </div>
                      <span className="text-slate-500">{s.status}</span>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Class Modal */}
      {clsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl text-xs">
            <h3 className="text-base font-bold mb-4">{editingCls ? 'Edit Kelas' : 'Tambah Kelas'}</h3>
            <form onSubmit={handleSaveClass} className="space-y-3">
              <div>
                <label className="block font-medium mb-1">Nama Kelas (cth: X-A, XI IPA 1) *</label>
                <input required value={clsForm.name} onChange={(e) => setClsForm({ ...clsForm, name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Tingkat</label>
                  <select value={clsForm.gradeLevel} onChange={(e) => setClsForm({ ...clsForm, gradeLevel: e.target.value as SchoolClass['gradeLevel'] })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                    {['X', 'XI', 'XII', 'VII', 'VIII', 'IX', 'Umum'].map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Kapasitas</label>
                  <input type="number" min={1} max={200} value={clsForm.capacity} onChange={(e) => setClsForm({ ...clsForm, capacity: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
              </div>
              <div>
                <label className="block font-medium mb-1">Wali Kelas</label>
                <select value={clsForm.homeroomTeacherUid} onChange={(e) => setClsForm({ ...clsForm, homeroomTeacherUid: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  <option value="">-- Pilih Wali Kelas --</option>
                  {teachers.map((t) => (
                    <option key={t.uid} value={t.uid}>{t.fullName}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Ruangan</label>
                <input value={clsForm.room} onChange={(e) => setClsForm({ ...clsForm, room: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setClsModal(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">Batal</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#0E294B] text-white font-semibold">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Subject Modal */}
      {subModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl text-xs">
            <h3 className="text-base font-bold mb-4">{editingSub ? 'Edit Mata Pelajaran' : 'Tambah Mata Pelajaran'}</h3>
            <form onSubmit={handleSaveSubject} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Kode Mapel *</label>
                  <input required value={subForm.code} onChange={(e) => setSubForm({ ...subForm, code: e.target.value })} placeholder="MAT-X" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block font-medium mb-1">JP / Minggu</label>
                  <input type="number" min={1} max={40} value={subForm.weeklyHours} onChange={(e) => setSubForm({ ...subForm, weeklyHours: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
              </div>
              <div>
                <label className="block font-medium mb-1">Nama Mata Pelajaran *</label>
                <input required value={subForm.name} onChange={(e) => setSubForm({ ...subForm, name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div>
                <label className="block font-medium mb-1">Kelas *</label>
                <select required value={subForm.classId} onChange={(e) => setSubForm({ ...subForm, classId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  <option value="">-- Pilih Kelas --</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Guru Pengampu</label>
                <select value={subForm.teacherUid} onChange={(e) => setSubForm({ ...subForm, teacherUid: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  <option value="">-- Pilih Guru --</option>
                  {teachers.map((t) => (
                    <option key={t.uid} value={t.uid}>{t.fullName}</option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setSubModal(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">Batal</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#0E294B] text-white font-semibold">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Schedule Modal */}
      {schModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl text-xs">
            <h3 className="text-base font-bold mb-4">{editingSch ? 'Edit Jadwal Mengajar' : 'Tambah Jadwal Mengajar'}</h3>
            <form onSubmit={handleSaveSchedule} className="space-y-3">
              <div>
                <label className="block font-medium mb-1">Hari *</label>
                <select value={schForm.day} onChange={(e) => setSchForm({ ...schForm, day: e.target.value as DayOfWeek })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  {DAYS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Jam Mulai *</label>
                  <input type="time" required value={schForm.startTime} onChange={(e) => setSchForm({ ...schForm, startTime: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block font-medium mb-1">Jam Selesai *</label>
                  <input type="time" required value={schForm.endTime} onChange={(e) => setSchForm({ ...schForm, endTime: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
              </div>
              <div>
                <label className="block font-medium mb-1">Mata Pelajaran *</label>
                <select required value={schForm.subjectId} onChange={(e) => setSchForm({ ...schForm, subjectId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  <option value="">-- Pilih Mapel --</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.name} ({s.className})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Kelas *</label>
                <select required value={schForm.classId} onChange={(e) => setSchForm({ ...schForm, classId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  <option value="">-- Pilih Kelas --</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Ruangan</label>
                <input value={schForm.room} onChange={(e) => setSchForm({ ...schForm, room: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setSchModal(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">Batal</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#0E294B] text-white font-semibold">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Delete Confirmation Modals */}
      {confirmDeleteCls && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Konfirmasi Hapus Kelas</h3>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              Hapus data kelas <strong>{confirmDeleteCls.name}</strong> secara permanen?
            </p>
            <div className="mt-5 flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setConfirmDeleteCls(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await deleteItem('classes', confirmDeleteCls.id, `Menghapus kelas ${confirmDeleteCls.name}`);
                    pushToast(`Kelas ${confirmDeleteCls.name} berhasil dihapus.`);
                    setConfirmDeleteCls(null);
                  } catch {
                    pushToast('Anda tidak memiliki izin menghapus kelas ini.', 'error');
                  }
                }}
                className="px-4 py-2 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700"
              >
                Hapus Kelas
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmDeleteSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Konfirmasi Hapus Mapel</h3>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              Hapus mata pelajaran <strong>{confirmDeleteSub.name}</strong> ({confirmDeleteSub.className}) secara permanen?
            </p>
            <div className="mt-5 flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setConfirmDeleteSub(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await deleteItem('subjects', confirmDeleteSub.id, `Menghapus mapel ${confirmDeleteSub.name}`);
                    pushToast(`Mata pelajaran ${confirmDeleteSub.name} dihapus.`);
                    setConfirmDeleteSub(null);
                  } catch {
                    pushToast('Anda tidak memiliki izin menghapus mata pelajaran ini.', 'error');
                  }
                }}
                className="px-4 py-2 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700"
              >
                Hapus Mapel
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmDeleteSch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Konfirmasi Hapus Jadwal</h3>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              Hapus jadwal <strong>{confirmDeleteSch.day} · {confirmDeleteSch.subjectName}</strong>?
            </p>
            <div className="mt-5 flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setConfirmDeleteSch(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await deleteItem('schedules', confirmDeleteSch.id, `Menghapus jadwal ${confirmDeleteSch.day}`);
                    pushToast('Jadwal berhasil dihapus.');
                    setConfirmDeleteSch(null);
                  } catch {
                    pushToast('Anda tidak memiliki izin menghapus jadwal ini.', 'error');
                  }
                }}
                className="px-4 py-2 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700"
              >
                Hapus Jadwal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
