import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Upload,
  Download,
  Copy,
  Archive,
  Edit2,
  Trash2,
  Eye,
  Printer,
  ScanText,
  FileText,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useData } from '../../context/DataContext.tsx';
import { clampStr } from '../../lib/firebase.ts';
import {
  exportModuleToDocx,
  exportModuleToPDF,
  fileToBase64,
  parseDocxFile,
  parsePdfFile,
} from '../../lib/utils.ts';
import type { ModuleCategory, TeachingModule } from '../../types/index.ts';

const MODULE_CATEGORIES: ModuleCategory[] = [
  'Modul Ajar',
  'ATP',
  'CP',
  'TP',
  'PROTA',
  'PROMES',
  'RPP',
  'Bahan Ajar',
  'LKPD',
  'Media Pembelajaran',
  'Kisi-kisi Soal',
  'Soal Evaluasi',
  'Rubrik Penilaian',
  'Refleksi Pembelajaran',
];

function sanitizeDocxPreviewHtml(rawHtml: string): string {
  const doc = new DOMParser().parseFromString(rawHtml, 'text/html');
  doc.querySelectorAll('script, style, iframe, object, embed, link').forEach((el) => el.remove());
  doc.querySelectorAll('img').forEach((img) => {
    const src = img.getAttribute('src') || '';
    if (src.startsWith('data:') && src.length > 8000) {
      img.remove();
    }
  });
  doc.querySelectorAll('*').forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      if (attr.name.toLowerCase().startsWith('on') || attr.value.toLowerCase().includes('javascript:')) {
        el.removeAttribute(attr.name);
      }
    }
  });
  return doc.body.innerHTML.slice(0, 80000);
}

