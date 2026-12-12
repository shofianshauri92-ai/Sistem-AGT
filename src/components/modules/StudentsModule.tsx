import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Download,
  Upload,
  Printer,
  Edit2,
  Trash2,
  Eye,
  X,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useData } from '../../context/DataContext.tsx';
import { clampStr } from '../../lib/firebase.ts';
import {
  downloadStudentImportTemplate,
  exportTableToPDF,
  exportToCSV,
  exportToExcel,
  parseSpreadsheetFile,
} from '../../lib/utils.ts';
import type { Student } from '../../types/index.ts';

interface ImportRowPreview {
  rowNum: number;
  nis: string;
  nisn: string;
  fullName: string;
  birthPlace: string;
  birthDate: string;
  gender: 'L' | 'P';
  address: string;
  parentName: string;
  parentPhone: string;
  className: string;
  classId: string;
  status: 'aktif' | 'nonaktif';
  isDuplicate: boolean;
  existingId?: string;
  errors: string[];
}

export const StudentsModule: React.FC = () => {
  const { firebaseUser, isAdmin } = useAuth();
  const {
    students,
    classes,
    activeSchoolYear,
    createItem,
    updateItem,
    deleteItem,
    recordImportExport,
    pushToast,
  } = useData();

  const [search, setSearch] = useState('');
  const [filterClassId, setFilterClassId] = useState('all');
  const [filterGender, setFilterGender] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [detailStudent, setDetailStudent] = useState<Student | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Student | null>(null);

  const [formState, setFormState] = useState({
    nis: '',
    nisn: '',
    fullName: '',
    birthPlace: '',
    birthDate: '',
    gender: 'L' as 'L' | 'P',
    address: '',
    parentName: '',
    parentPhone: '',
    classId: '',
    status: 'aktif' as 'aktif' | 'nonaktif',
    photoUrl: '',
  });

  // Import state
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importFileName, setImportFileName] = useState('');
  const [importRows, setImportRows] = useState<ImportRowPreview[]>([]);
  const [importMode, setImportMode] = useState<'add_new' | 'update_matching'>('add_new');
  const [importResult, setImportResult] = useState<{ success: number; failed: number } | null>(null);
  const [importing, setImporting] = useState(false);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (filterClassId !== 'all' && s.classId !== filterClassId) return false;
      if (filterGender !== 'all' && s.gender !== filterGender) return false;
      if (filterStatus !== 'all' && s.status !== filterStatus) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        s.nisn.toLowerCase().includes(q) ||
        (s.className || '').toLowerCase().includes(q)
      );
    });
  }, [students, search, filterClassId, filterGender, filterStatus]);

  const openAdd = () => {
    setEditing(null);
    setFormState({
      nis: '',
      nisn: '',
      fullName: '',
      birthPlace: '',
      birthDate: '',
      gender: 'L',
      address: '',
      parentName: '',
      parentPhone: '',
      classId: classes[0]?.id || '',
      status: 'aktif',
      photoUrl: '',
    });
    setFormOpen(true);
  };

  const openEdit = (s: Student) => {
    setEditing(s);
    setFormState({
      nis: s.nis,
      nisn: s.nisn,
      fullName: s.fullName,
      birthPlace: s.birthPlace || '',
      birthDate: s.birthDate || '',
      gender: s.gender,
      address: s.address || '',
      parentName: s.parentName || '',
      parentPhone: s.parentPhone || '',
      classId: s.classId,
      status: s.status,
      photoUrl: s.photoUrl || '',
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cls = classes.find((c) => c.id === formState.classId);
    const schoolYearId = cls?.schoolYearId || activeSchoolYear?.id || 'default_sy';
    const schoolYearName = cls?.schoolYearName || activeSchoolYear?.name || '2026/2027';

    if (!cls) {
      pushToast('Silakan buat atau pilih kelas terlebih dahulu.', 'error');
      return;
    }

    const dupNis = students.find((s) => s.nis === formState.nis.trim() && s.id !== editing?.id);
    if (dupNis) {
      pushToast(`NIS ${formState.nis} sudah terdaftar atas nama ${dupNis.fullName}.`, 'error');
      return;
    }

    const payload = {
      nis: clampStr(formState.nis, 40),
      nisn: clampStr(formState.nisn, 40),
      fullName: clampStr(formState.fullName, 160),
      birthPlace: clampStr(formState.birthPlace, 100),
      birthDate: clampStr(formState.birthDate, 20),
      gender: formState.gender,
      address: clampStr(formState.address, 300),
      parentName: clampStr(formState.parentName, 150),
      parentPhone: clampStr(formState.parentPhone, 40),
      classId: cls.id,
      className: clampStr(cls.name, 60),
      schoolYearId,
      schoolYearName: clampStr(schoolYearName, 30),
      status: formState.status,
      photoUrl: clampStr(formState.photoUrl, 1000),
    };

    try {
      if (editing) {
        await updateItem('students', editing.id, payload, `Mengubah data siswa ${payload.fullName}`);
        pushToast('Data siswa berhasil diperbarui.');
      } else {
        await createItem('students', payload, 'stu', `Menambahkan siswa ${payload.fullName}`);
        pushToast('Siswa baru berhasil ditambahkan.');
      }
      setFormOpen(false);
    } catch {
      pushToast('Gagal menyimpan data siswa. Periksa izin akun Anda.', 'error');
    }
  };

  const handleExport = async (format: 'xlsx' | 'csv' | 'pdf') => {
    const rows = filteredStudents.map((s, idx) => ({
      No: idx + 1,
      NIS: s.nis,
      NISN: s.nisn,
      'Nama Lengkap': s.fullName,
      'Jenis Kelamin': s.gender === 'L' ? 'Laki-laki' : 'Perempuan',
      'Tempat Lahir': s.birthPlace || '',
      'Tanggal Lahir': s.birthDate || '',
      Kelas: s.className || '',
      'Tahun Ajaran': s.schoolYearName || '',
      'Nama Orang Tua': s.parentName || '',
      'Telepon Orang Tua': s.parentPhone || '',
      Alamat: s.address || '',
      Status: s.status,
    }));

    const fileName = `Data_Siswa_SMAN1_Cilamaya_${new Date().toISOString().slice(0, 10)}`;
    if (format === 'xlsx') {
      exportToExcel(rows, 'Data_Siswa', `${fileName}.xlsx`);
    } else if (format === 'csv') {
      exportToCSV(rows, `${fileName}.csv`);
    } else {
      exportTableToPDF(
        'Daftar Data Siswa',
        `Total ${rows.length} Siswa`,
        ['No', 'NIS', 'NISN', 'Nama Lengkap', 'L/P', 'Kelas', 'Orang Tua', 'Status'],
        filteredStudents.map((s, i) => [
          i + 1,
          s.nis,
          s.nisn,
          s.fullName,
          s.gender,
          s.className || '-',
          s.parentName || '-',
          s.status,
        ]),
        `${fileName}.pdf`
      );
    }

    await recordImportExport({
      direction: 'export',
      module: 'Data Siswa',
      fileName: `${fileName}.${format}`,
      format: format.toUpperCase(),
      totalRows: rows.length,
      successCount: rows.length,
      failCount: 0,
      mode: 'filter',
    });
    pushToast(`Export ${format.toUpperCase()} data siswa berhasil diunduh.`);
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFileName(file.name);
    setImportResult(null);

    try {
      const rawRows = await parseSpreadsheetFile(file);
      const seenNisInFile = new Set<string>();
      const seenNisnInFile = new Set<string>();

      const validated: ImportRowPreview[] = rawRows.map((r, idx) => {
        const nis = String(r['NIS'] || r['nis'] || '').trim();
        const nisn = String(r['NISN'] || r['nisn'] || '').trim();
        const fullName = String(r['Nama Lengkap'] || r['Nama'] || r['fullName'] || '').trim();
        const birthPlace = String(r['Tempat Lahir'] || r['birthPlace'] || '').trim();
        const birthDate = String(r['Tanggal Lahir'] || r['birthDate'] || '').trim();
        const rawGender = String(r['Jenis Kelamin'] || r['JK'] || r['gender'] || 'L').trim().toUpperCase();
        const gender: 'L' | 'P' = rawGender.startsWith('P') ? 'P' : 'L';
        const address = String(r['Alamat'] || r['address'] || '').trim();
        const parentName = String(r['Nama Orang Tua'] || r['Orang Tua'] || r['parentName'] || '').trim();
        const parentPhone = String(r['Telepon Orang Tua'] || r['Telepon'] || r['parentPhone'] || '').trim();
        const className = String(r['Kelas'] || r['className'] || '').trim();
        const rawStatus = String(r['Status'] || 'aktif').trim().toLowerCase();
        const status: 'aktif' | 'nonaktif' = rawStatus === 'nonaktif' ? 'nonaktif' : 'aktif';

        const errors: string[] = [];
        if (!nis) errors.push('NIS wajib diisi');
        if (!nisn) errors.push('NISN wajib diisi');
        if (!fullName) errors.push('Nama Lengkap wajib diisi');
        if (!className) errors.push('Kelas wajib diisi');

        if (birthDate && !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
          errors.push('Format tanggal harus YYYY-MM-DD');
        }

        const matchedClass = classes.find((c) => c.name.toLowerCase() === className.toLowerCase());
        if (className && !matchedClass) {
          errors.push(`Kelas "${className}" belum terdaftar`);
        }

        if (nis && seenNisInFile.has(nis)) errors.push('NIS duplikat di dalam file');
        if (nisn && seenNisnInFile.has(nisn)) errors.push('NISN duplikat di dalam file');
        if (nis) seenNisInFile.add(nis);
        if (nisn) seenNisnInFile.add(nisn);

        const existingMatch = students.find((s) => s.nis === nis || s.nisn === nisn);

        return {
          rowNum: idx + 2,
          nis,
          nisn,
          fullName,
          birthPlace,
          birthDate,
          gender,
          address,
          parentName,
          parentPhone,
          className,
          classId: matchedClass?.id || '',
          status,
          isDuplicate: !!existingMatch,
          existingId: existingMatch?.id,
          errors,
        };
      });

      setImportRows(validated);
      setImportModalOpen(true);
    } catch {
      pushToast('Gagal membaca file Excel/CSV. Pastikan format sesuai template.', 'error');
    }
    e.target.value = '';
  };

  const handleConfirmImport = async () => {
    setImporting(true);
    let success = 0;
    let failed = 0;

    for (const row of importRows) {
      if (row.errors.length > 0) {
        failed++;
        continue;
      }
      const cls = classes.find((c) => c.id === row.classId);
      const payload = {
        nis: clampStr(row.nis, 40),
        nisn: clampStr(row.nisn, 40),
        fullName: clampStr(row.fullName, 160),
        birthPlace: clampStr(row.birthPlace, 100),
        birthDate: clampStr(row.birthDate, 20),
        gender: row.gender,
        address: clampStr(row.address, 300),
        parentName: clampStr(row.parentName, 150),
        parentPhone: clampStr(row.parentPhone, 40),
        classId: row.classId,
        className: clampStr(cls?.name || row.className, 60),
        schoolYearId: cls?.schoolYearId || activeSchoolYear?.id || 'default_sy',
        schoolYearName: clampStr(cls?.schoolYearName || activeSchoolYear?.name || '2026/2027', 30),
        status: row.status,
        photoUrl: '',
      };

      try {
        if (row.isDuplicate && row.existingId) {
          if (importMode === 'update_matching') {
            await updateItem('students', row.existingId, payload);
            success++;
          } else {
            failed++;
          }
        } else {
          await createItem('students', payload, 'stu');
          success++;
        }
      } catch {
        failed++;
      }
    }

    await recordImportExport({
      direction: 'import',
      module: 'Data Siswa',
      fileName: importFileName,
      format: importFileName.endsWith('.csv') ? 'CSV' : 'XLSX',
      totalRows: importRows.length,
      successCount: success,
      failCount: failed,
      mode: importMode,
    });

    setImportResult({ success, failed });
    setImporting(false);
    pushToast(`Import selesai: ${success} berhasil, ${failed} dilewati/gagal.`);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, NIS, atau NISN..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
          </div>

          <select
            value={filterClassId}
            onChange={(e) => setFilterClassId(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          >
            <option value="all">Semua Kelas</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          <select
            value={filterGender}
            onChange={(e) => setFilterGender(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          >
            <option value="all">Semua Gender</option>
            <option value="L">Laki-laki</option>
            <option value="P">Perempuan</option>
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          >
            <option value="all">Semua Status</option>
            <option value="aktif">Aktif</option>
            <option value="nonaktif">Nonaktif</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={downloadStudentImportTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Template</span>
          </button>

          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>Import Excel/CSV</span>
            <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFilePick} className="hidden" />
          </label>

          <button
            onClick={() => handleExport('xlsx')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Excel</span>
          </button>

          <button
            onClick={() => handleExport('csv')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <span>CSV</span>
          </button>

          <button
            onClick={() => handleExport('pdf')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <span>PDF</span>
          </button>

          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak</span>
          </button>

          <button
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0E294B] hover:bg-blue-900 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Siswa</span>
          </button>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <th className="py-3 px-4">NIS / NISN</th>
                <th className="py-3 px-4">Nama Lengkap</th>
                <th className="py-3 px-4">L/P</th>
                <th className="py-3 px-4">Kelas</th>
                <th className="py-3 px-4">Orang Tua / Telp</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right no-print">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    Belum ada data siswa yang cocok. Tambahkan siswa baru atau import dari Excel.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      <div>{s.nis}</div>
                      <div className="text-[11px] text-slate-400">{s.nisn}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        {s.photoUrl ? (
                          <img
                            src={s.photoUrl}
                            alt={s.fullName}
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded-full object-cover shrink-0"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 flex items-center justify-center font-bold text-xs shrink-0">
                            {s.fullName.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white">{s.fullName}</p>
                          <p className="text-[11px] text-slate-400">
                            {s.birthPlace || '-'}, {s.birthDate || '-'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">{s.gender === 'L' ? 'Laki-laki' : 'Perempuan'}</td>
                    <td className="py-3 px-4 font-medium">{s.className || '-'}</td>
                    <td className="py-3 px-4">
                      <p>{s.parentName || '-'}</p>
                      <p className="text-[11px] font-mono text-slate-400">{s.parentPhone || '-'}</p>
                    </td>
                    <td className="py-3 px-4">
                      <span className={s.status === 'aktif' ? 'text-emerald-600 font-semibold' : 'text-slate-400 font-medium'}>
                        {s.status === 'aktif' ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right no-print">
                      <div className="inline-flex items-center gap-1">
                        <button onClick={() => setDetailStudent(s)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300" title="Detail">
                          <Eye className="w-4 h-4" />
                        </button>
                        {(isAdmin || s.ownerUid === firebaseUser?.uid) && (
                          <>
                            <button onClick={() => openEdit(s)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-blue-600" title="Edit">
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button onClick={() => setConfirmDelete(s)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-red-600" title="Hapus">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editing ? 'Edit Data Siswa' : 'Tambah Siswa Baru'}
              </h3>
              <button onClick={() => setFormOpen(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-medium mb-1">NIS *</label>
                <input required value={formState.nis} onChange={(e) => setFormState({ ...formState, nis: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div>
                <label className="block font-medium mb-1">NISN *</label>
                <input required value={formState.nisn} onChange={(e) => setFormState({ ...formState, nisn: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium mb-1">Nama Lengkap *</label>
                <input required value={formState.fullName} onChange={(e) => setFormState({ ...formState, fullName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div>
                <label className="block font-medium mb-1">Tempat Lahir</label>
                <input value={formState.birthPlace} onChange={(e) => setFormState({ ...formState, birthPlace: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div>
                <label className="block font-medium mb-1">Tanggal Lahir</label>
                <input type="date" value={formState.birthDate} onChange={(e) => setFormState({ ...formState, birthDate: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div>
                <label className="block font-medium mb-1">Jenis Kelamin *</label>
                <select value={formState.gender} onChange={(e) => setFormState({ ...formState, gender: e.target.value as 'L' | 'P' })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Kelas *</label>
                <select required value={formState.classId} onChange={(e) => setFormState({ ...formState, classId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  <option value="">-- Pilih Kelas --</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} ({c.schoolYearName})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Nama Orang Tua / Wali</label>
                <input value={formState.parentName} onChange={(e) => setFormState({ ...formState, parentName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div>
                <label className="block font-medium mb-1">Telepon Orang Tua</label>
                <input value={formState.parentPhone} onChange={(e) => setFormState({ ...formState, parentPhone: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium mb-1">Alamat</label>
                <input value={formState.address} onChange={(e) => setFormState({ ...formState, address: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div>
                <label className="block font-medium mb-1">Status Siswa</label>
                <select value={formState.status} onChange={(e) => setFormState({ ...formState, status: e.target.value as 'aktif' | 'nonaktif' })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  <option value="aktif">Aktif</option>
                  <option value="nonaktif">Nonaktif</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">URL Foto Siswa (Opsional)</label>
                <input value={formState.photoUrl} onChange={(e) => setFormState({ ...formState, photoUrl: e.target.value })} placeholder="https://..." className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">Batal</button>
                <button type="submit" className="px-5 py-2 rounded-lg bg-[#0E294B] text-white font-semibold hover:bg-blue-900">Simpan Data</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {detailStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Detail Siswa</h3>
              <button onClick={() => setDetailStudent(null)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mt-4 space-y-2.5">
              <p><span className="text-slate-500">Nama Lengkap:</span> <strong className="text-slate-900 dark:text-white">{detailStudent.fullName}</strong></p>
              <p><span className="text-slate-500">NIS / NISN:</span> <span className="font-mono">{detailStudent.nis} / {detailStudent.nisn}</span></p>
              <p><span className="text-slate-500">Kelas / Tahun:</span> {detailStudent.className} · {detailStudent.schoolYearName}</p>
              <p><span className="text-slate-500">TTL:</span> {detailStudent.birthPlace || '-'}, {detailStudent.birthDate || '-'}</p>
              <p><span className="text-slate-500">Jenis Kelamin:</span> {detailStudent.gender === 'L' ? 'Laki-laki' : 'Perempuan'}</p>
              <p><span className="text-slate-500">Alamat:</span> {detailStudent.address || '-'}</p>
              <p><span className="text-slate-500">Orang Tua/Wali:</span> {detailStudent.parentName || '-'} ({detailStudent.parentPhone || '-'})</p>
              <p><span className="text-slate-500">Status:</span> {detailStudent.status}</p>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Konfirmasi Hapus</h3>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              Hapus data siswa <strong>{confirmDelete.fullName}</strong> (NIS {confirmDelete.nis}) secara permanen?
            </p>
            <div className="mt-5 flex justify-end gap-2 text-xs">
              <button onClick={() => setConfirmDelete(null)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">Batal</button>
              <button
                onClick={async () => {
                  try {
                    await deleteItem('students', confirmDelete.id, `Menghapus siswa ${confirmDelete.fullName}`);
                    setConfirmDelete(null);
                    pushToast('Data siswa berhasil dihapus.');
                  } catch {
                    pushToast('Gagal menghapus data siswa. Pastikan data ini berada dalam kewenangan Anda.', 'error');
                  }
                }}
                className="px-4 py-2 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700"
              >
                Hapus Siswa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import Preview & Validation Modal */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-4xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Preview & Validasi Import Siswa ({importFileName})
                </h3>
                <p className="text-xs text-slate-500">
                  Total {importRows.length} baris · Valid: {importRows.filter((r) => r.errors.length === 0).length} · Bermasalah: {importRows.filter((r) => r.errors.length > 0).length}
                </p>
              </div>
              <button onClick={() => setImportModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="my-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3">
                <span className="font-medium">Jika ditemukan NIS/NISN yang sama:</span>
                <select
                  value={importMode}
                  onChange={(e) => setImportMode(e.target.value as 'add_new' | 'update_matching')}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value="add_new">Tambah data baru saja (lewati duplikat)</option>
                  <option value="update_matching">Perbarui data yang cocok</option>
                </select>
              </div>
              {importResult && (
                <div className="inline-flex items-center gap-2 text-emerald-600 font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Hasil: {importResult.success} berhasil, {importResult.failed} gagal/dilewati</span>
                </div>
              )}
            </div>

            <div className="flex-1 overflow-auto border border-slate-200 dark:border-slate-800 rounded-lg">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800">
                  <tr>
                    <th className="py-2 px-3">Baris</th>
                    <th className="py-2 px-3">NIS / NISN</th>
                    <th className="py-2 px-3">Nama Lengkap</th>
                    <th className="py-2 px-3">Kelas</th>
                    <th className="py-2 px-3">Status Validasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {importRows.map((r) => (
                    <tr key={r.rowNum}>
                      <td className="py-2 px-3 font-mono">{r.rowNum}</td>
                      <td className="py-2 px-3 font-mono">{r.nis} / {r.nisn}</td>
                      <td className="py-2 px-3">{r.fullName}</td>
                      <td className="py-2 px-3">{r.className}</td>
                      <td className="py-2 px-3">
                        {r.errors.length > 0 ? (
                          <span className="inline-flex items-center gap-1 text-red-600">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            {r.errors.join(', ')}
                          </span>
                        ) : r.isDuplicate ? (
                          <span className="text-amber-600">
                            Cocok dengan data lama ({importMode === 'update_matching' ? 'Akan diperbarui' : 'Akan dilewati'})
                          </span>
                        ) : (
                          <span className="text-emerald-600">Siap diimpor</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex justify-end gap-2 text-xs">
              <button onClick={() => setImportModalOpen(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">
                Tutup / Batalkan
              </button>
              <button
                disabled={importing || importRows.length === 0}
                onClick={handleConfirmImport}
                className="px-5 py-2 rounded-lg bg-[#0E294B] text-white font-semibold hover:bg-blue-900 disabled:opacity-50"
              >
                {importing ? 'Menyimpan...' : 'Simpan ke Database'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
