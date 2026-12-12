import React, { useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { DataProvider } from './context/DataContext.tsx';
import { LoginPage } from './components/LoginPage.tsx';
import { Layout } from './components/Layout.tsx';
import { DashboardModule } from './components/modules/DashboardModule.tsx';
import { StudentsModule } from './components/modules/StudentsModule.tsx';
import { ClassesSubjectsModule } from './components/modules/ClassesSubjectsModule.tsx';
import { AttendanceModule } from './components/modules/AttendanceModule.tsx';
import { GradesModule } from './components/modules/GradesModule.tsx';
import { TeachingModulesModule } from './components/modules/TeachingModulesModule.tsx';
import { BankQuestionsModule } from './components/modules/BankQuestionsModule.tsx';
import { ReportsModule } from './components/modules/ReportsModule.tsx';
import { JournalsModule } from './components/modules/JournalsModule.tsx';
import { DocumentArchiveModule } from './components/modules/DocumentArchiveModule.tsx';
import { ImportExportCenterModule } from './components/modules/ImportExportCenterModule.tsx';
import { TeacherAdminModule } from './components/modules/TeacherAdminModule.tsx';
import { SchoolProfileModule } from './components/modules/SchoolProfileModule.tsx';
import { AcademicSettingsModule } from './components/modules/AcademicSettingsModule.tsx';
import { DownloadAppModule } from './components/modules/DownloadAppModule.tsx';
import { SCHOOL_IDENTITY } from './lib/firebase.ts';
import type { TabId } from './types/index.ts';

const AppShell: React.FC = () => {
  const { authReady, firebaseUser, userProfile, adminAccessNotice, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-6">
        <img
          src={SCHOOL_IDENTITY.logoUrl}
          alt="Logo SMAN 1 Cilamaya"
          className="w-16 h-16 rounded-2xl object-cover shadow-md mb-4"
        />
        <p className="text-sm font-bold text-[#0E294B] dark:text-white">
          Memuat Sistem Administrasi Guru Terpadu...
        </p>
        <p className="text-xs text-slate-500 mt-1">{SCHOOL_IDENTITY.name}</p>
      </div>
    );
  }

  if (!firebaseUser || !userProfile || adminAccessNotice) {
    return <LoginPage />;
  }

  if (userProfile.status === 'inactive') {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center shadow-lg space-y-4">
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">
            Akun Dinonaktifkan
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Akun Anda ({userProfile.email}) saat ini berstatus nonaktif. Silakan hubungi Admin Sekolah atau Super Admin {SCHOOL_IDENTITY.shortName}.
          </p>
          <button
            onClick={logout}
            className="px-4 py-2 rounded-lg bg-[#0E294B] text-white text-xs font-semibold"
          >
            Keluar
          </button>
        </div>
      </div>
    );
  }

  const renderModule = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardModule onNavigate={setActiveTab} />;
      case 'students':
        return <StudentsModule />;
      case 'classes':
        return <ClassesSubjectsModule />;
      case 'attendance':
        return <AttendanceModule />;
      case 'grades':
        return <GradesModule />;
      case 'modules':
        return <TeachingModulesModule />;
      case 'bank_questions':
        return <BankQuestionsModule />;
      case 'reports':
        return <ReportsModule />;
      case 'journals':
        return <JournalsModule />;
      case 'archive':
        return <DocumentArchiveModule />;
      case 'import_export':
        return <ImportExportCenterModule />;
      case 'teachers':
        return <TeacherAdminModule />;
      case 'school':
        return <SchoolProfileModule />;
      case 'settings':
        return <AcademicSettingsModule />;
      case 'download_app':
        return <DownloadAppModule />;
      default:
        return <DashboardModule onNavigate={setActiveTab} />;
    }
  };

  return (
    <Layout activeTab={activeTab} onSelectTab={setActiveTab}>
      {renderModule()}
    </Layout>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <DataProvider>
          <AppShell />
        </DataProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
