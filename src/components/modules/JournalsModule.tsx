import React, { useMemo, useState } from 'react';
import { Plus, Download, Edit2, Trash2, X, NotebookPen } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useData } from '../../context/DataContext.tsx';
import { clampStr } from '../../lib/firebase.ts';
import { exportTableToPDF, exportToExcel, todayISO } from '../../lib/utils.ts';
import type { LessonJournal } from '../../types/index.ts';

export const JournalsModule: React.FC = () => {
  const { userProfile } = useAuth();
  const {
    classes,
    subjects,
    lessonJournals,
    activeSchoolYear,
    createItem,
    updateItem,
    deleteItem,
    recordImportExport,
    pushToast,
  } = useData();

  const [filterClassId, setFilterClassId] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LessonJournal | null>(null);

  const [form, setForm] = useState({
    date: todayISO(),
    classId: '',
    subjectId: '',
    materi: '',
    tujuanPembelajaran: '',
    kegiatan: '',
    attendanceSummary: 'Semua hadir',
    kendala: '',
    catatan: '',
  });

  const filteredJournals = useMemo(() => {
    return lessonJournals
      .filter((j) => filterClassId === 'all' || j.classId === filterClassId)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [lessonJournals, filterClassId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cls = classes.find((c) => c.id === (form.classId || classes[0]?.id));
    const sub = subjects.find((s) => s.id === (form.subjectId || subjects[0]?.id));
    if (!cls || !sub) {
      pushToast('Pilih kelas dan mata pelajaran terlebih dahulu.', 'error');
      return;
    }

    if (!form.materi.trim()) {
      pushToast('Materi pokok pembelajaran wajib diisi.', 'error');
      return;
    }

    const payload = {
      date: clampStr(form.date, 20),
      classId: cls.id,
      className: clampStr(cls.name, 60),
      subjectId: sub.id,
      subjectName: clampStr(sub.name, 150),
      materi: clampStr(form.materi, 1000),
      tujuanPembelajaran: clampStr(form.tujuanPembelajaran, 2000),
      kegiatan: clampStr(form.kegiatan, 4000),
      attendanceSummary: clampStr(form.attendanceSummary, 200),
      kendala: clampStr(form.kendala, 2000),
      catatan: clampStr(form.catatan, 2000),
      schoolYearId: cls.schoolYearId || activeSchoolYear?.id || 'default_sy',
      semester: activeSchoolYear?.semester || 'Ganjil',
      teacherName: clampStr(userProfile?.displayName || 'Guru', 150),
    };

    try {
      if (editing) {
        const { schoolYearId: _sy, semester: _sem, teacherName: _tn, ...updatePayload } = payload;
        await updateItem('lesson_journals', editing.id, updatePayload, `Mengubah jurnal ${payload.date}`);
        pushToast('Jurnal mengajar berhasil diperbarui.');
      } else {
        await createItem('lesson_journals', payload, 'jrn', `Menambah jurnal ${payload.date}`);
        pushToast('Jurnal mengajar berhasil disimpan.');
      }
      setModalOpen(false);
    } catch {
      pushToast('Gagal menyimpan jurnal mengajar.', 'error');
    }
  };

  const handleExport = async (fmt: 'xlsx' | 'pdf') => {
    const fileName = `Jurnal_Mengajar_${todayISO()}`;
    if (fmt === 'xlsx') {
      exportToExcel(
        filteredJournals.map((j, i) => ({
          No: i + 1,
          Tanggal: j.date,
          Kelas: j.className || '',
          'Mata Pelajaran': j.subjectName || '',
          Materi: j.materi,
          'Tujuan Pembelajaran': j.tujuanPembelajaran || '',
          Kegiatan: j.kegiatan || '',
          Kehadiran: j.attendanceSummary || '',
          Kendala: j.kendala || '',
          Catatan: j.catatan || '',
        })),
        'Jurnal_Mengajar',
        `${fileName}.xlsx`
      );
    } else {
      exportTableToPDF(
        'Laporan Jurnal Mengajar Guru',
        `Total ${filteredJournals.length} Catatan`,
        ['Tanggal', 'Kelas', 'Mapel', 'Materi', 'Kehadiran', 'Kendala & Catatan'],
        filteredJournals.map((j) => [
          j.date,
          j.className || '-',
          j.subjectName || '-',
          j.materi,
          j.attendanceSummary || '-',
          `${j.kendala || '-'} / ${j.catatan || '-'}`,
        ]),
        `${fileName}.pdf`
      );
    }
    await recordImportExport({
      direction: 'export',
      module: 'Jurnal Mengajar',
      fileName: `${fileName}.${fmt}`,
      format: fmt.toUpperCase(),
      totalRows: filteredJournals.length,
      successCount: filteredJournals.length,
      failCount: 0,
      mode: 'all',
    });
    pushToast(`Jurnal mengajar ${fmt.toUpperCase()} berhasil diunduh.`);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <select
          value={filterClassId}
          onChange={(e) => setFilterClassId(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
        >
          <option value="all">Semua Kelas</option>
          {classes.map((c) => <option key={c.id} value={c.id}>Kelas {c.name}</option>)}
        </select>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button onClick={() => handleExport('xlsx')} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800">
            <Download className="w-3.5 h-3.5" /> Excel
          </button>
          <button onClick={() => handleExport('pdf')} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800">
            <Download className="w-3.5 h-3.5" /> PDF
          </button>
          <button
            onClick={() => {
              setEditing(null);
              setForm({
                date: todayISO(),
                classId: classes[0]?.id || '',
                subjectId: subjects[0]?.id || '',
                materi: '',
                tujuanPembelajaran: '',
                kegiatan: '',
                attendanceSummary: 'Semua hadir',
                kendala: '',
                catatan: '',
              });
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0E294B] text-white font-semibold hover:bg-blue-900"
          >
            <Plus className="w-4 h-4" /> Tulis Jurnal
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {filteredJournals.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-xs text-slate-500">
            Belum ada catatan jurnal mengajar.
          </div>
        ) : (
          filteredJournals.map((j) => (
            <div key={j.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 text-xs">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-blue-600 font-semibold">
                    <NotebookPen className="w-4 h-4" />
                    <span className="font-mono">{j.date}</span>
                    <span>· Kelas {j.className} · {j.subjectName}</span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-1.5">{j.materi}</h4>
                  {j.tujuanPembelajaran && <p className="mt-1 text-slate-600 dark:text-slate-300"><strong>Tujuan:</strong> {j.tujuanPembelajaran}</p>}
                  {j.kegiatan && <p className="mt-1 text-slate-600 dark:text-slate-300"><strong>Kegiatan:</strong> {j.kegiatan}</p>}
                  <p className="mt-2 text-slate-500">
                    Kehadiran: {j.attendanceSummary || '-'} · Kendala: {j.kendala || 'Tidak ada'} · Catatan: {j.catatan || '-'}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => {
                      setEditing(j);
                      setForm({
                        date: j.date,
                        classId: j.classId,
                        subjectId: j.subjectId,
                        materi: j.materi,
                        tujuanPembelajaran: j.tujuanPembelajaran || '',
                        kegiatan: j.kegiatan || '',
                        attendanceSummary: j.attendanceSummary || '',
                        kendala: j.kendala || '',
                        catatan: j.catatan || '',
                      });
                      setModalOpen(true);
                    }}
                    className="p-1.5 text-blue-600"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={async () => {
                      try {
                        await deleteItem('lesson_journals', j.id, `Menghapus jurnal ${j.date}`);
                        pushToast('Jurnal mengajar dihapus.');
                      } catch {
                        pushToast('Gagal menghapus jurnal mengajar.', 'error');
                      }
                    }}
                    className="p-1.5 text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold">{editing ? 'Edit Jurnal Mengajar' : 'Tambah Jurnal Mengajar'}</h3>
              <button onClick={() => setModalOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSave} className="mt-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium mb-1">Tanggal *</label>
                  <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block font-medium mb-1">Kelas *</label>
                  <select required value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                    {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Mata Pelajaran *</label>
                  <select required value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                    {subjects.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.className})</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-medium mb-1">Materi Pembelajaran *</label>
                <input required value={form.materi} onChange={(e) => setForm({ ...form, materi: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div>
                <label className="block font-medium mb-1">Tujuan Pembelajaran</label>
                <textarea rows={2} value={form.tujuanPembelajaran} onChange={(e) => setForm({ ...form, tujuanPembelajaran: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div>
                <label className="block font-medium mb-1">Kegiatan Pembelajaran</label>
                <textarea rows={2} value={form.kegiatan} onChange={(e) => setForm({ ...form, kegiatan: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Kehadiran Siswa</label>
                  <input value={form.attendanceSummary} onChange={(e) => setForm({ ...form, attendanceSummary: e.target.value })} placeholder="cth: 34 Hadir, 1 Izin" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block font-medium mb-1">Kendala Pembelajaran</label>
                  <input value={form.kendala} onChange={(e) => setForm({ ...form, kendala: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
              </div>
              <div>
                <label className="block font-medium mb-1">Catatan Guru</label>
                <textarea rows={2} value={form.catatan} onChange={(e) => setForm({ ...form, catatan: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">Batal</button>
                <button type="submit" className="px-5 py-2 rounded-lg bg-[#0E294B] text-white font-semibold">Simpan Jurnal</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
