import React, { useMemo, useState } from 'react';
import { CalendarCheck, Check, Download, Printer, Save } from 'lucide-react';
import { useData } from '../../context/DataContext.tsx';
import { clampStr } from '../../lib/firebase.ts';
import { exportTableToPDF, exportToExcel, todayISO } from '../../lib/utils.ts';
import type { AttendanceStatus } from '../../types/index.ts';

const STATUS_LIST: AttendanceStatus[] = ['Hadir', 'Izin', 'Sakit', 'Alpa', 'Dispensasi'];

export const AttendanceModule: React.FC = () => {
  const {
    classes,
    subjects,
    students,
    attendance,
    activeSchoolYear,
    createItem,
    updateItem,
    recordImportExport,
    pushToast,
  } = useData();

  const [subTab, setSubTab] = useState<'input' | 'history' | 'recap'>('input');
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [selectedClassId, setSelectedClassId] = useState(classes[0]?.id || '');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [monthFilter, setMonthFilter] = useState(todayISO().slice(0, 7));

  const [draftStatuses, setDraftStatuses] = useState<Record<string, AttendanceStatus>>({});
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const activeClassId = selectedClassId || classes[0]?.id || '';
  const classStudents = useMemo(
    () => students.filter((s) => s.classId === activeClassId && s.status === 'aktif'),
    [students, activeClassId]
  );

  const classSubjects = useMemo(
    () => subjects.filter((s) => s.classId === activeClassId),
    [subjects, activeClassId]
  );

  const existingDayMap = useMemo(() => {
    const map = new Map<string, (typeof attendance)[number]>();
    attendance
      .filter(
        (a) =>
          a.date === selectedDate &&
          a.classId === activeClassId &&
          (selectedSubjectId ? a.subjectId === selectedSubjectId : true)
      )
      .forEach((a) => map.set(a.studentId, a));
    return map;
  }, [attendance, selectedDate, activeClassId, selectedSubjectId]);

  const getStudentStatus = (studentId: string): AttendanceStatus => {
    if (draftStatuses[studentId]) return draftStatuses[studentId];
    return existingDayMap.get(studentId)?.status || 'Hadir';
  };

  const getStudentNote = (studentId: string): string => {
    if (draftNotes[studentId] !== undefined) return draftNotes[studentId];
    return existingDayMap.get(studentId)?.notes || '';
  };

  const handleMarkAllPresent = () => {
    const next: Record<string, AttendanceStatus> = {};
    classStudents.forEach((s) => {
      next[s.id] = 'Hadir';
    });
    setDraftStatuses(next);
  };

  const handleSaveAttendance = async () => {
    if (!activeClassId || classStudents.length === 0) {
      pushToast('Tidak ada siswa aktif pada kelas terpilih.', 'error');
      return;
    }
    setSaving(true);
    const cls = classes.find((c) => c.id === activeClassId);
    const sub = subjects.find((s) => s.id === selectedSubjectId);

    try {
      for (const st of classStudents) {
        const status = getStudentStatus(st.id);
        const notes = clampStr(getStudentNote(st.id), 300);
        const existing = existingDayMap.get(st.id);
        if (existing) {
          await updateItem('attendance', existing.id, {
            status,
            notes,
            subjectId: sub?.id || '',
            subjectName: clampStr(sub?.name || 'Harian Kelas', 150),
          });
        } else {
          await createItem('attendance', {
            date: selectedDate,
            classId: activeClassId,
            className: clampStr(cls?.name || '', 60),
            subjectId: sub?.id || '',
            subjectName: clampStr(sub?.name || 'Harian Kelas', 150),
            studentId: st.id,
            studentName: clampStr(st.fullName, 160),
            studentNis: clampStr(st.nis, 40),
            status,
            notes,
            schoolYearId: cls?.schoolYearId || activeSchoolYear?.id || 'default_sy',
            semester: activeSchoolYear?.semester || 'Ganjil',
          }, 'att');
        }
      }
      setDraftStatuses({});
      setDraftNotes({});
      pushToast(`Absensi ${classStudents.length} siswa tanggal ${selectedDate} berhasil disimpan.`);
    } catch {
      pushToast('Gagal menyimpan absensi siswa. Silakan coba lagi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const recapRows = useMemo(() => {
    return classStudents.map((st) => {
      const records = attendance.filter(
        (a) =>
          a.studentId === st.id &&
          (subTab === 'recap' && monthFilter ? a.date.startsWith(monthFilter) : true)
      );
      const counts = { Hadir: 0, Izin: 0, Sakit: 0, Alpa: 0, Dispensasi: 0 };
      records.forEach((r) => {
        if (r.status in counts) counts[r.status] += 1;
      });
      const total = records.length;
      const pct = total > 0 ? Math.round(((counts.Hadir + counts.Dispensasi) / total) * 100) : 100;
      return {
        student: st,
        ...counts,
        total,
        pct,
      };
    });
  }, [classStudents, attendance, monthFilter, subTab]);

  const handleExportRecap = async (format: 'xlsx' | 'pdf') => {
    const clsName = classes.find((c) => c.id === activeClassId)?.name || 'Kelas';
    const fileName = `Rekap_Absensi_${clsName}_${monthFilter || 'Semester'}`;

    if (format === 'xlsx') {
      const rows = recapRows.map((r, i) => ({
        No: i + 1,
        NIS: r.student.nis,
        'Nama Siswa': r.student.fullName,
        Hadir: r.Hadir,
        Izin: r.Izin,
        Sakit: r.Sakit,
        Alpa: r.Alpa,
        Dispensasi: r.Dispensasi,
        'Total Pertemuan': r.total,
        'Persentase Hadir (%)': r.pct,
      }));
      exportToExcel(rows, 'Rekap_Absensi', `${fileName}.xlsx`);
    } else {
      exportTableToPDF(
        `Laporan Rekapitulasi Absensi — Kelas ${clsName}`,
        `Periode: ${monthFilter || 'Semua Semester'}`,
        ['No', 'NIS', 'Nama Siswa', 'Hadir', 'Izin', 'Sakit', 'Alpa', 'Disp', '% Hadir'],
        recapRows.map((r, i) => [
          i + 1,
          r.student.nis,
          r.student.fullName,
          r.Hadir,
          r.Izin,
          r.Sakit,
          r.Alpa,
          r.Dispensasi,
          `${r.pct}%`,
        ]),
        `${fileName}.pdf`
      );
    }

    await recordImportExport({
      direction: 'export',
      module: 'Absensi Siswa',
      fileName: `${fileName}.${format}`,
      format: format.toUpperCase(),
      totalRows: recapRows.length,
      successCount: recapRows.length,
      failCount: 0,
      mode: 'recap',
    });
    pushToast(`Laporan absensi ${format.toUpperCase()} berhasil diunduh.`);
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation & Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start">
          <button
            onClick={() => setSubTab('input')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
              subTab === 'input' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Input Absensi
          </button>
          <button
            onClick={() => setSubTab('history')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
              subTab === 'history' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Riwayat Kehadiran
          </button>
          <button
            onClick={() => setSubTab('recap')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
              subTab === 'recap' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Rekap & Persentase
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <select
            value={activeClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            {classes.length === 0 && <option value="">Belum ada kelas</option>}
            {classes.map((c) => (
              <option key={c.id} value={c.id}>Kelas {c.name}</option>
            ))}
          </select>

          {subTab === 'input' && (
            <>
              <select
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="">Absensi Harian Kelas</option>
                {classSubjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>

              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </>
          )}

          {subTab === 'recap' && (
            <>
              <input
                type="month"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <button
                onClick={() => setMonthFilter('')}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Satu Semester
              </button>
              <button
                onClick={() => handleExportRecap('xlsx')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
              <button
                onClick={() => handleExportRecap('pdf')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* TAB 1: DAILY INPUT */}
      {subTab === 'input' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CalendarCheck className="w-4 h-4 text-blue-600" />
              <span className="text-sm font-bold">
                Daftar Hadir Siswa ({classStudents.length} siswa)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleMarkAllPresent}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Hadir Semua</span>
              </button>
              <button
                onClick={handleSaveAttendance}
                disabled={saving || classStudents.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0E294B] text-white text-xs font-semibold hover:bg-blue-900 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Menyimpan...' : 'Simpan Absensi'}</span>
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {classStudents.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-500">
                Belum ada siswa aktif di kelas ini.
              </p>
            ) : (
              classStudents.map((st, idx) => {
                const current = getStudentStatus(st.id);
                return (
                  <div key={st.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        {idx + 1}. {st.fullName}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500">NIS {st.nis}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {STATUS_LIST.map((statusOption) => (
                        <button
                          key={statusOption}
                          type="button"
                          onClick={() =>
                            setDraftStatuses((prev) => ({ ...prev, [st.id]: statusOption }))
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                            current === statusOption
                              ? statusOption === 'Hadir'
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : statusOption === 'Alpa'
                                ? 'bg-red-600 text-white border-red-600'
                                : 'bg-blue-600 text-white border-blue-600'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {statusOption}
                        </button>
                      ))}
                      <input
                        type="text"
                        placeholder="Catatan..."
                        value={getStudentNote(st.id)}
                        onChange={(e) =>
                          setDraftNotes((prev) => ({ ...prev, [st.id]: e.target.value }))
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs w-40"
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 2: HISTORY */}
      {subTab === 'history' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Siswa</th>
                  <th className="py-3 px-4">Kelas / Mapel</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {attendance
                  .filter((a) => !activeClassId || a.classId === activeClassId)
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .slice(0, 100)
                  .map((a) => (
                    <tr key={a.id}>
                      <td className="py-2.5 px-4 font-mono">{a.date}</td>
                      <td className="py-2.5 px-4 font-medium">{a.studentName}</td>
                      <td className="py-2.5 px-4">{a.className} · {a.subjectName || 'Harian'}</td>
                      <td className="py-2.5 px-4 font-semibold">{a.status}</td>
                      <td className="py-2.5 px-4 text-slate-500">{a.notes || '-'}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: RECAP */}
      {subTab === 'recap' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4">NIS</th>
                  <th className="py-3 px-4">Nama Siswa</th>
                  <th className="py-3 px-4 text-right">Hadir</th>
                  <th className="py-3 px-4 text-right">Izin</th>
                  <th className="py-3 px-4 text-right">Sakit</th>
                  <th className="py-3 px-4 text-right">Alpa</th>
                  <th className="py-3 px-4 text-right">Dispensasi</th>
                  <th className="py-3 px-4 text-right">% Hadir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {recapRows.map((r) => (
                  <tr key={r.student.id}>
                    <td className="py-2.5 px-4 font-mono">{r.student.nis}</td>
                    <td className="py-2.5 px-4 font-medium">{r.student.fullName}</td>
                    <td className="py-2.5 px-4 text-right">{r.Hadir}</td>
                    <td className="py-2.5 px-4 text-right">{r.Izin}</td>
                    <td className="py-2.5 px-4 text-right">{r.Sakit}</td>
                    <td className="py-2.5 px-4 text-right text-red-600 font-semibold">{r.Alpa}</td>
                    <td className="py-2.5 px-4 text-right">{r.Dispensasi}</td>
                    <td className="py-2.5 px-4 text-right font-bold">{r.pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
