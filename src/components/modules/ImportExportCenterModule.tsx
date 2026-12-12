import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Download,
  FileSpreadsheet,
  FileText,
  Upload,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { useData } from '../../context/DataContext.tsx';
import {
  downloadGradeImportTemplate,
  downloadStudentImportTemplate,
  exportTableToPDF,
  exportToCSV,
  exportToExcel,
  formatTimestamp,
  todayISO,
} from '../../lib/utils.ts';

export const ImportExportCenterModule: React.FC = () => {
  const {
    students,
    classes,
    subjects,
    grades,
    attendance,
    lessonJournals,
    teachingModules,
    activeSchoolYear,
    importExportHistories,
    recordImportExport,
    pushToast,
  } = useData();

  const [filterClassId, setFilterClassId] = useState('all');
  const [filterSubjectId, setFilterSubjectId] = useState('all');
  const [filterSemester, setFilterSemester] = useState<'all' | 'Ganjil' | 'Genap'>('all');

  const sortedHistories = useMemo(() => {
    return [...importExportHistories].reverse();
  }, [importExportHistories]);

  const filteredStudents = useMemo(() => {
    return students.filter((s) => filterClassId === 'all' || s.classId === filterClassId);
  }, [students, filterClassId]);

  const filteredGrades = useMemo(() => {
    return grades.filter((g) => {
      const mClass = filterClassId === 'all' || g.classId === filterClassId;
      const mSub = filterSubjectId === 'all' || g.subjectId === filterSubjectId;
      const mSem = filterSemester === 'all' || g.semester === filterSemester;
      return mClass && mSub && mSem;
    });
  }, [grades, filterClassId, filterSubjectId, filterSemester]);

  const filteredAttendance = useMemo(() => {
    return attendance.filter((a) => {
      const mClass = filterClassId === 'all' || a.classId === filterClassId;
      const mSub = filterSubjectId === 'all' || a.subjectId === filterSubjectId;
      const mSem = filterSemester === 'all' || a.semester === filterSemester;
      return mClass && mSub && mSem;
    });
  }, [attendance, filterClassId, filterSubjectId, filterSemester]);

  const exportStudentsBatch = async (fmt: 'xlsx' | 'csv' | 'pdf') => {
    const classLabel =
      filterClassId === 'all'
        ? 'Semua_Kelas'
        : (classes.find((c) => c.id === filterClassId)?.name || 'Kelas').replace(/\s+/g, '_');
    const fileName = `Export_Siswa_${classLabel}_${todayISO()}`;
    const rows = filteredStudents.map((s, idx) => ({
      No: idx + 1,
      NIS: s.nis,
      NISN: s.nisn,
      'Nama Lengkap': s.fullName,
      'L/P': s.gender,
      Kelas: s.className || '',
      'Tahun Ajaran': s.schoolYearName || '',
      Status: s.status,
      'Orang Tua': s.parentName || '',
      Telepon: s.parentPhone || '',
    }));

    if (fmt === 'xlsx') exportToExcel(rows, 'Data_Siswa', `${fileName}.xlsx`);
    else if (fmt === 'csv') exportToCSV(rows, `${fileName}.csv`);
    else {
      exportTableToPDF(
        'Rekap Data Siswa SMAN 1 Cilamaya',
        `Filter: ${classLabel} (${filteredStudents.length} siswa)`,
        ['NIS', 'NISN', 'Nama Lengkap', 'L/P', 'Kelas', 'Status'],
        filteredStudents.map((s) => [s.nis, s.nisn, s.fullName, s.gender, s.className || '-', s.status]),
        `${fileName}.pdf`
      );
    }

    await recordImportExport({
      direction: 'export',
      module: 'Pusat Export Siswa',
      fileName: `${fileName}.${fmt}`,
      format: fmt.toUpperCase(),
      totalRows: filteredStudents.length,
      successCount: filteredStudents.length,
      failCount: 0,
    });
    pushToast(`Export ${filteredStudents.length} data siswa (${fmt.toUpperCase()}) berhasil.`);
  };

  const exportGradesBatch = async (fmt: 'xlsx' | 'csv' | 'pdf') => {
    const fileName = `Export_Nilai_${activeSchoolYear?.name?.replace(/\//g, '-') || 'TA'}_${todayISO()}`;
    const rows = filteredGrades.map((g, idx) => ({
      No: idx + 1,
      NIS: g.studentNis || '',
      'Nama Siswa': g.studentName || '',
      Kelas: g.className || '',
      Mapel: g.subjectName || '',
      Asesmen: g.assessmentTitle || '',
      Jenis: g.assessmentType || '',
      Nilai: g.score,
      Predikat: g.predicate || '',
      Semester: g.semester,
    }));

    if (fmt === 'xlsx') exportToExcel(rows, 'Rekap_Nilai', `${fileName}.xlsx`);
    else if (fmt === 'csv') exportToCSV(rows, `${fileName}.csv`);
    else {
      exportTableToPDF(
        'Rekapitulasi Nilai Siswa',
        `Total ${filteredGrades.length} Data Nilai`,
        ['NIS', 'Nama Siswa', 'Kelas', 'Mapel', 'Asesmen', 'Nilai', 'Predikat'],
        filteredGrades.map((g) => [
          g.studentNis || '-',
          g.studentName || '-',
          g.className || '-',
          g.subjectName || '-',
          g.assessmentTitle || '-',
          g.score,
          g.predicate || '-',
        ]),
        `${fileName}.pdf`
      );
    }

    await recordImportExport({
      direction: 'export',
      module: 'Pusat Export Nilai',
      fileName: `${fileName}.${fmt}`,
      format: fmt.toUpperCase(),
      totalRows: filteredGrades.length,
      successCount: filteredGrades.length,
      failCount: 0,
    });
    pushToast(`Export ${filteredGrades.length} nilai (${fmt.toUpperCase()}) berhasil.`);
  };

  const exportAttendanceBatch = async (fmt: 'xlsx' | 'pdf') => {
    const fileName = `Export_Absensi_${todayISO()}`;
    if (fmt === 'xlsx') {
      exportToExcel(
        filteredAttendance.map((a, idx) => ({
          No: idx + 1,
          Tanggal: a.date,
          NIS: a.studentNis || '',
          'Nama Siswa': a.studentName || '',
          Kelas: a.className || '',
          Mapel: a.subjectName || '',
          Status: a.status,
          Keterangan: a.notes || '',
        })),
        'Absensi',
        `${fileName}.xlsx`
      );
    } else {
      exportTableToPDF(
        'Rekap Absensi Siswa',
        `Total ${filteredAttendance.length} Catatan`,
        ['Tanggal', 'NIS', 'Nama', 'Kelas', 'Status', 'Keterangan'],
        filteredAttendance.map((a) => [
          a.date,
          a.studentNis || '-',
          a.studentName || '-',
          a.className || '-',
          a.status,
          a.notes || '-',
        ]),
        `${fileName}.pdf`
      );
    }
    await recordImportExport({
      direction: 'export',
      module: 'Pusat Export Absensi',
      fileName: `${fileName}.${fmt}`,
      format: fmt.toUpperCase(),
      totalRows: filteredAttendance.length,
      successCount: filteredAttendance.length,
      failCount: 0,
    });
    pushToast(`Export ${filteredAttendance.length} catatan absensi berhasil.`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          Pusat Import & Export Terintegrasi
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Unduh template resmi, lakukan export massal dengan filter presisi, dan pantau seluruh riwayat transaksi data.
        </p>
      </div>

      {/* Unified Filter Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Filter Kelas</label>
          <select
            value={filterClassId}
            onChange={(e) => setFilterClassId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          >
            <option value="all">Semua Kelas</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Filter Mata Pelajaran</label>
          <select
            value={filterSubjectId}
            onChange={(e) => setFilterSubjectId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          >
            <option value="all">Semua Mata Pelajaran</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.className})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Filter Semester</label>
          <select
            value={filterSemester}
            onChange={(e) => setFilterSemester(e.target.value as 'all' | 'Ganjil' | 'Genap')}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          >
            <option value="all">Semua Semester</option>
            <option value="Ganjil">Ganjil</option>
            <option value="Genap">Genap</option>
          </select>
        </div>
      </div>

      {/* Templates & Export Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Template Import Resmi</h3>
          </div>
          <p className="text-xs text-slate-500">
            Format Excel standar untuk validasi otomatis sebelum masuk ke database pusat.
          </p>
          <div className="space-y-2 pt-1">
            <button
              onClick={downloadStudentImportTemplate}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <span>Template Data Siswa</span>
              <Download className="w-3.5 h-3.5 text-blue-600" />
            </button>
            <button
              onClick={downloadGradeImportTemplate}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <span>Template Nilai Siswa</span>
              <Download className="w-3.5 h-3.5 text-blue-600" />
            </button>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Export Data Siswa</h3>
          <p className="text-xs text-slate-500 tabular-nums">
            Terpilih: <strong>{filteredStudents.length}</strong> siswa
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              onClick={() => exportStudentsBatch('xlsx')}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium"
            >
              Excel
            </button>
            <button
              onClick={() => exportStudentsBatch('csv')}
              className="px-3 py-1.5 rounded-lg bg-slate-700 text-white text-xs font-medium"
            >
              CSV
            </button>
            <button
              onClick={() => exportStudentsBatch('pdf')}
              className="px-3 py-1.5 rounded-lg bg-[#0E294B] text-white text-xs font-medium"
            >
              PDF
            </button>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Export Data Nilai</h3>
          <p className="text-xs text-slate-500 tabular-nums">
            Terpilih: <strong>{filteredGrades.length}</strong> entri nilai
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              onClick={() => exportGradesBatch('xlsx')}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium"
            >
              Excel
            </button>
            <button
              onClick={() => exportGradesBatch('csv')}
              className="px-3 py-1.5 rounded-lg bg-slate-700 text-white text-xs font-medium"
            >
              CSV
            </button>
            <button
              onClick={() => exportGradesBatch('pdf')}
              className="px-3 py-1.5 rounded-lg bg-[#0E294B] text-white text-xs font-medium"
            >
              PDF
            </button>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Export Absensi & Jurnal</h3>
          <p className="text-xs text-slate-500 tabular-nums">
            Absensi: <strong>{filteredAttendance.length}</strong> · Jurnal: <strong>{lessonJournals.length}</strong> · Modul: <strong>{teachingModules.length}</strong>
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              onClick={() => exportAttendanceBatch('xlsx')}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium"
            >
              Absensi Excel
            </button>
            <button
              onClick={() => exportAttendanceBatch('pdf')}
              className="px-3 py-1.5 rounded-lg bg-[#0E294B] text-white text-xs font-medium"
            >
              Absensi PDF
            </button>
          </div>
        </div>
      </div>

      {/* History Log */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Riwayat Import & Export Terbaru
            </h3>
          </div>
          <span className="text-xs text-slate-500 tabular-nums">{sortedHistories.length} catatan</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3 font-semibold">Waktu</th>
                <th className="px-4 py-3 font-semibold">Arah</th>
                <th className="px-4 py-3 font-semibold">Modul</th>
                <th className="px-4 py-3 font-semibold">Nama Berkas</th>
                <th className="px-4 py-3 font-semibold">Format</th>
                <th className="px-4 py-3 font-semibold text-right">Berhasil / Gagal</th>
                <th className="px-4 py-3 font-semibold">Oleh</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {sortedHistories.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Belum ada riwayat import atau export tercatat.
                  </td>
                </tr>
              ) : (
                sortedHistories.slice(0, 50).map((h) => (
                  <tr key={h.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">
                      {formatTimestamp(h.createdAt)}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          h.direction === 'import' ? 'text-blue-600' : 'text-emerald-600'
                        }`}
                      >
                        {h.direction === 'import' ? (
                          <Upload className="w-3.5 h-3.5" />
                        ) : (
                          <FileText className="w-3.5 h-3.5" />
                        )}
                        {h.direction === 'import' ? 'Import' : 'Export'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-800 dark:text-slate-200">
                      {h.module}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300 max-w-xs truncate">
                      {h.fileName}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{h.format}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      <span className="inline-flex items-center gap-1 text-emerald-600 mr-2">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {h.successCount ?? h.totalRows ?? 0}
                      </span>
                      {(h.failCount ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-1 text-red-600">
                          <XCircle className="w-3.5 h-3.5" />
                          {h.failCount}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-slate-500">{h.actorName || '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
