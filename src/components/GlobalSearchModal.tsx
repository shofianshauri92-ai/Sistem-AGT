import React, { useMemo, useState } from 'react';
import { Search, X, Users, BookOpen, GraduationCap, FileText, FolderArchive, NotebookPen, CalendarCheck } from 'lucide-react';
import { useData } from '../context/DataContext.tsx';
import type { TabId } from '../types/index.ts';

interface Props {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: TabId) => void;
}

export const GlobalSearchModal: React.FC<Props> = ({ open, onClose, onNavigate }) => {
  const {
    students,
    teachers,
    classes,
    subjects,
    grades,
    teachingModules,
    teachingDocuments,
    lessonJournals,
    attendance,
  } = useData();
  const [queryText, setQueryText] = useState('');

  const results = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return [];

    const items: { id: string; category: string; title: string; subtitle: string; tab: TabId }[] = [];

    students
      .filter((s) => s.fullName.toLowerCase().includes(q) || s.nis.includes(q) || s.nisn.includes(q))
      .slice(0, 5)
      .forEach((s) =>
        items.push({
          id: s.id,
          category: 'Siswa',
          title: s.fullName,
          subtitle: `NIS ${s.nis} · Kelas ${s.className || '-'}`,
          tab: 'students',
        })
      );

    teachers
      .filter((t) => t.fullName.toLowerCase().includes(q) || (t.nip || '').includes(q))
      .slice(0, 4)
      .forEach((t) =>
        items.push({
          id: t.id,
          category: 'Guru',
          title: t.fullName,
          subtitle: `${t.jabatan || 'Guru'} · NIP ${t.nip || '-'}`,
          tab: 'teachers',
        })
      );

    classes
      .filter((c) => c.name.toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((c) =>
        items.push({
          id: c.id,
          category: 'Kelas',
          title: `Kelas ${c.name}`,
          subtitle: `Tingkat ${c.gradeLevel} · Wali: ${c.homeroomTeacherName || '-'}`,
          tab: 'classes',
        })
      );

    subjects
      .filter((s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((s) =>
        items.push({
          id: s.id,
          category: 'Mata Pelajaran',
          title: s.name,
          subtitle: `${s.code} · Kelas ${s.className || '-'}`,
          tab: 'classes',
        })
      );

    grades
      .filter((g) => (g.studentName || '').toLowerCase().includes(q) || (g.assessmentTitle || '').toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((g) =>
        items.push({
          id: g.id,
          category: 'Nilai',
          title: `${g.studentName || 'Siswa'} — Nilai ${g.score}`,
          subtitle: `${g.subjectName || '-'} · ${g.assessmentTitle || '-'}`,
          tab: 'grades',
        })
      );

    teachingModules
      .filter((m) => m.title.toLowerCase().includes(q) || m.category.toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((m) =>
        items.push({
          id: m.id,
          category: 'Modul Ajar',
          title: m.title,
          subtitle: `${m.category} · ${m.subjectName || '-'}`,
          tab: 'modules',
        })
      );

    teachingDocuments
      .filter((d) => d.title.toLowerCase().includes(q) || d.fileName.toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((d) =>
        items.push({
          id: d.id,
          category: 'Dokumen',
          title: d.title,
          subtitle: `${d.category} · ${d.fileName}`,
          tab: 'archive',
        })
      );

    lessonJournals
      .filter((j) => j.materi.toLowerCase().includes(q) || (j.className || '').toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((j) =>
        items.push({
          id: j.id,
          category: 'Jurnal',
          title: j.materi,
          subtitle: `${j.date} · ${j.className || '-'} · ${j.subjectName || '-'}`,
          tab: 'journals',
        })
      );

    attendance
      .filter((a) => (a.studentName || '').toLowerCase().includes(q) || a.status.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((a) =>
        items.push({
          id: a.id,
          category: 'Absensi',
          title: `${a.studentName || 'Siswa'} (${a.status})`,
          subtitle: `${a.date} · ${a.className || '-'}`,
          tab: 'attendance',
        })
      );

    return items;
  }, [queryText, students, teachers, classes, subjects, grades, teachingModules, teachingDocuments, lessonJournals, attendance]);

  if (!open) return null;

  const iconFor = (cat: string) => {
    switch (cat) {
      case 'Siswa':
        return <Users className="w-4 h-4 text-blue-600" />;
      case 'Guru':
      case 'Kelas':
      case 'Mata Pelajaran':
        return <GraduationCap className="w-4 h-4 text-indigo-600" />;
      case 'Modul Ajar':
        return <BookOpen className="w-4 h-4 text-emerald-600" />;
      case 'Dokumen':
        return <FolderArchive className="w-4 h-4 text-amber-600" />;
      case 'Jurnal':
        return <NotebookPen className="w-4 h-4 text-sky-600" />;
      case 'Absensi':
        return <CalendarCheck className="w-4 h-4 text-teal-600" />;
      default:
        return <FileText className="w-4 h-4 text-slate-600" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 backdrop-blur-sm p-4 pt-16 sm:pt-24">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-5 h-5 text-slate-400 shrink-0" />
          <input
            autoFocus
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Cari siswa, NIS, guru, kelas, mapel, nilai, modul ajar, dokumen, atau jurnal..."
            className="w-full bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
          />
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {!queryText.trim() ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Ketik kata kunci untuk mencari di seluruh data sekolah secara real-time.
            </div>
          ) : results.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Tidak ada data yang cocok dengan "{queryText}".
            </div>
          ) : (
            results.map((item) => (
              <button
                key={`${item.category}-${item.id}`}
                onClick={() => {
                  onNavigate(item.tab);
                  onClose();
                }}
                className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
              >
                <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                  {iconFor(item.category)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                    {item.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {item.category} · {item.subtitle}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