export const TeachingModulesModule: React.FC = () => {
  const { firebaseUser, userProfile, isAdmin } = useAuth();
  const {
    schoolProfile,
    teachingModules,
    subjects,
    schoolYears,
    activeSchoolYear,
    createItem,
    updateItem,
    deleteItem,
    uploadCentralizedFile,
    recordImportExport,
    pushToast,
  } = useData();

  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterYear, setFilterYear] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');

  const [editorOpen, setEditorOpen] = useState(false);
  const [previewMod, setPreviewMod] = useState<TeachingModule | null>(null);
  const [editing, setEditing] = useState<TeachingModule | null>(null);
  const [ocrLoading, setOcrLoading] = useState(false);

  const emptyForm = () => ({
    category: 'Modul Ajar' as ModuleCategory | string,
    title: '',
    schoolName: schoolProfile.name,
    teacherName: userProfile?.displayName || '',
    subjectId: subjects[0]?.id || '',
    subjectName: subjects[0]?.name || '',
    classLevel: 'Kelas X',
    fase: 'Fase E',
    semester: (activeSchoolYear?.semester || 'Ganjil') as 'Ganjil' | 'Genap',
    schoolYearId: activeSchoolYear?.id || schoolYears[0]?.id || 'default_sy',
    schoolYearName: activeSchoolYear?.name || '2026/2027',
    alokasiWaktu: '2 x 45 Menit',
    capaianPembelajaran: '',
    tujuanPembelajaran: '',
    profilPelajar: 'Beriman & Bertakwa, Bernalar Kritis, Mandiri, Gotong Royong',
    pemahamanBermakna: '',
    pertanyaanPemantik: '',
    materiPembelajaran: '',
    modelPembelajaran: 'Problem Based Learning (PBL)',
    metodePembelajaran: 'Diskusi, Tanya Jawab, Penugasan',
    kegiatanPendahuluan: '',
    kegiatanInti: '',
    kegiatanPenutup: '',
    asesmen: '',
    pengayaan: '',
    remedial: '',
    refleksi: '',
    lampiran: '',
    importedFileId: '',
    importedHtml: '',
    status: 'published' as 'draft' | 'published' | 'archived',
  });

  const [form, setForm] = useState(emptyForm);

  const filteredModules = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teachingModules.filter((m) => {
      if (filterCategory !== 'all' && m.category !== filterCategory) return false;
      if (filterYear !== 'all' && m.schoolYearId !== filterYear) return false;
      if (filterStatus !== 'all' && m.status !== filterStatus) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        (m.subjectName || '').toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
      );
    });
  }, [teachingModules, search, filterCategory, filterYear, filterStatus]);

  const applyTemplate = () => {
    setForm((prev) => ({
      ...prev,
      title: prev.title || `Template ${prev.category} — ${prev.subjectName || 'Mata Pelajaran'}`,
      capaianPembelajaran: 'Peserta didik mampu memahami konsep utama serta menerapkannya dalam pemecahan masalah nyata.',
      tujuanPembelajaran: '1. Mengidentifikasi konsep inti.\n2. Menyelesaikan studi kasus kontekstual secara kolaboratif.',
      pemahamanBermakna: 'Penguasaan materi ini melatih kemampuan berpikir logis dan analitis dalam kehidupan sehari-hari.',
      pertanyaanPemantik: 'Mengapa konsep ini penting dalam menyelesaikan masalah di sekitar kita?',
      kegiatanPendahuluan: 'Salam pembuka, doa, presensi, apersepsi, serta penyampaian tujuan pembelajaran (15 menit).',
      kegiatanInti: 'Stimulasi masalah, eksplorasi mandiri/kelompok melalui LKPD, presentasi hasil, dan penguatan guru (60 menit).',
      kegiatanPenutup: 'Kesimpulan bersama, refleksi pembelajaran, umpan balik, dan informasi pertemuan berikutnya (15 menit).',
      asesmen: 'Asesmen Diagnostik (awal), Formatif (observasi & LKPD), Sumatif (tes tulis/proyek).',
      pengayaan: 'Memberikan latihan soal analisis tingkat lanjut (HOTS) bagi siswa yang melampaui KKTP.',
      remedial: 'Pendampingan ulang konsep dasar dan pemberian tugas terbimbing bagi siswa yang belum tuntas.',
      refleksi: 'Guru mengevaluasi ketercapaian tujuan dan antusiasme siswa selama proses pembelajaran.',
      lampiran: 'LKPD, Bahan Bacaan Guru & Siswa, Rubrik Penilaian.',
    }));
    pushToast('Template Kurikulum Merdeka berhasil diterapkan.');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      pushToast('Judul modul ajar wajib diisi.', 'error');
      return;
    }
    const sub = subjects.find((s) => s.id === form.subjectId);
    const sy = schoolYears.find((y) => y.id === form.schoolYearId);

    const payload = {
      category: clampStr(form.category, 60) || 'Modul Ajar',
      title: clampStr(form.title, 200),
      schoolName: clampStr(form.schoolName, 150),
      teacherName: clampStr(form.teacherName, 150),
      subjectId: clampStr(sub?.id || form.subjectId || '', 128),
      subjectName: clampStr(sub?.name || form.subjectName || '', 150),
      classLevel: clampStr(form.classLevel, 60),
      fase: clampStr(form.fase, 30),
      semester: (form.semester === 'Genap' ? 'Genap' : 'Ganjil') as 'Ganjil' | 'Genap',
      schoolYearId: clampStr(sy?.id || form.schoolYearId || 'default_sy', 128) || 'default_sy',
      schoolYearName: clampStr(sy?.name || form.schoolYearName || '2026/2027', 30),
      alokasiWaktu: clampStr(form.alokasiWaktu, 60),
      capaianPembelajaran: clampStr(form.capaianPembelajaran, 5000),
      tujuanPembelajaran: clampStr(form.tujuanPembelajaran, 5000),
      profilPelajar: clampStr(form.profilPelajar, 2000),
      pemahamanBermakna: clampStr(form.pemahamanBermakna, 3000),
      pertanyaanPemantik: clampStr(form.pertanyaanPemantik, 3000),
      materiPembelajaran: clampStr(form.materiPembelajaran, 8000),
      modelPembelajaran: clampStr(form.modelPembelajaran, 300),
      metodePembelajaran: clampStr(form.metodePembelajaran, 300),
      kegiatanPendahuluan: clampStr(form.kegiatanPendahuluan, 5000),
      kegiatanInti: clampStr(form.kegiatanInti, 8000),
      kegiatanPenutup: clampStr(form.kegiatanPenutup, 5000),
      asesmen: clampStr(form.asesmen, 5000),
      pengayaan: clampStr(form.pengayaan, 3000),
      remedial: clampStr(form.remedial, 3000),
      refleksi: clampStr(form.refleksi, 3000),
      lampiran: clampStr(form.lampiran, 5000),
      importedFileId: clampStr(form.importedFileId, 128),
      importedHtml: clampStr(form.importedHtml, 80000),
      status: (['draft', 'published', 'archived'].includes(form.status) ? form.status : 'published') as 'draft' | 'published' | 'archived',
    };

    try {
      if (editing) {
        await updateItem('teaching_modules', editing.id, payload, `Mengubah ${payload.category}: ${payload.title}`);
        pushToast('Perangkat pembelajaran berhasil diperbarui.');
      } else {
        await createItem('teaching_modules', payload, 'mod', `Membuat ${payload.category}: ${payload.title}`);
        pushToast('Perangkat pembelajaran berhasil disimpan.');
      }
      setEditorOpen(false);
    } catch {
      pushToast('Gagal menyimpan perangkat pembelajaran. Periksa izin akun atau ukuran konten.', 'error');
    }
  };

  const handleDuplicate = async (m: TeachingModule) => {
    const copyPayload = {
      ...m,
      title: clampStr(`${m.title} (Salinan)`, 200),
      status: 'draft',
    };
    delete (copyPayload as { id?: string }).id;
    delete (copyPayload as { createdAt?: unknown }).createdAt;
    delete (copyPayload as { updatedAt?: unknown }).updatedAt;
    try {
      await createItem('teaching_modules', copyPayload, 'mod', `Menduplikasi modul ${m.title}`);
      pushToast('Modul ajar berhasil diduplikasi.');
    } catch {
      pushToast('Gagal menduplikasi modul ajar.', 'error');
    }
  };

  const handleImportDocument = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';

    try {
      let extractedText = '';
      let importedHtml = '';

      if (ext === 'docx') {
        const parsed = await parseDocxFile(file);
        importedHtml = sanitizeDocxPreviewHtml(parsed.html);
        extractedText = parsed.text;
      } else if (ext === 'pdf') {
        const parsed = await parsePdfFile(file);
        extractedText = parsed.text;
        if (!extractedText && parsed.firstPageImageBase64) {
          setOcrLoading(true);
          try {
            const resp = await fetch('/api/ocr', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                base64Data: parsed.firstPageImageBase64,
                mimeType: 'image/png',
                fileName: file.name,
              }),
            });
            const data = (await resp.json()) as { text?: string; error?: string };
            if (resp.ok && data.text) {
              extractedText = data.text;
              pushToast('PDF hasil scan berhasil diekstrak menggunakan OCR.');
            } else if (data.error) {
              pushToast(data.error, 'info');
            }
          } finally {
            setOcrLoading(false);
          }
        }
      } else if (['png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
        setOcrLoading(true);
        try {
          const b64 = await fileToBase64(file);
          const resp = await fetch('/api/ocr', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ base64Data: b64, mimeType: file.type, fileName: file.name }),
          });
          const data = (await resp.json()) as { text?: string; error?: string };
          if (resp.ok && data.text) {
            extractedText = data.text;
            pushToast('Teks gambar berhasil diekstrak dengan OCR.');
          }
        } finally {
          setOcrLoading(false);
        }
      } else {
        extractedText = await file.text();
      }

      // Store uploaded file in centralized Firestore archive
      const archivedId = await uploadCentralizedFile(file, {
        title: file.name.replace(/\.[^.]+$/, ''),
        category: 'Modul Ajar',
        folder: 'Perangkat Pembelajaran',
        extractedText,
        schoolYearId: activeSchoolYear?.id,
      });

      await recordImportExport({
        direction: 'import',
        module: 'Modul Ajar',
        fileName: file.name,
        format: ext.toUpperCase(),
        totalRows: 1,
        successCount: 1,
        failCount: 0,
        mode: 'document_import',
      });

      setEditing(null);
      setForm({
        ...emptyForm(),
        title: file.name.replace(/\.[^.]+$/, ''),
        materiPembelajaran: extractedText.slice(0, 7500),
        importedFileId: archivedId,
        importedHtml,
      });
      setEditorOpen(true);
      pushToast(`Dokumen ${file.name} diimpor dan tersimpan di arsip terpusat.`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Gagal mengimpor dokumen.', 'error');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div className="flex flex-wrap items-center gap-2.5 text-xs flex-1">
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul atau mata pelajaran..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>

          <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
            <option value="all">Semua Kategori</option>
            {MODULE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>

          <select value={filterYear} onChange={(e) => setFilterYear(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
            <option value="all">Semua Tahun Ajaran</option>
            {schoolYears.map((y) => <option key={y.id} value={y.id}>{y.name} ({y.semester})</option>)}
          </select>

          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
            <option value="all">Semua Status</option>
            <option value="published">Terbit</option>
            <option value="draft">Draf</option>
            <option value="archived">Arsip</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
            {ocrLoading ? <ScanText className="w-4 h-4 animate-spin text-blue-600" /> : <Upload className="w-4 h-4" />}
            <span>{ocrLoading ? 'Memproses OCR...' : 'Import DOCX / PDF / Scan'}</span>
            <input type="file" accept=".docx,.doc,.pdf,.png,.jpg,.jpeg,.txt" onChange={handleImportDocument} className="hidden" />
          </label>

          <button
            onClick={() => {
              setEditing(null);
              setForm(emptyForm());
              setEditorOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0E294B] text-white font-semibold hover:bg-blue-900"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Perangkat</span>
          </button>
        </div>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 no-print">
        {filteredModules.length === 0 ? (
          <div className="col-span-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-xs text-slate-500">
            Belum ada modul ajar atau perangkat pembelajaran. Buat baru atau import file DOCX/PDF Anda.
          </div>
        ) : (
          filteredModules.map((mod) => (
            <div key={mod.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
              <div>
                <p className="text-[11px] font-medium text-blue-600 dark:text-blue-400">
                  {mod.category} · {mod.status === 'archived' ? 'Diarsipkan' : mod.status === 'draft' ? 'Draf' : 'Aktif'}
                </p>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-1 line-clamp-2">
                  {mod.title}
                </h3>
                <p className="text-xs text-slate-500 mt-1.5">
                  {mod.subjectName || '-'} · {mod.classLevel} ({mod.fase}) · {mod.alokasiWaktu}
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  {mod.schoolYearName} ({mod.semester}) · {mod.teacherName}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1">
                  <button onClick={() => setPreviewMod(mod)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300" title="Pratinjau">
                    <Eye className="w-4 h-4" />
                  </button>
                  {(isAdmin || mod.ownerUid === firebaseUser?.uid) && (
                    <button
                      onClick={() => {
                        setEditing(mod);
                        setForm({ ...emptyForm(), ...mod });
                        setEditorOpen(true);
                      }}
                      className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-blue-600"
                      title="Edit"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                  )}
                  <button onClick={() => handleDuplicate(mod)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300" title="Duplikasi">
                    <Copy className="w-4 h-4" />
                  </button>
                  {(isAdmin || mod.ownerUid === firebaseUser?.uid) && (
                    <>
                      <button
                        onClick={async () => {
                          try {
                            await updateItem('teaching_modules', mod.id, {
                              status: mod.status === 'archived' ? 'published' : 'archived',
                            });
                          } catch {
                            pushToast('Anda tidak memiliki izin mengubah status modul ini.', 'error');
                          }
                        }}
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-amber-600"
                        title="Arsipkan / Aktifkan"
                      >
                        <Archive className="w-4 h-4" />
                      </button>
                      <button
                        onClick={async () => {
                          try {
                            await deleteItem('teaching_modules', mod.id, `Menghapus modul ${mod.title}`);
                            pushToast('Modul ajar dihapus.');
                          } catch {
                            pushToast('Anda tidak memiliki izin menghapus modul ajar ini.', 'error');
                          }
                        }}
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-red-600"
                        title="Hapus"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button onClick={() => exportModuleToDocx(mod)} className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium">
                    DOCX
                  </button>
                  <button onClick={() => exportModuleToPDF(mod)} className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium">
                    PDF
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* 24-Component Editor Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 no-print">
          <div className="w-full max-w-4xl max-h-[92vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-blue-600" />
                <h3 className="text-base font-bold">
                  {editing ? 'Edit Perangkat Pembelajaran' : 'Susun Perangkat Pembelajaran'}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={applyTemplate} className="px-3 py-1.5 rounded-lg border border-blue-600 text-blue-600 font-medium hover:bg-blue-50 dark:hover:bg-blue-950">
                  Isi Template Standar
                </button>
                <button onClick={() => setEditorOpen(false)}><X className="w-5 h-5" /></button>
              </div>
            </div>

            <form onSubmit={handleSave} className="flex-1 overflow-y-auto mt-4 pr-1 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium mb-1">Kategori Perangkat *</label>
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                    {MODULE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-medium mb-1">Judul Dokumen / Modul *</label>
                  <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block font-medium mb-1">Identitas Sekolah</label>
                  <input value={form.schoolName} onChange={(e) => setForm({ ...form, schoolName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block font-medium mb-1">Identitas Guru</label>
                  <input value={form.teacherName} onChange={(e) => setForm({ ...form, teacherName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block font-medium mb-1">Mata Pelajaran</label>
                  <select
                    value={form.subjectId}
                    onChange={(e) => {
                      const s = subjects.find((x) => x.id === e.target.value);
                      setForm({ ...form, subjectId: e.target.value, subjectName: s?.name || '' });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="">-- Pilih / Ketik Manual --</option>
                    {subjects.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.className})</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Kelas & Fase</label>
                  <div className="grid grid-cols-2 gap-2">
                    <input value={form.classLevel} onChange={(e) => setForm({ ...form, classLevel: e.target.value })} placeholder="Kelas X" className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                    <input value={form.fase} onChange={(e) => setForm({ ...form, fase: e.target.value })} placeholder="Fase E" className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                  </div>
                </div>
                <div>
                  <label className="block font-medium mb-1">Tahun Ajaran & Semester</label>
                  <div className="grid grid-cols-2 gap-2">
                    <select value={form.schoolYearId} onChange={(e) => setForm({ ...form, schoolYearId: e.target.value })} className="px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                      {schoolYears.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
                    </select>
                    <select value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value as 'Ganjil' | 'Genap' })} className="px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                      <option value="Ganjil">Ganjil</option>
                      <option value="Genap">Genap</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-medium mb-1">Alokasi Waktu</label>
                  <input value={form.alokasiWaktu} onChange={(e) => setForm({ ...form, alokasiWaktu: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Capaian Pembelajaran (CP)</label>
                  <textarea rows={2} value={form.capaianPembelajaran} onChange={(e) => setForm({ ...form, capaianPembelajaran: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block font-medium mb-1">Tujuan Pembelajaran (TP)</label>
                  <textarea rows={2} value={form.tujuanPembelajaran} onChange={(e) => setForm({ ...form, tujuanPembelajaran: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block font-medium mb-1">Profil Pelajar Pancasila / Dimensi Lulusan</label>
                  <input value={form.profilPelajar} onChange={(e) => setForm({ ...form, profilPelajar: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block font-medium mb-1">Model & Metode Pembelajaran</label>
                  <div className="grid grid-cols-2 gap-2">
                    <input value={form.modelPembelajaran} onChange={(e) => setForm({ ...form, modelPembelajaran: e.target.value })} placeholder="Model" className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                    <input value={form.metodePembelajaran} onChange={(e) => setForm({ ...form, metodePembelajaran: e.target.value })} placeholder="Metode" className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                  </div>
                </div>
                <div>
                  <label className="block font-medium mb-1">Pemahaman Bermakna</label>
                  <textarea rows={2} value={form.pemahamanBermakna} onChange={(e) => setForm({ ...form, pemahamanBermakna: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block font-medium mb-1">Pertanyaan Pemantik</label>
                  <textarea rows={2} value={form.pertanyaanPemantik} onChange={(e) => setForm({ ...form, pertanyaanPemantik: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
              </div>

              <div>
                <label className="block font-medium mb-1">Materi Pembelajaran / Isi Dokumen</label>
                <textarea rows={4} value={form.materiPembelajaran} onChange={(e) => setForm({ ...form, materiPembelajaran: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium mb-1">Kegiatan Pendahuluan</label>
                  <textarea rows={3} value={form.kegiatanPendahuluan} onChange={(e) => setForm({ ...form, kegiatanPendahuluan: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block font-medium mb-1">Kegiatan Inti</label>
                  <textarea rows={3} value={form.kegiatanInti} onChange={(e) => setForm({ ...form, kegiatanInti: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block font-medium mb-1">Kegiatan Penutup</label>
                  <textarea rows={3} value={form.kegiatanPenutup} onChange={(e) => setForm({ ...form, kegiatanPenutup: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Asesmen</label>
                  <textarea rows={2} value={form.asesmen} onChange={(e) => setForm({ ...form, asesmen: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block font-medium mb-1">Refleksi Guru & Siswa</label>
                  <textarea rows={2} value={form.refleksi} onChange={(e) => setForm({ ...form, refleksi: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block font-medium mb-1">Pengayaan</label>
                  <textarea rows={2} value={form.pengayaan} onChange={(e) => setForm({ ...form, pengayaan: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block font-medium mb-1">Remedial</label>
                  <textarea rows={2} value={form.remedial} onChange={(e) => setForm({ ...form, remedial: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
              </div>

              <div>
                <label className="block font-medium mb-1">Lampiran</label>
                <input value={form.lampiran} onChange={(e) => setForm({ ...form, lampiran: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setEditorOpen(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">Batal</button>
                <button type="submit" className="px-5 py-2 rounded-lg bg-[#0E294B] text-white font-semibold hover:bg-blue-900">Simpan Perangkat</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewMod && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-4xl max-h-[92vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 no-print">
              <div>
                <p className="text-blue-600 font-semibold">{previewMod.category}</p>
                <h3 className="text-base font-bold">{previewMod.title}</h3>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => exportModuleToDocx(previewMod)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700">
                  <Download className="w-3.5 h-3.5" /> DOCX
                </button>
                <button onClick={() => exportModuleToPDF(previewMod)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700">
                  <Download className="w-3.5 h-3.5" /> PDF
                </button>
                <button onClick={() => window.print()} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700">
                  <Printer className="w-3.5 h-3.5" /> Cetak
                </button>
                <button onClick={() => setPreviewMod(null)}><X className="w-5 h-5" /></button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-2 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <p><strong>Sekolah:</strong> {previewMod.schoolName}</p>
                <p><strong>Guru:</strong> {previewMod.teacherName}</p>
                <p><strong>Mapel:</strong> {previewMod.subjectName}</p>
                <p><strong>Kelas / Fase:</strong> {previewMod.classLevel} / {previewMod.fase}</p>
                <p><strong>Tahun / Semester:</strong> {previewMod.schoolYearName} ({previewMod.semester})</p>
                <p><strong>Alokasi Waktu:</strong> {previewMod.alokasiWaktu}</p>
              </div>

              {previewMod.importedHtml ? (
                <div
                  className="prose prose-sm dark:prose-invert max-w-none p-4 border border-slate-200 dark:border-slate-700 rounded-lg"
                  dangerouslySetInnerHTML={{ __html: sanitizeDocxPreviewHtml(previewMod.importedHtml) }}
                />
              ) : null}

              {[
                ['Capaian Pembelajaran', previewMod.capaianPembelajaran],
                ['Tujuan Pembelajaran', previewMod.tujuanPembelajaran],
                ['Profil Pelajar Pancasila / Lulusan', previewMod.profilPelajar],
                ['Pemahaman Bermakna', previewMod.pemahamanBermakna],
                ['Pertanyaan Pemantik', previewMod.pertanyaanPemantik],
                ['Materi Pembelajaran', previewMod.materiPembelajaran],
                ['Model & Metode', `${previewMod.modelPembelajaran || '-'} · ${previewMod.metodePembelajaran || '-'}`],
                ['Pendahuluan', previewMod.kegiatanPendahuluan],
                ['Kegiatan Inti', previewMod.kegiatanInti],
                ['Penutup', previewMod.kegiatanPenutup],
                ['Asesmen', previewMod.asesmen],
                ['Pengayaan', previewMod.pengayaan],
                ['Remedial', previewMod.remedial],
                ['Refleksi', previewMod.refleksi],
                ['Lampiran', previewMod.lampiran],
              ].map(([title, val]) =>
                val ? (
                  <div key={title} className="border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    <h4 className="font-bold text-slate-900 dark:text-white mb-1">{title}</h4>
                    <p className="whitespace-pre-line text-slate-700 dark:text-slate-300 leading-relaxed">{val}</p>
                  </div>
                ) : null
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
