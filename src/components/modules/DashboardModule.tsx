import React, { useMemo, useState } from 'react';
import {
  Users,
  School,
  BookOpen,
  Award,
  CalendarCheck,
  FileText,
  Plus,
  Trash2,
  Sparkles,
  Calendar,
  Megaphone,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LineChart,
  Line,
  Legend,
} from 'recharts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useData } from '../../context/DataContext.tsx';
import { clampStr } from '../../lib/firebase.ts';
import { formatTimestamp } from '../../lib/utils.ts';
import type { TabId } from '../../types/index.ts';

export const DashboardModule: React.FC<{ onNavigate: (tab: TabId) => void }> = ({ onNavigate }) => {
  const { firebaseUser, userProfile, isAdmin } = useAuth();
  const {
    schoolProfile,
    students,
    classes,
    subjects,
    teachingModules,
    assessments,
    grades,
    attendance,
    schedules,
    announcements,
    activityLogs,
    lessonJournals,
    bankQuestions,
    teachingDocuments,
    activeSchoolYear,
    createItem,
    deleteItem,
    seedDemoData,
    pushToast,
  } = useData();

  const [seeding, setSeeding] = useState(false);
  const [annFormOpen, setAnnFormOpen] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [annPriority, setAnnPriority] = useState<'normal' | 'penting'>('normal');

  const attendanceRate = useMemo(() => {
    if (attendance.length === 0) return 0;
    const present = attendance.filter((a) => a.status === 'Hadir' || a.status === 'Dispensasi').length;
    return Math.round((present / attendance.length) * 100);
  }, [attendance]);

  const attendanceChartData = useMemo(() => {
    const counts = { Hadir: 0, Izin: 0, Sakit: 0, Alpa: 0, Dispensasi: 0 };
    attendance.forEach((a) => {
      if (a.status in counts) counts[a.status] += 1;
    });
    return Object.entries(counts).map(([status, jumlah]) => ({ status, jumlah }));
  }, [attendance]);

  const gradeTrendData = useMemo(() => {
    const byAssessment = new Map<string, { name: string; total: number; count: number }>();
    grades.forEach((g) => {
      const key = g.assessmentId;
      const label = (g.assessmentTitle || g.assessmentType || 'Asesmen').slice(0, 18);
      const curr = byAssessment.get(key) || { name: label, total: 0, count: 0 };
      curr.total += Number(g.score) || 0;
      curr.count += 1;
      byAssessment.set(key, curr);
    });
    return Array.from(byAssessment.values()).map((item) => ({
      name: item.name,
      rataRata: Number((item.total / item.count).toFixed(1)),
    }));
  }, [grades]);

  const studentsPerClassData = useMemo(() => {
    return classes.map((c) => {
      const inClass = students.filter((s) => s.classId === c.id && s.status === 'aktif');
      return {
        kelas: c.name,
        Laki: inClass.filter((s) => s.gender === 'L').length,
        Perempuan: inClass.filter((s) => s.gender === 'P').length,
      };
    });
  }, [classes, students]);

  const adminRecapData = useMemo(
    () => [
      { kategori: 'Modul Ajar', total: teachingModules.length },
      { kategori: 'Jurnal', total: lessonJournals.length },
      { kategori: 'Bank Soal', total: bankQuestions.length },
      { kategori: 'Arsip File', total: teachingDocuments.length },
    ],
    [teachingModules.length, lessonJournals.length, bankQuestions.length, teachingDocuments.length]
  );

  const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const todayName = dayNames[new Date().getDay()];
  const todaySchedules = useMemo(
    () => schedules.filter((s) => s.day === todayName).sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [schedules, todayName]
  );

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedDemoData();
    } catch {
      pushToast('Gagal memuat data contoh demonstrasi. Periksa izin akun Anda.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleAddAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annContent.trim()) return;
    try {
      await createItem(
        'announcements',
        {
          title: clampStr(annTitle, 200),
          content: clampStr(annContent, 3000),
          priority: annPriority,
          authorName: clampStr(userProfile?.displayName || 'Guru', 150),
        },
        'ann',
        `Menambahkan pengumuman: ${annTitle}`
      );
      setAnnTitle('');
      setAnnContent('');
      setAnnPriority('normal');
      setAnnFormOpen(false);
      pushToast('Pengumuman berhasil dipublikasikan.');
    } catch {
      pushToast('Gagal menerbitkan pengumuman.', 'error');
    }
  };

  const statCards = [
    { label: 'Total Siswa Aktif', value: students.filter((s) => s.status === 'aktif').length, icon: Users, tab: 'students' as TabId },
    { label: 'Total Kelas', value: classes.length, icon: School, tab: 'classes' as TabId },
    { label: 'Mata Pelajaran', value: subjects.length, icon: BookOpen, tab: 'classes' as TabId },
    { label: 'Modul Ajar', value: teachingModules.length, icon: FileText, tab: 'modules' as TabId },
    { label: 'Jumlah Asesmen', value: assessments.length, icon: Award, tab: 'grades' as TabId },
    { label: 'Nilai Diinput', value: grades.length, icon: Award, tab: 'grades' as TabId },
    { label: 'Kehadiran Siswa', value: `${attendanceRate}%`, icon: CalendarCheck, tab: 'attendance' as TabId },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src={schoolProfile.logoUrl}
            alt={`Logo ${schoolProfile.name}`}
            referrerPolicy="no-referrer"
            className="w-14 h-14 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
          />
          <div>
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
              {schoolProfile.name} · {schoolProfile.region}
              {schoolProfile.npsn ? ` · NPSN ${schoolProfile.npsn}` : ''}
            </p>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
              Selamat Datang, {userProfile?.displayName || 'Bapak/Ibu Guru'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {activeSchoolYear
                ? `Tahun Ajaran ${activeSchoolYear.name} · Semester ${activeSchoolYear.semester} · ${activeSchoolYear.curriculum}`
                : 'Belum ada tahun ajaran aktif — silakan atur atau muat data contoh.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isAdmin && (
            <>
              <button
                onClick={() => onNavigate('school')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-xs font-semibold hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors"
              >
                <School className="w-3.5 h-3.5" />
                <span>Edit Data Sekolah</span>
              </button>
              <button
                onClick={() => onNavigate('teachers')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Kelola Akun</span>
              </button>
            </>
          )}

          {students.length === 0 && classes.length === 0 && (
            <button
              onClick={handleSeed}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0E294B] hover:bg-blue-900 text-white text-xs font-semibold transition-colors disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4" />
              <span>{seeding ? 'Memuat Data Contoh...' : 'Muat Data Contoh Demonstrasi'}</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Metric Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              onClick={() => onNavigate(card.tab)}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 text-left hover:border-blue-500 transition-colors"
            >
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <Icon className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {card.value}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                {card.label}
              </p>
            </button>
          );
        })}
      </div>

      {/* 4 Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
            Statistik Kehadiran Siswa
          </h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={attendanceChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="status" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="jumlah" name="Jumlah Catatan" fill="#1d4ed8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
            Grafik Perkembangan Nilai Rata-Rata
          </h3>
          <div className="h-60">
            {gradeTrendData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                Belum ada data nilai yang diinput.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={gradeTrendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="rataRata" name="Rata-rata" stroke="#0E294B" strokeWidth={2.5} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
            Statistik Jumlah Siswa per Kelas
          </h3>
          <div className="h-60">
            {studentsPerClassData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                Belum ada data kelas.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={studentsPerClassData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="kelas" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Laki" name="Laki-laki" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Perempuan" name="Perempuan" fill="#60a5fa" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
            Rekapitulasi Administrasi Pembelajaran
          </h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={adminRecapData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="kategori" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="total" name="Jumlah Dokumen" fill="#0E294B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Operational Row: Schedule, Announcements, Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Jadwal & Agenda Hari Ini */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Jadwal Mengajar ({todayName})
              </h3>
            </div>
            <button
              onClick={() => onNavigate('classes')}
              className="text-xs font-medium text-blue-600 hover:underline"
            >
              Lihat Semua
            </button>
          </div>
          {todaySchedules.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              Tidak ada jadwal mengajar pada hari {todayName}.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {todaySchedules.map((sch) => (
                <div key={sch.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {sch.subjectName} · Kelas {sch.className}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {sch.room || 'Ruang Kelas'} · {sch.teacherName || 'Guru'}
                    </p>
                  </div>
                  <span className="text-xs font-mono text-slate-700 dark:text-slate-300 shrink-0">
                    {sch.startTime}–{sch.endTime}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Pengumuman Sekolah */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Pengumuman & Agenda
              </h3>
            </div>
            <button
              onClick={() => setAnnFormOpen((p) => !p)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah</span>
            </button>
          </div>

          {annFormOpen && (
            <form onSubmit={handleAddAnnouncement} className="mb-4 space-y-2.5 pb-4 border-b border-slate-200 dark:border-slate-800">
              <input
                type="text"
                required
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Judul pengumuman..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <textarea
                required
                rows={2}
                value={annContent}
                onChange={(e) => setAnnContent(e.target.value)}
                placeholder="Isi pengumuman atau agenda pembelajaran..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <div className="flex items-center justify-between gap-2">
                <select
                  value={annPriority}
                  onChange={(e) => setAnnPriority(e.target.value as 'normal' | 'penting')}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                >
                  <option value="normal">Prioritas Normal</option>
                  <option value="penting">Prioritas Penting</option>
                </select>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-[#0E294B] text-white text-xs font-medium hover:bg-blue-900"
                >
                  Terbitkan
                </button>
              </div>
            </form>
          )}

          {announcements.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">Belum ada pengumuman.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
              {announcements.map((ann) => (
                <div key={ann.id} className="py-3 flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      {ann.priority === 'penting' ? '[Penting] ' : ''}
                      {ann.title}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                      {ann.content}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {ann.authorName || 'Admin'} · {formatTimestamp(ann.createdAt)}
                    </p>
                  </div>
                  {(isAdmin || ann.ownerUid === firebaseUser?.uid) && (
                    <button
                      onClick={async () => {
                        try {
                          await deleteItem('announcements', ann.id, `Menghapus pengumuman: ${ann.title}`);
                          pushToast('Pengumuman dihapus.');
                        } catch {
                          pushToast('Anda tidak memiliki izin menghapus pengumuman ini.', 'error');
                        }
                      }}
                      className="p-1 text-slate-400 hover:text-red-600 shrink-0"
                      title="Hapus"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Aktivitas Terbaru */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <Activity className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Aktivitas Terbaru
            </h3>
          </div>
          {activityLogs.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">Belum ada catatan aktivitas.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
              {activityLogs.slice(0, 8).map((log) => (
                <div key={log.id} className="py-2.5">
                  <p className="text-xs font-medium text-slate-900 dark:text-white">
                    {log.summary}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {log.actorName || 'Pengguna'} · {log.module} · {formatTimestamp(log.createdAt)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
