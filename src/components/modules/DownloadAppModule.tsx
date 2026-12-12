import React, { useState } from 'react';
import {
  Smartphone,
  Laptop,
  Download,
  FileCode,
  CheckCircle2,
  Terminal,
  ExternalLink,
  ShieldCheck,
  Cpu,
  HelpCircle,
  Package,
  Sparkles,
  GitBranch,
  Github,
  Copy,
  Check,
} from 'lucide-react';
import JSZip from 'jszip';
import { useAuth } from '../../context/AuthContext.tsx';
import { SCHOOL_IDENTITY } from '../../lib/firebase.ts';
import { usePWAInstall } from '../../hooks/usePWAInstall.ts';

export const DownloadAppModule: React.FC = () => {
  const { userProfile } = useAuth();
  const { isInstallable, install, isIOS } = usePWAInstall();
  const [activeTab, setActiveTab] = useState<'github' | 'exe' | 'apk' | 'pwa'>('github');
  const [isGeneratingExe, setIsGeneratingExe] = useState(false);
  const [isGeneratingApk, setIsGeneratingApk] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const appOrigin = window.location.origin;

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(label);
    setTimeout(() => setCopiedCode(null), 2500);
  };

  const workflowYmlCode = `name: Build Native Apps (APK & EXE)

on:
  push:
    branches: [ "main", "master" ]
  workflow_dispatch:

jobs:
  build-windows-exe:
    name: Build Windows EXE
    runs-on: windows-latest
    steps:
      - name: Checkout Repository
        uses: actions/checkout@v4
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 20
      - name: Install & Build EXE
        run: |
          npm install
          npm run build
          npx electron-builder --win --publish never
      - name: Upload Windows EXE
        uses: actions/upload-artifact@v4
        with:
          name: SiGuru-Windows-EXE
          path: dist_exe/*.exe`;

  const handleDownloadWindowsPackage = async () => {
    setIsGeneratingExe(true);
    try {
      const zip = new JSZip();

      const packageJson = {
        name: "siguru-sman1-desktop",
        productName: "SiGuru SMAN 1 Cilamaya",
        version: "1.0.0",
        main: "main.js",
        scripts: { start: "electron .", build: "electron-builder" },
        build: {
          appId: "id.sch.sman1cilamaya.siguru.desktop",
          win: { target: ["nsis", "portable"] },
          directories: { output: "dist_exe" }
        },
        devDependencies: { "electron": "^33.0.0", "electron-builder": "^25.1.8" }
      };

      const mainJs = `const { app, BrowserWindow, shell } = require('electron');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: 1366, height: 768,
    title: 'SiGuru SMAN 1 Cilamaya',
    webPreferences: { nodeIntegration: false, contextIsolation: true }
  });
  win.loadURL('${appOrigin}');
  win.setMenuBarVisibility(false);
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
}
app.whenReady().then(createWindow);`;

      zip.file('package.json', JSON.stringify(packageJson, null, 2));
      zip.file('main.js', mainJs);

      const content = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'SiGuru-Windows-EXE-Package.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setDownloadSuccess('Paket Windows EXE berhasil diunduh!');
      setTimeout(() => setDownloadSuccess(null), 4000);
    } finally {
      setIsGeneratingExe(false);
    }
  };

  const handleDownloadAndroidPackage = async () => {
    setIsGeneratingApk(true);
    try {
      const zip = new JSZip();
      const capacitorConfig = {
        appId: "id.sch.sman1cilamaya.siguru",
        appName: "SiGuru SMAN 1",
        webDir: "dist",
        server: { url: appOrigin, cleartext: true }
      };
      zip.file('capacitor.config.json', JSON.stringify(capacitorConfig, null, 2));

      const content = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'SiGuru-Android-APK-Package.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setDownloadSuccess('Paket Android APK berhasil diunduh!');
      setTimeout(() => setDownloadSuccess(null), 4000);
    } finally {
      setIsGeneratingApk(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Header */}
      <div className="relative overflow-hidden bg-gradient-to-r from-[#0E294B] to-blue-900 rounded-2xl p-6 md:p-8 text-white shadow-xl">
        <div className="absolute right-4 -bottom-10 opacity-10 pointer-events-none">
          <Github className="w-64 h-64" />
        </div>
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/30 text-blue-200 text-xs font-semibold mb-3 border border-blue-400/20">
            <GitBranch className="w-3.5 h-3.5" />
            GitHub CI/CD Automation (.APK & .EXE)
          </span>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
            Pembuatan File APK dan EXE Otomatis Melalui GitHub
          </h1>
          <p className="mt-2 text-sm text-blue-100/90">
            {SCHOOL_IDENTITY.name} dilengkapi dengan workflow GitHub Actions. Setiap kali proyek ini didorong (push) ke GitHub, sistem awan GitHub akan otomatis mengompilasi file installer <strong>.EXE</strong> untuk laptop Windows dan menyiapkan paket <strong>.APK</strong> untuk HP Android.
          </p>
        </div>
      </div>

      {downloadSuccess && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-sm font-semibold shadow-sm">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{downloadSuccess}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap border-b border-slate-200 dark:border-slate-800 gap-2">
        <button
          onClick={() => setActiveTab('github')}
          className={`flex items-center gap-2 pb-3 px-4 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'github'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400'
              : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <Github className="w-4 h-4" />
          <span>GitHub Actions (Otomatis)</span>
        </button>
        <button
          onClick={() => setActiveTab('exe')}
          className={`flex items-center gap-2 pb-3 px-4 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'exe'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400'
              : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <Laptop className="w-4 h-4" />
          <span>Paket Laptop (.EXE)</span>
        </button>
        <button
          onClick={() => setActiveTab('apk')}
          className={`flex items-center gap-2 pb-3 px-4 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'apk'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400'
              : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <Smartphone className="w-4 h-4" />
          <span>Paket HP (.APK)</span>
        </button>
        <button
          onClick={() => setActiveTab('pwa')}
          className={`flex items-center gap-2 pb-3 px-4 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'pwa'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400'
              : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <Download className="w-4 h-4" />
          <span>Instalasi Kilat PWA</span>
        </button>
      </div>

      {/* GitHub Actions Tab */}
      {activeTab === 'github' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold">
                  <Github className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Cara Kerja Build APK & EXE via GitHub Actions
                  </h2>
                  <p className="text-xs text-slate-500">
                    Proyek ini sudah dikonfigurasi dengan file <code>.github/workflows/build-apps.yml</code>.
                  </p>
                </div>
              </div>

              <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                  <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-xs flex items-center justify-center">1</span>
                    Unggah Repositori ke GitHub
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Unggah seluruh folder proyek kode sumber ini ke akun GitHub Anda (publik maupun privat).
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                  <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-xs flex items-center justify-center">2</span>
                    Proses Build Otomatis
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Masuk ke menu <strong>Actions</strong> di repositori GitHub Anda. GitHub Actions akan secara otomatis menjalankan mesin virtual Windows & Ubuntu untuk merakit file <code>.exe</code> dan menyiapkan artefak aplikasi.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                  <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-xs flex items-center justify-center">3</span>
                    Unduh File Installer Jadi
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Setelah proses build selesai (berwarna hijau), unduh file <strong>Artifact</strong> berupa installer <code>.exe</code> untuk dibagikan kepada para guru SMAN 1 Cilamaya.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Workflow Code Preview */}
          <div className="space-y-6">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                  <FileCode className="w-4 h-4 text-blue-600" />
                  <span>build-apps.yml</span>
                </div>
                <button
                  onClick={() => handleCopy(workflowYmlCode, 'wf')}
                  className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200"
                >
                  {copiedCode === 'wf' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCode === 'wf' ? 'Disalin!' : 'Salin'}</span>
                </button>
              </div>
              <pre className="p-3 rounded-lg bg-slate-950 text-cyan-400 font-mono text-[11px] overflow-x-auto max-h-72">
                {workflowYmlCode}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* Windows EXE Tab */}
      {activeTab === 'exe' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 md:p-8 shadow-sm space-y-6">
          <div className="max-w-xl space-y-3">
            <div className="w-12 h-12 rounded-xl bg-blue-600/10 text-blue-600 flex items-center justify-center font-bold">
              <Laptop className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Unduh Bundel Konfigurasi Windows EXE
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Unduh bundel konfigurasi pembungkus Electron untuk merakit file <code>.exe</code> di laptop Windows atau via GitHub Actions.
            </p>
          </div>
          <button
            onClick={handleDownloadWindowsPackage}
            disabled={isGeneratingExe}
            className="inline-flex items-center gap-2 py-3 px-5 rounded-xl bg-blue-600 text-white font-semibold text-sm hover:bg-blue-700 shadow-md transition disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>{isGeneratingExe ? 'Membuat Bundel...' : 'Unduh Bundel Proyek Windows EXE (ZIP)'}</span>
          </button>
        </div>
      )}

      {/* Android APK Tab */}
      {activeTab === 'apk' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 md:p-8 shadow-sm space-y-6">
          <div className="max-w-xl space-y-3">
            <div className="w-12 h-12 rounded-xl bg-emerald-600/10 text-emerald-600 flex items-center justify-center font-bold">
              <Smartphone className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Unduh Konfigurasi Android APK & Capacitor
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Gunakan konfigurasi ini untuk mendistribusikan aplikasi ke perangkat Android.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {isInstallable && (
              <button
                onClick={install}
                className="inline-flex items-center gap-2 py-3 px-5 rounded-xl bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 shadow-md transition"
              >
                <Smartphone className="w-4 h-4" />
                <span>Instal Langsung di HP Android (WebAPK)</span>
              </button>
            )}
            <button
              onClick={handleDownloadAndroidPackage}
              disabled={isGeneratingApk}
              className="inline-flex items-center gap-2 py-3 px-5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm hover:bg-slate-800 transition disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>{isGeneratingApk ? 'Membuat Bundel...' : 'Unduh Bundel Android APK (ZIP)'}</span>
            </button>
          </div>
        </div>
      )}

      {/* PWA Quick Install Tab */}
      {activeTab === 'pwa' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 md:p-8 shadow-sm space-y-6">
          <div className="max-w-xl space-y-3">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Pemasangan Instan PWA (Tanpa Repot Kompilasi)
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Aplikasi ini sudah mendukung PWA penuh. Cukup buka browser dan pilih "Instal Aplikasi" untuk mendapatkan pengalaman setara aplikasi native.
            </p>
          </div>
          {isInstallable && (
            <button
              onClick={install}
              className="inline-flex items-center gap-2 py-3 px-5 rounded-xl bg-blue-600 text-white font-semibold text-sm hover:bg-blue-700 shadow-md transition"
            >
              <Download className="w-4 h-4" />
              <span>Pasang Aplikasi Sekarang</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
