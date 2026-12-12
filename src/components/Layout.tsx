import React, { useState } from 'react';
import {
  LayoutDashboard,
  Users,
  School,
  CalendarCheck,
  Award,
  BookOpen,
  HelpCircle,
  FileSpreadsheet,
  NotebookPen,
  FolderArchive,
  ArrowLeftRight,
  UserCog,
  Building2,
  Settings,
  Smartphone,
  Search,
  Bell,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { doc, updateDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext.tsx';
import { useData } from '../context/DataContext.tsx';
import { db } from '../lib/firebase.ts';
import type { TabId } from '../types/index.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { GlobalSearchModal } from './GlobalSearchModal.tsx';
import { OfflineIndicator } from './OfflineIndicator.tsx';

interface NavItem {
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'Utama' },
  { id: 'school', label: 'Data & Profil Sekolah', icon: Building2, group: 'Data Master' },
  { id: 'students', label: 'Data Siswa', icon: Users, group: 'Data Master' },
  { id: 'classes', label: 'Kelas, Mapel & Jadwal', icon: School, group: 'Data Master' },
  { id: 'attendance', label: 'Absensi Siswa', icon: CalendarCheck, group: 'Pembelajaran' },
  { id: 'grades', label: 'Penilaian & Asesmen', icon: Award, group: 'Pembelajaran' },
  { id: 'modules', label: 'Modul Ajar & Perangkat', icon: BookOpen, group: 'Pembelajaran' },
  { id: 'bank_questions', label: 'Bank Soal & Ujian', icon: HelpCircle, group: 'Pembelajaran' },
  { id: 'journals', label: 'Jurnal Mengajar', icon: NotebookPen, group: 'Laporan & Arsip' },
  { id: 'reports', label: 'Laporan Hasil Belajar', icon: FileSpreadsheet, group: 'Laporan & Arsip' },
  { id: 'archive', label: 'Arsip Dokumen', icon: FolderArchive, group: 'Laporan & Arsip' },
  { id: 'download_app', label: 'Unduh APK & EXE', icon: Smartphone, group: 'Utilitas' },
  { id: 'import_export', label: 'Pusat Import & Export', icon: ArrowLeftRight, group: 'Utilitas' },
  { id: 'teachers', label: 'Admin Guru & Akun', icon: UserCog, group: 'Utilitas' },
  { id: 'settings', label: 'Tahun Ajaran & Log', icon: Settings, group: 'Utilitas' },
];

export const Layout: React.FC<{
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  children: React.ReactNode;
}> = ({ activeTab, onSelectTab, children }) => {
  const { userProfile, role, isDark, toggleTheme, logout } = useAuth();
  const { schoolProfile, activeSchoolYear, notifications, toasts, dismissToast } = useData();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const unreadNotifs = notifications.filter((n) => !n.isRead);
  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];

  const roleLabel =
    role === 'super_admin' ? 'Super Admin' : role === 'admin_sekolah' ? 'Admin Sekolah' : 'Guru';

  const groups = ['Utama', 'Data Master', 'Pembelajaran', 'Laporan & Arsip', 'Utilitas'];

  const renderNavLinks = (onAfterClick?: () => void) => (
    <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
      {groups.map((grp) => (
        <div key={grp}>
          <p className="px-3 mb-1.5 text-[11px] font-semibold text-blue-200/70 tracking-wide">
            {grp}
          </p>
          <div className="space-y-0.5">
            {NAV_ITEMS.filter((item) => item.group === grp).map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectTab(item.id);
                    if (onAfterClick) onAfterClick();
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-200 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0E294B] text-white border-r border-slate-800 no-print">
        <div className="flex items-center gap-3 px-4 py-4 border-b border-white/10">
          <img
            src={schoolProfile.logoUrl}
            alt={`Logo ${schoolProfile.shortName}`}
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-lg object-cover bg-white shrink-0"
          />
          <div className="min-w-0">
            <p className="text-sm font-bold text-white truncate">SiGuru Terpadu</p>
            <p className="text-[11px] text-blue-200 truncate">{schoolProfile.shortName}</p>
          </div>
        </div>

        {activeSchoolYear && (
          <div className="mx-3 mt-3 px-3 py-2 rounded-lg bg-white/10 text-xs">
            <p className="text-blue-200 text-[11px]">Periode Aktif</p>
            <p className="font-semibold text-white truncate">
              {activeSchoolYear.name} · {activeSchoolYear.semester}
            </p>
          </div>
        )}

        {renderNavLinks()}

        <div className="p-3 border-t border-white/10">
          <div className="flex items-center gap-2.5 px-2 py-2">
            {userProfile?.photoUrl ? (
              <img
                src={userProfile.photoUrl}
                alt={userProfile.displayName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-xs font-bold text-white shrink-0">
                {(userProfile?.displayName || 'G').slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate">
                {userProfile?.displayName || 'Guru'}
              </p>
              <p className="text-[11px] text-blue-200 truncate">{roleLabel}</p>
            </div>
            <button
              onClick={logout}
              title="Keluar"
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Slide-Out Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-[#0E294B] text-white flex flex-col h-full shadow-2xl">
            <div className="flex items-center justify-between px-4 py-4 border-b border-white/10">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={schoolProfile.logoUrl}
                  alt={`Logo ${schoolProfile.shortName}`}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-lg object-cover shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">SiGuru Terpadu</p>
                  <p className="text-[11px] text-blue-200 truncate">{schoolProfile.shortName}</p>
                </div>
              </div>
              <button
                onClick={() => setDrawerOpen(false)}
                className="p-2 rounded-lg text-slate-300 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavLinks(() => setDrawerOpen(false))}
            <div className="p-4 border-t border-white/10 flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">{userProfile?.displayName}</p>
                <p className="text-[11px] text-blue-200">{roleLabel}</p>
              </div>
              <button
                onClick={logout}
                className="px-3 py-1.5 rounded-lg bg-white/10 text-xs font-medium text-white"
              >
                Keluar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Wrapper */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar (Clean 3-Zone Contract) */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 lg:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <img
              src={schoolProfile.logoUrl}
              alt={`Logo ${schoolProfile.shortName}`}
              referrerPolicy="no-referrer"
              className="lg:hidden w-8 h-8 rounded-lg object-cover shrink-0"
            />
            <h1 className="text-base lg:text-lg font-bold text-slate-900 dark:text-white truncate">
              {activeNav.label}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              onClick={() => setSearchOpen(true)}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-500 dark:text-slate-300 hover:border-blue-500 transition-colors"
            >
              <Search className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Pencarian Global</span>
            </button>

            <div className="relative">
              <button
                onClick={() => setNotifOpen((p) => !p)}
                className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Notifikasi"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifs.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-blue-600 text-[10px] font-bold text-white flex items-center justify-center">
                    {unreadNotifs.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl p-3 z-50">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      Notifikasi & Pengingat
                    </p>
                    <button
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-slate-400 hover:text-slate-700"
                    >
                      Tutup
                    </button>
                  </div>
                  <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 mt-1">
                    {notifications.length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-500">
                        Belum ada notifikasi baru.
                      </p>
                    ) : (
                      notifications.slice(0, 8).map((n) => (
                        <button
                          key={n.id}
                          onClick={async () => {
                            if (!n.isRead) {
                              await updateDoc(doc(db, 'notifications', n.id), { isRead: true });
                            }
                            if (n.linkTab) {
                              onSelectTab(n.linkTab as TabId);
                            }
                            setNotifOpen(false);
                          }}
                          className={`w-full text-left py-2.5 px-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                            !n.isRead ? 'bg-blue-50/50 dark:bg-blue-950/30' : ''
                          }`}
                        >
                          <p className="text-xs font-semibold text-slate-900 dark:text-white">
                            {n.title}
                          </p>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                            {n.message}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              title={isDark ? 'Mode Terang' : 'Mode Gelap'}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="hidden sm:block">
              <PWAInstallButton compact />
            </div>
          </div>
        </header>

        {/* Viewport Content */}
        <main className="flex-1 p-4 sm:p-6 pb-20 lg:pb-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation (4 destinations, compact <= 15% viewport height) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-4 items-center pb-safe no-print">
        {[
          { id: 'dashboard' as TabId, label: 'Beranda', icon: LayoutDashboard },
          { id: 'students' as TabId, label: 'Siswa', icon: Users },
          { id: 'attendance' as TabId, label: 'Absensi', icon: CalendarCheck },
          { id: 'grades' as TabId, label: 'Nilai', icon: Award },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`flex flex-col items-center justify-center h-full text-[11px] font-medium transition-colors ${
                active ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Toast Stack */}
      <div className="fixed bottom-16 lg:bottom-5 right-4 z-50 space-y-2 max-w-sm no-print">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`flex items-center gap-2.5 px-4 py-3 rounded-lg shadow-lg border text-xs font-medium ${
              t.type === 'error'
                ? 'bg-red-600 text-white border-red-700'
                : 'bg-[#0E294B] text-white border-blue-800'
            }`}
          >
            {t.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            )}
            <span className="flex-1">{t.text}</span>
            <button onClick={() => dismissToast(t.id)} className="text-white/70 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} onNavigate={onSelectTab} />
      <OfflineIndicator />
    </div>
  );
};
