import React, { useMemo, useState } from 'react';
import { Download, Printer, Award } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { useData } from '../../context/DataContext.tsx';
import {
  computePredicate,
  exportRaporToPDF,
  exportToExcel,
  generateCompetencyDesc,
} from '../../lib/utils.ts';

export const ReportsModule: React.FC = () => {
  const {
    schoolProfile,
    classes,
    students,
    subjects,
    assessments,
    grades,
    attendance,
    activeSchoolYear,
    recordImportExport,
    pushToast,
  } = useData();

  const [selectedClassId, setSelectedClassId] = useState(classes[0]?.id || '');
  const [selectedStudentId, setSelectedStudentId] = useState('');

  const activeClassId = selectedClassId || classes[0]?.id || '';
  const classStudents = useMemo(
    () => students.filter((s) => s.classId === activeClassId && s.status === 'aktif'),
    [students, activeClassId]
  );

  const selectedStudent =
    classStudents.find((s) => s.id === selectedStudentId) || classStudents[0];

  const classSubjects = useMemo(
    () => subjects.filter((s) => s.classId === activeClassId),
    [subjects, activeClassId]
  );

  const studentReportRows = useMemo(() => {
    if (!selectedStudent) return [];
    return classSubjects.map((sub) => {
      const stuGrades = grades.filter(
        (g) => g.studentId === selectedStudent.id && g.subjectId === sub.id
      );
      let wSum = 0;
      let wTotal = 0;
      stuGrades.forEach((g) => {
        const asm = assessments.find((a) => a.id === g.assessmentId);
        const w = asm?.weight ?? 10;
        const maxS = asm?.maxScore || 100;
        wSum += (Number(g.score) / maxS) * 100 * w;
        wTotal += w;
      });
      const finalScore = wTotal > 0 ? Number((wSum / wTotal).toFixed(1)) : 0;
      const kkm = 75;
      return {
        subject: sub.name,
        kkm,
        finalScore,
        predicate: wTotal > 0 ? computePredicate(finalScore, kkm) : '-',
        desc:
          wTotal > 0
            ? generateCompetencyDesc(sub.name, finalScore, kkm)
            : 'Belum ada nilai asesmen yang masuk.',
      };
    });
  }, [selectedStudent, classSubjects, grades, assessments]);

  const attendanceSummary = useMemo(() => {
    const counts = { Hadir: 0, Izin: 0, Sakit: 0, Alpa: 0, Dispensasi: 0 };
    if (!selectedStudent) return counts;
    attendance
      .filter((a) => a.studentId === selectedStudent.id)
      .forEach((a) => {
        if (a.status in counts) counts[a.status] += 1;
      });
    return counts;
  }, [attendance, selectedStudent]);

  const handleExportExcel = async () => {
    if (!selectedStudent) return;
    const rows = studentReportRows.map((r, i) => ({
      No: i + 1,
      NIS: selectedStudent.nis,
      'Nama Siswa': selectedStudent.fullName,
      'Mata Pelajaran': r.subject,
      KKM: r.kkm,
      'Nilai Akhir': r.finalScore,
      Predikat: r.predicate,
      'Capaian Kompetensi': r.desc,
    }));
    const fname = `Rapor_${selectedStudent.nis}_${selectedStudent.fullName.replace(/\s+/g, '_')}.xlsx`;
    exportToExcel(rows, 'Rapor_Siswa', fname);
    await recordImportExport({
      direction: 'export',
      module: 'Laporan Hasil Belajar',
      fileName: fname,
      format: 'XLSX',
      totalRows: rows.length,
      successCount: rows.length,
      failCount: 0,
      mode: 'student_report',
    });
    pushToast('Laporan hasil belajar Excel berhasil diunduh.');
  };

  const handleExportPdf = async () => {
    if (!selectedStudent) return;
    exportRaporToPDF(
      selectedStudent,
      activeSchoolYear,
      activeSchoolYear?.semester || 'Ganjil',
      studentReportRows,
      attendanceSummary,
      { name: schoolProfile.name, region: schoolProfile.region }
    );
    await recordImportExport({
      direction: 'export',
      module: 'Laporan Hasil Belajar',
      fileName: `Rapor_${selectedStudent.nis}.pdf`,
      format: 'PDF',
      totalRows: studentReportRows.length,
      successCount: studentReportRows.length,
      failCount: 0,
      mode: 'student_report',
    });
    pushToast('Rapor PDF berhasil diunduh.');
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <select
            value={activeClassId}
            onChange={(e) => {
              setSelectedClassId(e.target.value);
              setSelectedStudentId('');
            }}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            {classes.map((c) => <option key={c.id} value={c.id}>Kelas {c.name}</option>)}
          </select>

          <select
            value={selectedStudent?.id || ''}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            {classStudents.length === 0 && <option value="">Belum ada siswa</option>}
            {classStudents.map((s) => (
              <option key={s.id} value={s.id}>{s.fullName} ({s.nis})</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button onClick={handleExportExcel} disabled={!selectedStudent} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50">
            <Download className="w-3.5 h-3.5" /> Excel
          </button>
          <button onClick={handleExportPdf} disabled={!selectedStudent} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0E294B] text-white font-semibold hover:bg-blue-900 disabled:opacity-50">
            <Download className="w-3.5 h-3.5" /> Export Rapor PDF
          </button>
          <button onClick={() => window.print()} disabled={!selectedStudent} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50">
            <Printer className="w-3.5 h-3.5" /> Cetak Rapor
          </button>
        </div>
      </div>

      {!selectedStudent ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-xs text-slate-500">
          Pilih kelas dan siswa untuk menampilkan laporan hasil belajar.
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
          {/* Official School Header */}
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
            <div className="flex items-center gap-3.5">
              <img src={schoolProfile.logoUrl} alt={`Logo ${schoolProfile.name}`} referrerPolicy="no-referrer" className="w-12 h-12 rounded-lg object-cover" />
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  LAPORAN CAPAIAN HASIL BELAJAR SISWA
                </h3>
                <p className="text-xs text-slate-500">
                  {schoolProfile.name} · {schoolProfile.region}
                </p>
              </div>
            </div>
            <div className="text-right text-xs">
              <p className="font-semibold">{activeSchoolYear?.name || '2026/2027'}</p>
              <p className="text-slate-500">Semester {activeSchoolYear?.semester || 'Ganjil'}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 dark:bg-slate-800/40 p-4 rounded-lg">
            <div><span className="text-slate-500">Nama Siswa:</span><p className="font-bold mt-0.5">{selectedStudent.fullName}</p></div>
            <div><span className="text-slate-500">NIS / NISN:</span><p className="font-mono font-bold mt-0.5">{selectedStudent.nis} / {selectedStudent.nisn}</p></div>
            <div><span className="text-slate-500">Kelas:</span><p className="font-bold mt-0.5">{selectedStudent.className}</p></div>
            <div><span className="text-slate-500">Kehadiran:</span><p className="font-bold mt-0.5">H:{attendanceSummary.Hadir} S:{attendanceSummary.Sakit} I:{attendanceSummary.Izin} A:{attendanceSummary.Alpa}</p></div>
          </div>

          {/* Grades Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border border-slate-200 dark:border-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-3">No</th>
                  <th className="py-2.5 px-3">Mata Pelajaran</th>
                  <th className="py-2.5 px-3 text-right">KKM</th>
                  <th className="py-2.5 px-3 text-right">Nilai Akhir</th>
                  <th className="py-2.5 px-3 text-center">Predikat</th>
                  <th className="py-2.5 px-3">Deskripsi Capaian Kompetensi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {studentReportRows.map((r, i) => (
                  <tr key={r.subject}>
                    <td className="py-2.5 px-3">{i + 1}</td>
                    <td className="py-2.5 px-3 font-semibold">{r.subject}</td>
                    <td className="py-2.5 px-3 text-right">{r.kkm}</td>
                    <td className="py-2.5 px-3 text-right font-bold">{r.finalScore}</td>
                    <td className="py-2.5 px-3 text-center font-bold">{r.predicate}</td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{r.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Student Score Chart */}
          {studentReportRows.length > 0 && (
            <div className="pt-2 no-print">
              <h4 className="text-xs font-bold mb-3 flex items-center gap-1.5">
                <Award className="w-4 h-4 text-blue-600" />
                <span>Grafik Capaian Nilai per Mata Pelajaran</span>
              </h4>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={studentReportRows}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="subject" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="finalScore" name="Nilai Akhir" fill="#1d4ed8" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
