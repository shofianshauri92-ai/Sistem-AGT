import React, { useMemo, useState } from 'react';
import {
  FolderArchive,
  Upload,
  Search,
  Download,
  Eye,
  Edit2,
  Trash2,
  FileText,
  Folder,
  X,
  FileSpreadsheet,
  Image as ImageIcon,
  File as FileIcon,
} from 'lucide-react';
import { useData } from '../../context/DataContext.tsx';
import { clampStr } from '../../lib/firebase.ts';
import {
  formatTimestamp,
  parseDocxFile,
  parsePdfFile,
  triggerDownload,
} from '../../lib/utils.ts';
import type { TeachingDocument } from '../../types/index.ts';

const DOC_CATEGORIES = [
  'Modul Ajar',
  'RPP',
  'ATP',
  'PROTA',
  'PROMES',
  'Surat Tugas',
  'SK',
  'Dokumen Sekolah',
  'Dokumen Siswa',
  'Dokumen Guru',
  'Lainnya',
];

function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const DocumentArchiveModule: React.FC = () => {
  const {
    teachingDocuments,
    subjects,
    classes,
    activeSchoolYear,
    uploadCentralizedFile,
    downloadCentralizedFile,
    deleteCentralizedFile,
    updateItem,
    pushToast,
  } = useData();

  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('all');
  const [filterFolder, setFilterFolder] = useState('all');
  const [uploading, setUploading] = useState(false);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadMeta, setUploadMeta] = useState({
    title: '',
    category: 'Modul Ajar',
    folder: 'Administrasi Pembelajaran',
    subjectId: '',
    classId: '',
  });

  const [renameTarget, setRenameTarget] = useState<TeachingDocument | null>(null);
  const [renameForm, setRenameForm] = useState({ title: '', category: '', folder: '' });
  const [confirmDeleteDoc, setConfirmDeleteDoc] = useState<TeachingDocument | null>(null);

  const [previewDoc, setPreviewDoc] = useState<TeachingDocument | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const folders = useMemo(() => {
    const set = new Set<string>();
    teachingDocuments.forEach((d) => {
      if (d.folder) set.add(d.folder);
    });
    return Array.from(set).sort();
  }, [teachingDocuments]);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teachingDocuments.filter((d) => {
      const matchCat = filterCat === 'all' || d.category === filterCat;
      const matchFolder = filterFolder === 'all' || (d.folder || 'Umum') === filterFolder;
      const matchSearch =
        !q ||
        d.title.toLowerCase().includes(q) ||
        d.fileName.toLowerCase().includes(q) ||
        (d.folder || '').toLowerCase().includes(q) ||
        (d.extractedText || '').toLowerCase().includes(q);
      return matchCat && matchFolder && matchSearch;
    });
  }, [teachingDocuments, filterCat, filterFolder, search]);

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      pushToast('Pilih berkas terlebih dahulu.', 'error');
      return;
    }
    if (selectedFile.size > 5 * 1024 * 1024) {
      pushToast('Ukuran berkas maksimal 5 MB untuk penyimpanan terpusat.', 'error');
      return;
    }

    setUploading(true);
    try {
      let extractedText = '';
      const lower = selectedFile.name.toLowerCase();
      if (lower.endsWith('.docx')) {
        try {
          const parsed = await parseDocxFile(selectedFile);
          extractedText = parsed.text;
        } catch {
          extractedText = '';
        }
      } else if (lower.endsWith('.pdf')) {
        try {
          const parsed = await parsePdfFile(selectedFile);
          extractedText = parsed.text;
        } catch {
          extractedText = '';
        }
      } else if (lower.endsWith('.txt') || lower.endsWith('.csv')) {
        extractedText = await selectedFile.text();
      }

      await uploadCentralizedFile(selectedFile, {
        title: uploadMeta.title.trim() || selectedFile.name,
        category: uploadMeta.category,
        folder: uploadMeta.folder.trim() || 'Umum',
        extractedText,
        schoolYearId: activeSchoolYear?.id || '',
        subjectId: uploadMeta.subjectId,
        classId: uploadMeta.classId,
      });

      pushToast('Dokumen berhasil disimpan ke penyimpanan cloud terpusat.');
      setUploadOpen(false);
      setSelectedFile(null);
      setUploadMeta({
        title: '',
        category: 'Modul Ajar',
        folder: 'Administrasi Pembelajaran',
        subjectId: '',
        classId: '',
      });
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Gagal mengunggah berkas.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (docMeta: TeachingDocument) => {
    try {
      const blob = await downloadCentralizedFile(docMeta);
      triggerDownload(blob, docMeta.fileName);
      pushToast(`Mengunduh ${docMeta.fileName}`);
    } catch {
      pushToast('Gagal mengunduh dokumen dari penyimpanan pusat.', 'error');
    }
  };

  const handleOpenPreview = async (docMeta: TeachingDocument) => {
    setPreviewDoc(docMeta);
    setPreviewUrl(null);
    if (docMeta.mimeType.startsWith('image/') || docMeta.mimeType === 'application/pdf') {
      setPreviewLoading(true);
      try {
        const blob = await downloadCentralizedFile(docMeta);
        const url = URL.createObjectURL(blob);
        setPreviewUrl(url);
      } catch {
        pushToast('Gagal memuat pratinjau berkas.', 'error');
      } finally {
        setPreviewLoading(false);
      }
    }
  };

  const closePreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setPreviewDoc(null);
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget) return;
    if (!renameForm.title.trim()) {
      pushToast('Judul dokumen tidak boleh kosong.', 'error');
      return;
    }
    try {
      await updateItem(
        'teaching_documents',
        renameTarget.id,
        {
          title: clampStr(renameForm.title, 200) || renameTarget.title,
          category: clampStr(renameForm.category, 60) || renameTarget.category,
          folder: clampStr(renameForm.folder, 80) || 'Umum',
        },
        `Memperbarui arsip dokumen ${renameForm.title}`
      );
      pushToast('Metadata dokumen berhasil diperbarui.');
      setRenameTarget(null);
    } catch {
      pushToast('Gagal memperbarui metadata dokumen.', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteDoc) return;
    try {
      await deleteCentralizedFile(confirmDeleteDoc);
      pushToast('Dokumen berhasil dihapus.');
      setConfirmDeleteDoc(null);
    } catch {
      pushToast('Gagal menghapus dokumen dari server pusat.', 'error');
    }
  };

  const getFileIcon = (mime: string, name: string) => {
    const lower = name.toLowerCase();
    if (mime.startsWith('image/') || /\.(jpg|jpeg|png)$/i.test(lower)) {
      return <ImageIcon className="w-5 h-5 text-emerald-600" />;
    }
    if (/\.(xls|xlsx|csv)$/i.test(lower)) {
      return <FileSpreadsheet className="w-5 h-5 text-emerald-700" />;
    }
    if (/\.(doc|docx|pdf)$/i.test(lower)) {
      return <FileText className="w-5 h-5 text-blue-600" />;
    }
    return <FileIcon className="w-5 h-5 text-slate-500" />;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Arsip & Penyimpanan Dokumen Terpusat
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Dokumen tersinkronisasi antara Laptop & HP (PDF, DOCX, XLSX, PPTX, JPG/PNG · Maks 5 MB).
          </p>
        </div>
        <button
          onClick={() => setUploadOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0E294B] text-white text-xs font-semibold hover:bg-blue-900"
        >
          <Upload className="w-4 h-4" />
          Unggah Dokumen Baru
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="sm:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul dokumen, nama file, folder, atau isi teks..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          />
        </div>
        <select
          value={filterCat}
          onChange={(e) => setFilterCat(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
        >
          <option value="all">Semua Kategori</option>
          {DOC_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={filterFolder}
          onChange={(e) => setFilterFolder(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
        >
          <option value="all">Semua Folder ({folders.length})</option>
          {folders.map((f) => (
            <option key={f} value={f}>
              Folder: {f}
            </option>
          ))}
        </select>
      </div>

      {/* Document Grid */}
      {filteredDocs.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
          <FolderArchive className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            Belum ada dokumen pada arsip terpusat
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Unggah Modul Ajar, SK, RPP, PROTA, PROMES, atau dokumen sekolah agar dapat diakses dari perangkat apa pun.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDocs.map((d) => (
            <div
              key={d.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                  {getFileIcon(d.mimeType, d.fileName)}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {d.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 truncate">{d.fileName}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
                    <span className="font-medium text-blue-600 dark:text-blue-400">{d.category}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Folder className="w-3 h-3" />
                      {d.folder || 'Umum'}
                    </span>
                    <span>·</span>
                    <span className="tabular-nums">{formatBytes(d.fileSize)}</span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400 truncate">
                  {formatTimestamp(d.createdAt)}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => handleOpenPreview(d)}
                    title="Pratinjau"
                    className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDownload(d)}
                    title="Unduh"
                    className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      setRenameTarget(d);
                      setRenameForm({
                        title: d.title,
                        category: d.category,
                        folder: d.folder || 'Umum',
                      });
                    }}
                    title="Ubah Nama / Kategori"
                    className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setConfirmDeleteDoc(d)}
                    title="Hapus"
                    className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload Modal */}
      {uploadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <form
            onSubmit={handleUploadSubmit}
            className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Unggah Dokumen ke Cloud Terpusat
              </h3>
              <button type="button" onClick={() => setUploadOpen(false)} className="p-1 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Pilih Berkas (PDF, Word, Excel, PPT, Gambar · Maks 5 MB)</label>
              <input
                type="file"
                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.csv,.txt"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setSelectedFile(f);
                  if (f && !uploadMeta.title) {
                    setUploadMeta((prev) => ({
                      ...prev,
                      title: f.name.replace(/\.[^.]+$/, ''),
                    }));
                  }
                }}
                required
                className="w-full text-xs file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white file:text-xs file:font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Judul Dokumen *</label>
              <input
                type="text"
                required
                value={uploadMeta.title}
                onChange={(e) => setUploadMeta({ ...uploadMeta, title: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Kategori</label>
                <select
                  value={uploadMeta.category}
                  onChange={(e) => setUploadMeta({ ...uploadMeta, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                >
                  {DOC_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Folder Pengelompokan</label>
                <input
                  type="text"
                  value={uploadMeta.folder}
                  onChange={(e) => setUploadMeta({ ...uploadMeta, folder: e.target.value })}
                  placeholder="Contoh: Kurikulum 2026"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Mata Pelajaran (Opsional)</label>
                <select
                  value={uploadMeta.subjectId}
                  onChange={(e) => setUploadMeta({ ...uploadMeta, subjectId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                >
                  <option value="">-- Umum / Semua Mapel --</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.className})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Kelas (Opsional)</label>
                <select
                  value={uploadMeta.classId}
                  onChange={(e) => setUploadMeta({ ...uploadMeta, classId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                >
                  <option value="">-- Umum / Semua Kelas --</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={uploading}
                className="px-4 py-2 rounded-lg bg-[#0E294B] text-white text-xs font-semibold hover:bg-blue-900 disabled:opacity-50"
              >
                {uploading ? 'Mengunggah ke Cloud...' : 'Unggah & Simpan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Rename Modal */}
      {renameTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <form
            onSubmit={handleRenameSubmit}
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Ubah Nama & Kategori Dokumen
              </h3>
              <button type="button" onClick={() => setRenameTarget(null)} className="p-1 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Judul Dokumen</label>
              <input
                type="text"
                required
                value={renameForm.title}
                onChange={(e) => setRenameForm({ ...renameForm, title: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Kategori</label>
              <select
                value={renameForm.category}
                onChange={(e) => setRenameForm({ ...renameForm, category: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                {DOC_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Folder</label>
              <input
                type="text"
                value={renameForm.folder}
                onChange={(e) => setRenameForm({ ...renameForm, folder: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#0E294B] text-white text-xs font-semibold"
              >
                Simpan Perubahan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {previewDoc.title}
                </h3>
                <p className="text-[11px] text-slate-500 truncate">
                  {previewDoc.fileName} · {formatBytes(previewDoc.fileSize)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => handleDownload(previewDoc)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh
                </button>
                <button onClick={closePreview} className="p-1.5 text-slate-400 hover:text-slate-700">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-5 overflow-y-auto flex-1">
              {previewLoading ? (
                <p className="text-center py-10 text-xs text-slate-500">Memuat berkas dari penyimpanan pusat...</p>
              ) : previewUrl && previewDoc.mimeType.startsWith('image/') ? (
                <img
                  src={previewUrl}
                  alt={previewDoc.title}
                  className="max-w-full max-h-[65vh] mx-auto rounded-lg border border-slate-200 dark:border-slate-700"
                />
              ) : previewUrl && previewDoc.mimeType === 'application/pdf' ? (
                <iframe
                  src={previewUrl}
                  title={previewDoc.title}
                  className="w-full h-[65vh] rounded-lg border border-slate-200 dark:border-slate-700"
                />
              ) : previewDoc.extractedText ? (
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs whitespace-pre-wrap leading-relaxed text-slate-800 dark:text-slate-200">
                  {previewDoc.extractedText}
                </div>
              ) : (
                <div className="text-center py-10 space-y-2">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Pratinjau langsung tidak tersedia untuk format {previewDoc.fileName}.
                  </p>
                  <p className="text-xs text-slate-500">
                    Silakan klik tombol Unduh di atas untuk membuka berkas secara penuh.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Delete Confirmation Modal */}
      {confirmDeleteDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Konfirmasi Hapus Dokumen</h3>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              Hapus dokumen <strong>{confirmDeleteDoc.title}</strong> secara permanen dari server pusat?
            </p>
            <div className="mt-5 flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setConfirmDeleteDoc(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700"
              >
                Hapus Dokumen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
