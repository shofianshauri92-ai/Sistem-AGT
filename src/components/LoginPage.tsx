import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  Cloud,
  Smartphone,
  Moon,
  Sun,
  ArrowRight,
  GraduationCap,
  UserCog,
  CheckCircle2,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { SCHOOL_IDENTITY } from '../lib/firebase.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';

export const LoginPage: React.FC = () => {
  const {
    login,
    logout,
    continueAsGuru,
    authError,
    adminAccessNotice,
    firebaseUser,
    isDark,
    toggleTheme,
  } = useAuth();

  const [portalMode, setPortalMode] = useState<'guru' | 'admin'>('guru');

  const cachedSchool = useMemo(() => {
    try {
      const raw = localStorage.getItem('siguru_school_cache');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<typeof SCHOOL_IDENTITY>;
        return {
          name: parsed.name || SCHOOL_IDENTITY.name,
          shortName: parsed.shortName || SCHOOL_IDENTITY.shortName,
          region: parsed.region || SCHOOL_IDENTITY.region,
          logoUrl: parsed.logoUrl || SCHOOL_IDENTITY.logoUrl,
        };
      }
    } catch {
      // Ignore cache parse issues
    }
    return SCHOOL_IDENTITY;
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col lg:flex-row">
      {/* Left Brand & Campus Showcase */}
      <div className="relative lg:w-7/12 bg-[#0E294B] text-white flex flex-col justify-between p-6 sm:p-10 lg:p-14 overflow-hidden">
        <img
          src="/src/assets/images/campus_hero_banner_1797087465224.jpg"
          alt={`Lingkungan Kampus ${cachedSchool.name}`}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-25"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#0E294B]/95 via-[#0E294B]/85 to-blue-950/90" />

        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src={cachedSchool.logoUrl}
              alt={`Logo ${cachedSchool.name}`}
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-xl object-cover bg-white/10 border border-white/20 shadow-sm"
            />
            <div>
              <p className="text-sm font-semibold tracking-tight text-white">
                {cachedSchool.name}
              </p>
              <p className="text-xs text-blue-200">{cachedSchool.region}</p>
            </div>
          </div>

          <button
            onClick={toggleTheme}
            className="p-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
            title={isDark ? 'Mode Terang' : 'Mode Gelap'}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <div className="relative z-10 my-10 lg:my-0 max-w-xl">
          <p className="text-xs font-medium text-blue-200 tracking-wide">
            Platform Pendidikan Terintegrasi
          </p>
          <h1 className="mt-3 text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-tight [text-wrap:balance]">
            Sistem Administrasi Guru Terpadu
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-200 leading-relaxed max-w-lg">
            Kelola data siswa, kelas, absensi, penilaian, modul ajar, bank soal, jurnal mengajar, serta profil sekolah dalam satu database cloud terpusat yang tersinkronisasi antara laptop, tablet, dan smartphone.
          </p>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-white/15">
            <div className="flex items-start gap-2.5">
              <Cloud className="w-4 h-4 text-blue-300 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-white">Satu Database Pusat</p>
                <p className="text-xs text-blue-200 mt-0.5">Data real-time di seluruh perangkat</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Smartphone className="w-4 h-4 text-blue-300 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-white">Responsif & PWA</p>
                <p className="text-xs text-blue-200 mt-0.5">Siap dipasang di HP & Desktop</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-blue-300 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-white">Akses Berbasis Peran</p>
                <p className="text-xs text-blue-200 mt-0.5">Super Admin, Admin Sekolah & Guru</p>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-blue-200 flex flex-wrap items-center justify-between gap-3">
          <span>{cachedSchool.name}</span>
          <span>Kurikulum Merdeka & Kurikulum 2013</span>
        </div>
      </div>

      {/* Right Login Card */}
      <div className="lg:w-5/12 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-7 sm:p-8 shadow-sm">
          {/* Role Login Mode Switcher */}
          <div className="grid grid-cols-2 gap-1.5 p-1 mb-6 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setPortalMode('guru')}
              className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
                portalMode === 'guru'
                  ? 'bg-white dark:bg-slate-900 text-[#0E294B] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              <span>Portal Guru</span>
            </button>
            <button
              type="button"
              onClick={() => setPortalMode('admin')}
              className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
                portalMode === 'admin'
                  ? 'bg-[#0E294B] text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <UserCog className="w-4 h-4" />
              <span>Login Admin</span>
            </button>
          </div>

          <div className="flex items-center gap-3 mb-5">
            <img
              src={cachedSchool.logoUrl}
              alt={`Logo Resmi ${cachedSchool.name}`}
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-lg object-cover border border-slate-200 dark:border-slate-700"
            />
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {portalMode === 'admin' ? 'Masuk Administrator Sekolah' : 'Masuk ke Portal Guru'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {portalMode === 'admin'
                  ? 'Akses penuh seluruh fitur, manajemen akun & edit data sekolah'
                  : 'Gunakan akun Google resmi atau akun guru Anda'}
              </p>
            </div>
          </div>

          {portalMode === 'admin' && (
            <div className="mb-5 p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 space-y-2 text-xs">
              <p className="font-semibold text-[#0E294B] dark:text-blue-300 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-blue-600" />
                Hak Akses Penuh Administrator:
              </p>
              <ul className="space-y-1 text-slate-600 dark:text-slate-300">
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Lihat & kelola seluruh fitur dan data lintas guru</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Edit Profil Sekolah, NPSN, Kepala Sekolah & Logo</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Edit & hapus Data Kelas, Siswa, Tahun Ajaran & Akun</span>
                </li>
              </ul>
            </div>
          )}

          {authError && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {authError}
            </div>
          )}

          {adminAccessNotice && firebaseUser ? (
            <div className="mb-4 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 space-y-3">
              <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                {adminAccessNotice}
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={continueAsGuru}
                  className="flex-1 px-3 py-2 rounded-lg bg-[#0E294B] text-white text-xs font-semibold hover:bg-blue-900"
                >
                  Masuk ke Portal Guru
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-amber-300 dark:border-amber-700 text-xs font-medium text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/40"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Ganti Akun
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => login(portalMode)}
              className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-lg bg-[#0E294B] hover:bg-blue-900 text-white font-semibold text-sm transition-colors shadow-sm cursor-pointer"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path
                  fill="#EA4335"
                  d="M12 5c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.09 14.97 0 12 0 7.39 0 3.41 2.68 1.46 6.6l3.66 2.84C6 6.72 8.77 5 12 5z"
                />
                <path
                  fill="#4285F4"
                  d="M23.74 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.59c-.28 1.52-1.14 2.8-2.43 3.66l3.73 2.9c2.18-2.01 3.85-4.97 3.85-8.77z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.12 14.44c-.23-.68-.36-1.41-.36-2.17s.13-1.49.36-2.17L1.46 7.26C.53 9.11 0 11.2 0 13.4c0 2.2.53 4.29 1.46 6.14l3.66-2.84z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.73-2.9c-1.07.72-2.44 1.15-4.22 1.15-3.23 0-6-2.18-6.98-5.11l-3.66 2.84C3.41 21.32 7.39 24 12 24z"
                />
              </svg>
              <span>
                {portalMode === 'admin' ? 'Masuk Admin dengan Akun Google' : 'Masuk dengan Akun Google'}
              </span>
              <ArrowRight className="w-4 h-4 ml-auto" />
            </button>
          )}

          <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
              <span>Ingin pasang di HP / Desktop?</span>
              <PWAInstallButton compact />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Seluruh sesi login diamankan melalui autentikasi terenkripsi. Perubahan data dari laptop maupun ponsel tersimpan ke satu database sekolah yang sama.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
