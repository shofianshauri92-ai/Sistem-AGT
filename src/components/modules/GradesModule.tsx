import React, { useMemo, useState } from 'react';
import {
  Plus,
  Save,
  Trash2,
  Download,
  Upload,
  TrendingUp,
  X,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { useData } from '../../context/DataContext.tsx';
import { clampStr } from '../../lib/firebase.ts';
import {
  computePredicate,
  downloadGradeImportTemplate,
  exportTableToPDF,
  exportToCSV,
  exportToExcel,
  generateCompetencyDesc,
  parseSpreadsheetFile,
  todayISO,
} from '../../lib/utils.ts';
import type { AssessmentType } from '../../types/index.ts';

const ASSESSMENT_TYPES: AssessmentType[] = [
  'Tugas',
  'Kuis',
  'Ulangan Harian',
  'Penilaian Harian',
  'Praktik',
  'Proyek',
  'PTS',
  'PAS',
  'Sumatif',
  'Formatif',
];

interface GradeImportPreview {
  rowNum: number;
  nis: string;
  nisn: string;
  studentName: string;
  className: string;
  score: number;
  note: string;
  studentId: string;
  existingGradeId?: string;
  errors: string[];
}

export const GradesModule: React.FC = () => {
  const {
    classes,
    subjects,
    students,
    assessments,
    grades,
    activeSchoolYear,
    createItem,
    updateItem,
    deleteItem,
    recordImportExport,
    pushToast,
  } = useData();

  const [selectedClassId, setSelectedClassId] = useState(classes[0]?.id || '');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [selectedAssessmentId, setSelectedAssessmentId] = useState('');
  const [showRanking, setShowRanking] = useState(true);

  const [asmModalOpen, setAsmModalOpen] = useState(false);
  const [asmForm, setAsmForm] = useState({
    title: '',
    type: 'Ulangan Harian' as AssessmentType,
    subjectId: '',
    classId: '',
    weight: 25,
    maxScore: 100,
    kkm: 75,
    date: todayISO(),
  });

  const [draftScores, setDraftScores] = useState<Record<string, string>>({});
  const [savingGrades, setSavingGrades] = useState(false);

  // Import state
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importFileName, setImportFileName] = useState('');
  const [importRows, setImportRows] = useState<GradeImportPreview[]>([]);
  const [importMode, setImportMode] = useState<'add_new' | 'update_matching'>('add_new');
  const [importResult, setImportResult] = useState<{ success: number; failed: number } | null>(null);

  const activeClassId = selectedClassId || classes[0]?.id || '';
  const classSubjects = useMemo(
    () => subjects.filter((s) => !activeClassId || s.classId === activeClassId),
    [subjects, activeClassId]
  );

  const activeSubjectId = selectedSubjectId || classSubjects[0]?.id || '';
  const filteredAssessments = useMemo(
    () =>
      assessments.filter(
        (a) =>
          (!activeClassId || a.classId === activeClassId) &&
          (!activeSubjectId || a.subjectId === activeSubjectId)
      ),
    [assessments, activeClassId, activeSubjectId]
  );

  const activeAssessment =
    filteredAssessments.find((a) => a.id === selectedAssessmentId) || filteredAssessments[0];

  const classStudents = useMemo(
    () => students.filter((s) => s.classId === activeClassId && s.status === 'aktif'),
    [students, activeClassId]
  );

  // Weighted Final Score per student in active subject & class
  const studentFinalSummary = useMemo(() => {
    const rows = classStudents.map((st) => {
      const stuGrades = grades.filter(
        (g) => g.studentId === st.id && g.subjectId === activeSubjectId
      );
      let weightedSum = 0;
      let totalWeight = 0;
      stuGrades.forEach((g) => {
        const asm = assessments.find((a) => a.id === g.assessmentId);
        const w = asm?.weight ?? 10;
        const maxS = asm?.maxScore || 100;
        const normalized = (Number(g.score) / maxS) * 100;
        weightedSum += normalized * w;
        totalWeight += w;
      });
      const finalScore = totalWeight > 0 ? weightedSum / totalWeight : 0;
      const kkm = activeAssessment?.kkm ?? 75;
      const predicate = totalWeight > 0 ? computePredicate(finalScore, kkm) : '-';
      return {
        student: st,
        finalScore: Number(finalScore.toFixed(1)),
        predicate,
        count: stuGrades.length,
        tuntas: finalScore >= kkm,
      };
    });

    if (showRanking) {
      return [...rows].sort((a, b) => b.finalScore - a.finalScore);
    }
    return rows;
  }, [classStudents, grades, assessments, activeSubjectId, activeAssessment, showRanking]);

  const analysisStats = useMemo(() => {
    const valid = studentFinalSummary.filter((r) => r.count > 0);
    if (valid.length === 0) return { avg: 0, max: 0, min: 0, passPct: 0 };
    const scores = valid.map((r) => r.finalScore);
    const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
    const passCount = valid.filter((r) => r.tuntas).length;
    return {
      avg: Number(avg.toFixed(1)),
      max: Math.max(...scores),
      min: Math.min(...scores),
      passPct: Math.round((passCount / valid.length) * 100),
    };
  }, [studentFinalSummary]);

  const handleCreateAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!asmForm.title.trim()) {
      pushToast('Judul asesmen wajib diisi.', 'error');
      return;
    }
    const cls = classes.find((c) => c.id === (asmForm.classId || activeClassId));
    const sub = subjects.find((s) => s.id === (asmForm.subjectId || activeSubjectId));
    if (!cls || !sub) {
      pushToast('Pilih kelas dan mata pelajaran terlebih dahulu.', 'error');
      return;
    }

    try {
      const id = await createItem(
        'assessments',
        {
          title: clampStr(asmForm.title, 180),
          type: asmForm.type,
          subjectId: sub.id,
          subjectName: clampStr(sub.name, 150),
          classId: cls.id,
          className: clampStr(cls.name, 60),
          weight: Math.max(0, Math.min(100, Number(asmForm.weight) || 20)),
          maxScore: Math.max(1, Math.min(1000, Number(asmForm.maxScore) || 100)),
          kkm: Math.max(0, Math.min(100, Number(asmForm.kkm) || 75)),
          date: clampStr(asmForm.date, 20),
          schoolYearId: cls.schoolYearId || activeSchoolYear?.id || 'default_sy',
          semester: activeSchoolYear?.semester || 'Ganjil',
        },
        'asm',
        `Membuat asesmen ${asmForm.title}`
      );
      setSelectedAssessmentId(id);
      setAsmModalOpen(false);
      pushToast('Asesmen baru berhasil dibuat.');
    } catch {
      pushToast('Gagal membuat asesmen baru.', 'error');
    }
  };

  const handleSaveMassGrades = async () => {
    if (!activeAssessment) {
      pushToast('Buat atau pilih asesmen terlebih dahulu.', 'error');
      return;
    }
    setSavingGrades(true);
    try {
      let savedCount = 0;
      for (const st of classStudents) {
        const existing = grades.find(
          (g) => g.assessmentId === activeAssessment.id && g.studentId === st.id
        );
        const rawInput = draftScores[st.id];
        if (rawInput === undefined || rawInput === '') continue;
        const num = Number(rawInput);
        if (Number.isNaN(num) || num < 0 || num > (activeAssessment.maxScore || 100)) {
          continue;
        }
        const kkm = activeAssessment.kkm ?? 75;
        const normalized = (num / (activeAssessment.maxScore || 100)) * 100;
        const predicate = computePredicate(normalized, kkm);
        const desc = generateCompetencyDesc(activeAssessment.subjectName || '', normalized, kkm);

        if (existing) {
          await updateItem(
            'grades',
            existing.id,
            {
              score: num,
              predicate,
              competencyDesc: clampStr(desc, 500),
              historyNote: clampStr(
                `Diubah dari ${existing.score} menjadi ${num} (${todayISO()})`,
                500
              ),
            },
            `Mengubah nilai ${st.fullName} menjadi ${num}`
          );
        } else {
          await createItem(
            'grades',
            {
              assessmentId: activeAssessment.id,
              assessmentTitle: clampStr(activeAssessment.title, 180),
              assessmentType: clampStr(activeAssessment.type, 60),
              studentId: st.id,
              studentName: clampStr(st.fullName, 160),
              studentNis: clampStr(st.nis, 40),
              classId: activeAssessment.classId,
              className: clampStr(activeAssessment.className || '', 60),
              subjectId: activeAssessment.subjectId,
              subjectName: clampStr(activeAssessment.subjectName || '', 150),
              score: num,
              predicate,
              competencyDesc: clampStr(desc, 500),
              historyNote: clampStr(`Input nilai awal ${num} (${todayISO()})`, 500),
              schoolYearId: activeAssessment.schoolYearId,
              semester: activeAssessment.semester,
            },
            'grd'
          );
        }
        savedCount++;
      }
      setDraftScores({});
      pushToast(`${savedCount} nilai siswa berhasil disimpan ke database pusat.`);
    } catch {
      pushToast('Gagal menyimpan sebagian atau seluruh nilai siswa.', 'error');
    } finally {
      setSavingGrades(false);
    }
  };

  const handleExportGrades = async (format: 'xlsx' | 'csv' | 'pdf') => {
    const clsName = classes.find((c) => c.id === activeClassId)?.name || 'Kelas';
    const subName = subjects.find((s) => s.id === activeSubjectId)?.name || 'Mapel';
    const fileName = `Rekap_Nilai_${clsName}_${subName}`.replace(/\s+/g, '_');

    const rows = studentFinalSummary.map((r, idx) => ({
      Peringkat: idx + 1,
      NIS: r.student.nis,
      'Nama Siswa': r.student.fullName,
      'Jumlah Asesmen': r.count,
      'Nilai Akhir': r.finalScore,
      Predikat: r.predicate,
      Ketuntasan: r.tuntas ? 'Tuntas' : 'Belum Tuntas',
    }));

    if (format === 'xlsx') exportToExcel(rows, 'Nilai_Siswa', `${fileName}.xlsx`);
    else if (format === 'csv') exportToCSV(rows, `${fileName}.csv`);
    else {
      exportTableToPDF(
        `Rekap Nilai ${subName} — Kelas ${clsName}`,
        `Rata-rata: ${analysisStats.avg} · Ketuntasan: ${analysisStats.passPct}%`,
        ['No', 'NIS', 'Nama Siswa', 'Nilai Akhir', 'Predikat', 'Ketuntasan'],
        studentFinalSummary.map((r, i) => [
          i + 1,
          r.student.nis,
          r.student.fullName,
          r.finalScore,
          r.predicate,
          r.tuntas ? 'Tuntas' : 'Remedial',
        ]),
        `${fileName}.pdf`
      );
    }

    await recordImportExport({
      direction: 'export',
      module: 'Penilaian Siswa',
      fileName: `${fileName}.${format}`,
      format: format.toUpperCase(),
      totalRows: rows.length,
      successCount: rows.length,
      failCount: 0,
      mode: 'class_subject',
    });
    pushToast(`Export ${format.toUpperCase()} nilai berhasil diunduh.`);
  };

  const handleGradeFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!activeAssessment) {
      pushToast('Pilih atau buat asesmen tujuan sebelum mengimpor nilai.', 'error');
      return;
    }
    setImportFileName(file.name);
    setImportResult(null);

    try {
      const rawRows = await parseSpreadsheetFile(file);
      const maxScore = activeAssessment.maxScore || 100;
      const seenStudentIds = new Set<string>();

      const validated: GradeImportPreview[] = rawRows.map((r, idx) => {
        const nis = String(r['NIS'] || r['nis'] || '').trim();
        const nisn = String(r['NISN'] || r['nisn'] || '').trim();
        const studentName = String(r['Nama Siswa'] || r['Nama'] || '').trim();
        const className = String(r['Kelas'] || '').trim();
        const score = Number(r['Nilai'] ?? r['score']);
        const note = String(r['Catatan'] || '').trim();

        const errors: string[] = [];
        const matchedStudent = students.find(
          (s) => (nis && s.nis === nis) || (nisn && s.nisn === nisn)
        );
        if (!matchedStudent) {
          errors.push('NIS/NISN tidak ditemukan');
        } else {
          if (
            studentName &&
            matchedStudent.fullName.toLowerCase() !== studentName.toLowerCase()
          ) {
            errors.push(`Nama tidak cocok (DB: ${matchedStudent.fullName})`);
          }
          if (
            className &&
            (matchedStudent.className || '').toLowerCase() !== className.toLowerCase()
          ) {
            errors.push(`Kelas tidak sesuai (DB: ${matchedStudent.className})`);
          }
          if (matchedStudent.classId !== activeAssessment.classId) {
            errors.push('Siswa bukan dari kelas asesmen ini');
          }
          if (seenStudentIds.has(matchedStudent.id)) {
            errors.push('Duplikasi siswa di dalam file');
          }
          seenStudentIds.add(matchedStudent.id);
        }

        if (Number.isNaN(score) || score < 0 || score > maxScore) {
          errors.push(`Nilai harus 0–${maxScore}`);
        }

        const existingGrade = matchedStudent
          ? grades.find(
              (g) => g.assessmentId === activeAssessment.id && g.studentId === matchedStudent.id
            )
          : undefined;

        return {
          rowNum: idx + 2,
          nis,
          nisn,
          studentName,
          className,
          score: Number.isNaN(score) ? 0 : score,
          note,
          studentId: matchedStudent?.id || '',
          existingGradeId: existingGrade?.id,
          errors,
        };
      });

      setImportRows(validated);
      setImportModalOpen(true);
    } catch {
      pushToast('Gagal membaca file import nilai.', 'error');
    }
    e.target.value = '';
  };

  const handleConfirmGradeImport = async () => {
    if (!activeAssessment) return;
    let success = 0;
    let failed = 0;
    const kkm = activeAssessment.kkm ?? 75;

    for (const row of importRows) {
      if (row.errors.length > 0 || !row.studentId) {
        failed++;
        continue;
      }
      const normalized = (row.score / (activeAssessment.maxScore || 100)) * 100;
      const predicate = computePredicate(normalized, kkm);
      const desc =
        row.note ||
        generateCompetencyDesc(activeAssessment.subjectName || '', normalized, kkm);

      try {
        if (row.existingGradeId) {
          if (importMode === 'update_matching') {
            await updateItem('grades', row.existingGradeId, {
              score: row.score,
              predicate,
              competencyDesc: clampStr(desc, 500),
              historyNote: `Diperbarui via Import (${todayISO()})`,
            });
            success++;
          } else {
            failed++;
          }
        } else {
          await createItem('grades', {
            assessmentId: activeAssessment.id,
            assessmentTitle: clampStr(activeAssessment.title, 180),
            assessmentType: clampStr(activeAssessment.type, 60),
            studentId: row.studentId,
            studentName: clampStr(row.studentName, 160),
            studentNis: clampStr(row.nis, 40),
            classId: activeAssessment.classId,
            className: clampStr(activeAssessment.className || '', 60),
            subjectId: activeAssessment.subjectId,
            subjectName: clampStr(activeAssessment.subjectName || '', 150),
            score: row.score,
            predicate,
            competencyDesc: clampStr(desc, 500),
            historyNote: `Import Excel/CSV (${todayISO()})`,
            schoolYearId: activeAssessment.schoolYearId,
            semester: activeAssessment.semester,
          }, 'grd');
          success++;
        }
      } catch {
        failed++;
      }
    }

    await recordImportExport({
      direction: 'import',
      module: 'Penilaian Siswa',
      fileName: importFileName,
      format: importFileName.endsWith('.csv') ? 'CSV' : 'XLSX',
      totalRows: importRows.length,
      successCount: success,
      failCount: failed,
      mode: importMode,
    });
    setImportResult({ success, failed });
    pushToast(`Import nilai selesai: ${success} berhasil, ${failed} dilewati/gagal.`);
  };

  return (
    <div className="space-y-5">
      {/* Top Filters & Actions */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <select
            value={activeClassId}
            onChange={(e) => {
              setSelectedClassId(e.target.value);
              setSelectedSubjectId('');
              setSelectedAssessmentId('');
            }}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>Kelas {c.name}</option>
            ))}
          </select>

          <select
            value={activeSubjectId}
            onChange={(e) => {
              setSelectedSubjectId(e.target.value);
              setSelectedAssessmentId('');
            }}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            {classSubjects.length === 0 && <option value="">Pilih Mapel</option>}
            {classSubjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>

          <select
            value={activeAssessment?.id || ''}
            onChange={(e) => setSelectedAssessmentId(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 max-w-xs"
          >
            {filteredAssessments.length === 0 && <option value="">Belum ada asesmen</option>}
            {filteredAssessments.map((a) => (
              <option key={a.id} value={a.id}>
                [{a.type}] {a.title} ({a.weight}%)
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            onClick={() => {
              setAsmForm({
                title: '',
                type: 'Ulangan Harian',
                subjectId: activeSubjectId,
                classId: activeClassId,
                weight: 25,
                maxScore: 100,
                kkm: 75,
                date: todayISO(),
              });
              setAsmModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0E294B] text-white font-semibold hover:bg-blue-900"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Asesmen</span>
          </button>

          <button
            onClick={downloadGradeImportTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Template</span>
          </button>

          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>Import Nilai</span>
            <input type="file" accept=".xlsx,.xls,.csv" onChange={handleGradeFilePick} className="hidden" />
          </label>

          <button
            onClick={() => handleExportGrades('xlsx')}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Excel
          </button>
          <button
            onClick={() => handleExportGrades('csv')}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            CSV
          </button>
          <button
            onClick={() => handleExportGrades('pdf')}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            PDF
          </button>
        </div>
      </div>

      {/* Analysis Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500">Rata-Rata Kelas</p>
          <p className="text-xl font-bold tabular-nums mt-1">{analysisStats.avg}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500">Nilai Tertinggi</p>
          <p className="text-xl font-bold tabular-nums mt-1 text-emerald-600">{analysisStats.max}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500">Nilai Terendah</p>
          <p className="text-xl font-bold tabular-nums mt-1 text-amber-600">{analysisStats.min}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500">Ketuntasan KKM</p>
          <p className="text-xl font-bold tabular-nums mt-1">{analysisStats.passPct}%</p>
        </div>
      </div>

      {/* Mass Grade Entry Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {activeAssessment
                ? `Input Nilai: ${activeAssessment.title} (Bobot ${activeAssessment.weight}%, KKM ${activeAssessment.kkm ?? 75})`
                : 'Belum Ada Asesmen Dipilih'}
            </h3>
            <p className="text-xs text-slate-500">
              Nilai akhir dihitung otomatis berdasarkan seluruh bobot asesmen pada mata pelajaran ini.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={showRanking}
                onChange={(e) => setShowRanking(e.target.checked)}
                className="rounded"
              />
              <span>Aktifkan Peringkat</span>
            </label>
            <button
              onClick={handleSaveMassGrades}
              disabled={savingGrades || !activeAssessment}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0E294B] text-white text-xs font-semibold hover:bg-blue-900 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{savingGrades ? 'Menyimpan...' : 'Simpan Nilai Massal'}</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
              <tr>
                {showRanking && <th className="py-3 px-4">Rank</th>}
                <th className="py-3 px-4">NIS</th>
                <th className="py-3 px-4">Nama Siswa</th>
                <th className="py-3 px-4">Skor Asesmen Ini</th>
                <th className="py-3 px-4">Nilai Akhir</th>
                <th className="py-3 px-4">Predikat</th>
                <th className="py-3 px-4">Riwayat / Capaian</th>
                <th className="py-3 px-4 text-right">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
              {studentFinalSummary.length === 0 ? (
                <tr>
                  <td colSpan={showRanking ? 8 : 7} className="py-10 text-center text-slate-500">
                    Belum ada siswa aktif di kelas ini.
                  </td>
                </tr>
              ) : (
                studentFinalSummary.map((row, idx) => {
                  const gradeRec = activeAssessment
                    ? grades.find(
                        (g) => g.assessmentId === activeAssessment.id && g.studentId === row.student.id
                      )
                    : undefined;
                  const inputVal =
                    draftScores[row.student.id] !== undefined
                      ? draftScores[row.student.id]
                      : gradeRec
                      ? String(gradeRec.score)
                      : '';
                  return (
                    <tr key={row.student.id}>
                      {showRanking && (
                        <td className="py-2.5 px-4 font-bold text-blue-600">#{idx + 1}</td>
                      )}
                      <td className="py-2.5 px-4 font-mono">{row.student.nis}</td>
                      <td className="py-2.5 px-4 font-semibold">{row.student.fullName}</td>
                      <td className="py-2.5 px-4">
                        <input
                          type="number"
                          min={0}
                          max={activeAssessment?.maxScore || 100}
                          value={inputVal}
                          disabled={!activeAssessment}
                          onChange={(e) =>
                            setDraftScores((prev) => ({
                              ...prev,
                              [row.student.id]: e.target.value,
                            }))
                          }
                          placeholder="0-100"
                          className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                        />
                      </td>
                      <td className="py-2.5 px-4 font-bold">{row.finalScore}</td>
                      <td className="py-2.5 px-4 font-bold">
                        <span className={row.tuntas ? 'text-emerald-600' : 'text-red-600'}>
                          {row.predicate}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-slate-500 max-w-xs truncate" title={gradeRec?.historyNote || gradeRec?.competencyDesc}>
                        {gradeRec?.historyNote || gradeRec?.competencyDesc || '-'}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {gradeRec && (
                          <button
                            onClick={async () => {
                              try {
                                await deleteItem('grades', gradeRec.id, `Menghapus nilai ${row.student.fullName}`);
                                pushToast('Nilai siswa dihapus.');
                              } catch {
                                pushToast('Gagal menghapus nilai siswa.', 'error');
                              }
                            }}
                            className="p-1.5 text-red-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Assessment Modal */}
      {asmModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl text-xs">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-blue-600" />
                <span>Buat Asesmen Baru</span>
              </h3>
              <button onClick={() => setAsmModalOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCreateAssessment} className="space-y-3">
              <div>
                <label className="block font-medium mb-1">Judul Asesmen *</label>
                <input required value={asmForm.title} onChange={(e) => setAsmForm({ ...asmForm, title: e.target.value })} placeholder="Ulangan Harian 1" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div>
                <label className="block font-medium mb-1">Jenis Penilaian *</label>
                <select value={asmForm.type} onChange={(e) => setAsmForm({ ...asmForm, type: e.target.value as AssessmentType })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  {ASSESSMENT_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-medium mb-1">Bobot (%)</label>
                  <input type="number" min={1} max={100} value={asmForm.weight} onChange={(e) => setAsmForm({ ...asmForm, weight: Number(e.target.value) })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block font-medium mb-1">Skor Maks</label>
                  <input type="number" min={1} max={1000} value={asmForm.maxScore} onChange={(e) => setAsmForm({ ...asmForm, maxScore: Number(e.target.value) })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block font-medium mb-1">KKM</label>
                  <input type="number" min={0} max={100} value={asmForm.kkm} onChange={(e) => setAsmForm({ ...asmForm, kkm: Number(e.target.value) })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setAsmModalOpen(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">Batal</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#0E294B] text-white font-semibold">Simpan Asesmen</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Import Grades Modal */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-4xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold">Preview & Validasi Import Nilai ({importFileName})</h3>
                <p className="text-slate-500">Target Asesmen: {activeAssessment?.title}</p>
              </div>
              <button onClick={() => setImportModalOpen(false)}><X className="w-5 h-5" /></button>
            </div>

            <div className="my-3 flex flex-wrap items-center justify-between gap-3">
              <select
                value={importMode}
                onChange={(e) => setImportMode(e.target.value as 'add_new' | 'update_matching')}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="add_new">Tambah nilai baru saja (cegah duplikasi)</option>
                <option value="update_matching">Perbarui nilai yang sudah ada</option>
              </select>
              {importResult && (
                <span className="inline-flex items-center gap-1.5 text-emerald-600 font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  {importResult.success} berhasil, {importResult.failed} gagal/dilewati
                </span>
              )}
            </div>

            <div className="flex-1 overflow-auto border border-slate-200 dark:border-slate-800 rounded-lg">
              <table className="w-full text-left">
                <thead className="bg-slate-50 dark:bg-slate-800">
                  <tr>
                    <th className="py-2 px-3">Baris</th>
                    <th className="py-2 px-3">NIS</th>
                    <th className="py-2 px-3">Nama</th>
                    <th className="py-2 px-3">Nilai</th>
                    <th className="py-2 px-3">Validasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {importRows.map((r) => (
                    <tr key={r.rowNum}>
                      <td className="py-2 px-3 font-mono">{r.rowNum}</td>
                      <td className="py-2 px-3 font-mono">{r.nis}</td>
                      <td className="py-2 px-3">{r.studentName}</td>
                      <td className="py-2 px-3 font-mono">{r.score}</td>
                      <td className="py-2 px-3">
                        {r.errors.length > 0 ? (
                          <span className="text-red-600 inline-flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            {r.errors.join(', ')}
                          </span>
                        ) : r.existingGradeId ? (
                          <span className="text-amber-600">Sudah ada nilai</span>
                        ) : (
                          <span className="text-emerald-600">Valid</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button onClick={() => setImportModalOpen(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">Tutup</button>
              <button onClick={handleConfirmGradeImport} className="px-5 py-2 rounded-lg bg-[#0E294B] text-white font-semibold">Simpan Nilai Valid</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
