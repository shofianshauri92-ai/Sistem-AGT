import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Edit2, FileText, Download, CheckSquare, Square, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useData } from '../../context/DataContext.tsx';
import { clampStr } from '../../lib/firebase.ts';
import { exportExamSheetToDocx, exportExamSheetToPDF } from '../../lib/utils.ts';
import type { BankQuestion, QuestionDifficulty, QuestionType } from '../../types/index.ts';

const Q_TYPES: QuestionType[] = ['Pilihan Ganda', 'Isian Singkat', 'Uraian', 'Benar/Salah'];
const DIFFICULTIES: QuestionDifficulty[] = ['Mudah', 'Sedang', 'Sulit'];

export const BankQuestionsModule: React.FC = () => {
  const { userProfile } = useAuth();
  const { subjects, bankQuestions, createItem, updateItem, deleteItem, recordImportExport, pushToast } = useData();

  const [filterSubject, setFilterSubject] = useState('all');
  const [filterType, setFilterType] = useState('all');
  const [filterDiff, setFilterDiff] = useState('all');

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [examTitle, setExamTitle] = useState('Penilaian Akhir Semester');
  const [examDuration, setExamDuration] = useState('90 Menit');
  const [includeKeys, setIncludeKeys] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BankQuestion | null>(null);
  const [form, setForm] = useState({
    subjectId: '',
    classLevel: 'Kelas X',
    type: 'Pilihan Ganda' as QuestionType,
    difficulty: 'Sedang' as QuestionDifficulty,
    questionText: '',
    optA: '',
    optB: '',
    optC: '',
    optD: '',
    optE: '',
    answerKey: '',
    weight: 5,
    topic: '',
  });

  const filteredQuestions = useMemo(() => {
    return bankQuestions.filter((q) => {
      if (filterSubject !== 'all' && q.subjectId !== filterSubject) return false;
      if (filterType !== 'all' && q.type !== filterType) return false;
      if (filterDiff !== 'all' && q.difficulty !== filterDiff) return false;
      return true;
    });
  }, [bankQuestions, filterSubject, filterType, filterDiff]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const sub = subjects.find((s) => s.id === (form.subjectId || subjects[0]?.id));
    if (!sub) {
      pushToast('Tambahkan mata pelajaran terlebih dahulu.', 'error');
      return;
    }

    if (!form.questionText.trim()) {
      pushToast('Teks pertanyaan wajib diisi.', 'error');
      return;
    }

    const options =
      form.type === 'Pilihan Ganda'
        ? [form.optA, form.optB, form.optC, form.optD, form.optE].filter((o) => o.trim() !== '')
        : [];

    const payload = {
      subjectId: sub.id,
      subjectName: clampStr(sub.name, 150),
      classLevel: clampStr(form.classLevel, 40),
      type: form.type,
      difficulty: form.difficulty,
      questionText: clampStr(form.questionText, 4000),
      options,
      answerKey: clampStr(form.answerKey, 2000),
      weight: Math.max(1, Math.min(100, Number(form.weight) || 5)),
      topic: clampStr(form.topic, 180),
      teacherName: clampStr(userProfile?.displayName || 'Guru', 150),
    };

    try {
      if (editing) {
        const { teacherName: _ignored, ...updatePayload } = payload;
        await updateItem('bank_questions', editing.id, updatePayload, 'Mengubah butir bank soal');
        pushToast('Soal berhasil diperbarui.');
      } else {
        await createItem('bank_questions', payload, 'qst', 'Menambahkan butir bank soal baru');
        pushToast('Soal berhasil ditambahkan ke bank soal.');
      }
      setModalOpen(false);
    } catch {
      pushToast('Gagal menyimpan butir soal.', 'error');
    }
  };

  const handleExportExam = async (fmt: 'docx' | 'pdf') => {
    const chosen =
      selectedIds.length > 0
        ? bankQuestions.filter((q) => selectedIds.includes(q.id))
        : filteredQuestions;
    if (chosen.length === 0) {
      pushToast('Pilih minimal 1 soal untuk membuat lembar ujian.', 'error');
      return;
    }
    const subName = chosen[0]?.subjectName || 'Mata Pelajaran';
    const clsLvl = chosen[0]?.classLevel || 'SMA';
    if (fmt === 'docx') {
      await exportExamSheetToDocx(examTitle, subName, clsLvl, examDuration, chosen, includeKeys);
    } else {
      exportExamSheetToPDF(examTitle, subName, clsLvl, examDuration, chosen, includeKeys);
    }
    await recordImportExport({
      direction: 'export',
      module: 'Bank Soal',
      fileName: `Lembar_Ujian_${subName}.${fmt}`,
      format: fmt.toUpperCase(),
      totalRows: chosen.length,
      successCount: chosen.length,
      failCount: 0,
      mode: 'exam_sheet',
    });
    pushToast(`Lembar ujian ${fmt.toUpperCase()} (${chosen.length} soal) berhasil diunduh.`);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <select value={filterSubject} onChange={(e) => setFilterSubject(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
            <option value="all">Semua Mapel</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name} ({s.className})</option>
            ))}
          </select>
          <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
            <option value="all">Semua Tipe</option>
            {Q_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <select value={filterDiff} onChange={(e) => setFilterDiff(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
            <option value="all">Semua Kesulitan</option>
            {DIFFICULTIES.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>

        <button
          onClick={() => {
            setEditing(null);
            setForm({
              subjectId: subjects[0]?.id || '',
              classLevel: 'Kelas X',
              type: 'Pilihan Ganda',
              difficulty: 'Sedang',
              questionText: '',
              optA: '',
              optB: '',
              optC: '',
              optD: '',
              optE: '',
              answerKey: '',
              weight: 5,
              topic: '',
            });
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0E294B] text-white text-xs font-semibold hover:bg-blue-900 self-start"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Soal</span>
        </button>
      </div>

      {/* Exam Sheet Generator */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <FileText className="w-4 h-4 text-blue-600" />
          <span className="font-bold">Pembuat Lembar Ujian ({selectedIds.length || filteredQuestions.length} soal):</span>
          <input value={examTitle} onChange={(e) => setExamTitle(e.target.value)} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" placeholder="Judul Ujian" />
          <input value={examDuration} onChange={(e) => setExamDuration(e.target.value)} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 w-28" placeholder="Waktu" />
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={includeKeys} onChange={(e) => setIncludeKeys(e.target.checked)} />
            <span>Sertakan Kunci Jawaban</span>
          </label>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => handleExportExam('docx')} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-medium hover:bg-slate-50 dark:hover:bg-slate-800">
            <Download className="w-3.5 h-3.5" />
            <span>Export Word (.docx)</span>
          </button>
          <button onClick={() => handleExportExam('pdf')} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-medium hover:bg-slate-50 dark:hover:bg-slate-800">
            <Download className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* Question List */}
      <div className="space-y-3">
        {filteredQuestions.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-xs text-slate-500">
            Belum ada soal di bank soal. Klik "Tambah Soal" untuk mulai menyusun.
          </div>
        ) : (
          filteredQuestions.map((q, idx) => {
            const isSelected = selectedIds.includes(q.id);
            return (
              <div key={q.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 text-xs">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <button onClick={() => toggleSelect(q.id)} className="mt-0.5 text-blue-600">
                      {isSelected ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4 text-slate-400" />}
                    </button>
                    <div>
                      <p className="text-[11px] text-slate-500">
                        {q.subjectName} · {q.classLevel} · {q.type} · Kesulitan {q.difficulty} · Bobot {q.weight}
                      </p>
                      <p className="text-sm font-medium text-slate-900 dark:text-white mt-1">
                        {idx + 1}. {q.questionText}
                      </p>
                      {q.options && q.options.length > 0 && (
                        <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1 text-slate-600 dark:text-slate-400">
                          {q.options.map((o, i) => (
                            <span key={i}>{String.fromCharCode(65 + i)}. {o}</span>
                          ))}
                        </div>
                      )}
                      {q.answerKey && (
                        <p className="mt-2 text-emerald-700 dark:text-emerald-400 font-medium">
                          Kunci Jawaban: {q.answerKey}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => {
                        setEditing(q);
                        setForm({
                          subjectId: q.subjectId,
                          classLevel: q.classLevel || 'Kelas X',
                          type: q.type,
                          difficulty: q.difficulty,
                          questionText: q.questionText,
                          optA: q.options?.[0] || '',
                          optB: q.options?.[1] || '',
                          optC: q.options?.[2] || '',
                          optD: q.options?.[3] || '',
                          optE: q.options?.[4] || '',
                          answerKey: q.answerKey || '',
                          weight: q.weight,
                          topic: q.topic || '',
                        });
                        setModalOpen(true);
                      }}
                      className="p-1.5 text-blue-600"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={async () => {
                        try {
                          await deleteItem('bank_questions', q.id, 'Menghapus butir soal');
                          pushToast('Butir soal dihapus.');
                        } catch {
                          pushToast('Gagal menghapus butir soal.', 'error');
                        }
                      }}
                      className="p-1.5 text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add/Edit Question Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold">{editing ? 'Edit Soal' : 'Tambah Soal Baru'}</h3>
              <button onClick={() => setModalOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSave} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Mata Pelajaran *</label>
                  <select required value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>{s.name} ({s.className})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Kelas / Tingkat</label>
                  <input value={form.classLevel} onChange={(e) => setForm({ ...form, classLevel: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium mb-1">Tipe Soal</label>
                  <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as QuestionType })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                    {Q_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Kesulitan</label>
                  <select value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value as QuestionDifficulty })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                    {DIFFICULTIES.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Bobot</label>
                  <input type="number" min={1} max={100} value={form.weight} onChange={(e) => setForm({ ...form, weight: Number(e.target.value) })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
              </div>
              <div>
                <label className="block font-medium mb-1">Pertanyaan *</label>
                <textarea required rows={3} value={form.questionText} onChange={(e) => setForm({ ...form, questionText: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              {form.type === 'Pilihan Ganda' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input placeholder="Pilihan A" value={form.optA} onChange={(e) => setForm({ ...form, optA: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                  <input placeholder="Pilihan B" value={form.optB} onChange={(e) => setForm({ ...form, optB: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                  <input placeholder="Pilihan C" value={form.optC} onChange={(e) => setForm({ ...form, optC: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                  <input placeholder="Pilihan D" value={form.optD} onChange={(e) => setForm({ ...form, optD: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                  <input placeholder="Pilihan E (opsional)" value={form.optE} onChange={(e) => setForm({ ...form, optE: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 sm:col-span-2" />
                </div>
              )}
              <div>
                <label className="block font-medium mb-1">Kunci Jawaban</label>
                <input value={form.answerKey} onChange={(e) => setForm({ ...form, answerKey: e.target.value })} placeholder="cth: A atau pembahasan singkat" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">Batal</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#0E294B] text-white font-semibold">Simpan Soal</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
