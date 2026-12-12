import React, { useState } from 'react';
import { Download, Smartphone, Laptop, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        onClick={handleClick}
        className={`inline-flex items-center gap-2 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 ${
          compact ? 'px-3 py-1.5 text-xs' : 'px-3.5 py-2 text-xs sm:text-sm'
        }`}
        title="Pasang aplikasi di perangkat (Android, iPhone, Windows)"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{isIOS ? 'Pasang di iOS' : 'Pasang Aplikasi'}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Pasang Aplikasi SiGuru SMAN 1 Cilamaya
              </h3>
              <button
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Aplikasi ini mendukung instalasi langsung (PWA) sehingga tampil seperti aplikasi native di layar utama HP maupun Desktop Windows tanpa perlu mengunduh file terpisah.
            </p>
            <div className="mt-4 space-y-3 text-xs text-slate-700 dark:text-slate-300">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white mb-1">
                  <Smartphone className="w-4 h-4 text-blue-600" />
                  <span>Android (Chrome) & iPhone (Safari)</span>
                </div>
                <p>
                  • Android Chrome: Ketuk menu <strong>⋮</strong> lalu pilih <strong>Instal aplikasi / Tambahkan ke Layar Utama</strong>.<br />
                  • iPhone Safari: Ketuk ikon <strong>Bagikan (Share)</strong> lalu pilih <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>.
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white mb-1">
                  <Laptop className="w-4 h-4 text-blue-600" />
                  <span>Windows / macOS (Chrome / Edge)</span>
                </div>
                <p>
                  Klik ikon <strong>Instal Aplikasi</strong> di sebelah kanan bilah alamat browser (atau menu <strong>⋮ → Simpan dan bagikan → Instal halaman sebagai aplikasi</strong>) untuk membuat pintasan aplikasi Windows.
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full py-2.5 rounded-lg bg-[#0E294B] text-white text-sm font-medium hover:bg-blue-900 transition-colors"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};
