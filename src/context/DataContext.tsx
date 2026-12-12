import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  clampStr,
  db,
  DEFAULT_SCHOOL_PROFILE,
  generateSafeId,
  getAdminInviteId,
  handleFirestoreError,
  OperationType,
  SCHOOL_IDENTITY,
} from '../lib/firebase.ts';
import { useAuth } from './AuthContext.tsx';
import type {
  ActivityLog,
  AdminInvite,
  Announcement,
  AppNotification,
  Assessment,
  AttendanceRecord,
  BankQuestion,
  Grade,
  ImportExportHistory,
  LessonJournal,
  Schedule,
  SchoolClass,
  SchoolProfile,
  SchoolYear,
  Student,
  Subject,
  TeacherProfile,
  TeachingDocument,
  TeachingModule,
  UserProfile,
} from '../types/index.ts';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface DataContextValue {
  schoolProfile: SchoolProfile;
  adminInvites: AdminInvite[];
  loadingData: boolean;
  usersList: UserProfile[];
  teachers: TeacherProfile[];
  schoolYears: SchoolYear[];
  activeSchoolYear: SchoolYear | undefined;
  classes: SchoolClass[];
  students: Student[];
  subjects: Subject[];
  schedules: Schedule[];
  attendance: AttendanceRecord[];
  assessments: Assessment[];
  grades: Grade[];
  teachingModules: TeachingModule[];
  bankQuestions: BankQuestion[];
  lessonJournals: LessonJournal[];
  teachingDocuments: TeachingDocument[];
  announcements: Announcement[];
  notifications: AppNotification[];
  activityLogs: ActivityLog[];
  importExportHistories: ImportExportHistory[];
  toasts: ToastMessage[];
  pushToast: (text: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  createItem: (colName: string, data: Record<string, unknown>, idPrefix?: string, summary?: string) => Promise<string>;
  updateItem: (colName: string, id: string, data: Record<string, unknown>, summary?: string) => Promise<void>;
  deleteItem: (colName: string, id: string, summary?: string) => Promise<void>;
  updateSchoolProfile: (updates: Partial<SchoolProfile>) => Promise<void>;
  addAdminInvite: (email: string, role: 'admin_sekolah' | 'super_admin', note?: string) => Promise<void>;
  removeAdminInvite: (inviteId: string) => Promise<void>;
  saveTeacherRecord: (input: {
    teacherId?: string;
    userUid?: string;
    fullName: string;
    phone?: string;
    photoUrl?: string;
    nip?: string;
    nuptk?: string;
    pangkatGolongan?: string;
    jabatan?: string;
    pendidikan?: string;
    bebanMengajarJam?: number;
    riwayatPelatihan?: string;
    role: 'super_admin' | 'admin_sekolah' | 'guru';
    status: 'active' | 'inactive';
  }) => Promise<void>;
  deleteTeacherAndAccount: (params: {
    teacherId?: string;
    userUid?: string;
    displayName?: string;
  }) => Promise<void>;
  logActivity: (action: string, moduleName: string, summary: string, targetId?: string) => Promise<void>;
  recordImportExport: (entry: Omit<ImportExportHistory, 'id' | 'ownerUid' | 'actorName' | 'createdAt'>) => Promise<void>;
  uploadCentralizedFile: (
    file: File,
    meta: {
      title: string;
      category: string;
      folder?: string;
      extractedText?: string;
      schoolYearId?: string;
      subjectId?: string;
      classId?: string;
    }
  ) => Promise<string>;
  downloadCentralizedFile: (docMeta: TeachingDocument) => Promise<Blob>;
  deleteCentralizedFile: (docMeta: TeachingDocument) => Promise<void>;
  seedDemoData: () => Promise<void>;
  setActiveSchoolYear: (yearId: string) => Promise<void>;
}

const DataContext = createContext<DataContextValue | null>(null);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { authReady, firebaseUser, userProfile, isAdmin } = useAuth();
  const [loadingData, setLoadingData] = useState(true);
  const [schoolProfile, setSchoolProfile] = useState<SchoolProfile>(DEFAULT_SCHOOL_PROFILE);
  const [adminInvites, setAdminInvites] = useState<AdminInvite[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [teachers, setTeachers] = useState<TeacherProfile[]>([]);
  const [schoolYears, setSchoolYears] = useState<SchoolYear[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [teachingModules, setTeachingModules] = useState<TeachingModule[]>([]);
  const [bankQuestions, setBankQuestions] = useState<BankQuestion[]>([]);
  const [lessonJournals, setLessonJournals] = useState<LessonJournal[]>([]);
  const [teachingDocuments, setTeachingDocuments] = useState<TeachingDocument[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [importExportHistories, setImportExportHistories] = useState<ImportExportHistory[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((text: string, type: ToastMessage['type'] = 'success') => {
    const id = generateSafeId('toast');
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    if (!authReady || !firebaseUser || !userProfile) {
      setLoadingData(false);
      return;
    }

    const uid = firebaseUser.uid;
    setLoadingData(true);
    const unsubs: (() => void)[] = [];

    const subscribeCol = <T extends { id: string }>(
      colName: string,
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      ownerField?: string,
      maxLimit = 300
    ) => {
      const baseRef = collection(db, colName);
      const q =
        !isAdmin && ownerField
          ? query(baseRef, where(ownerField, '==', uid), limit(maxLimit))
          : query(baseRef, limit(maxLimit));
      const unsub = onSnapshot(
        q,
        (snap) => {
          const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) }) as T);
          setter(items);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, colName);
        }
      );
      unsubs.push(unsub);
    };

    subscribeCol<UserProfile>('users', setUsersList, 'uid', 150);
    subscribeCol<TeacherProfile>('teacher_profiles', setTeachers, undefined, 150);
    subscribeCol<SchoolYear>('school_years', setSchoolYears, undefined, 50);
    subscribeCol<SchoolClass>('classes', setClasses, undefined, 150);
    subscribeCol<Student>('students', setStudents, undefined, 500);
    subscribeCol<Subject>('subjects', setSubjects, undefined, 250);
    subscribeCol<Schedule>('schedules', setSchedules, undefined, 250);
    subscribeCol<AttendanceRecord>('attendance', setAttendance, 'ownerUid', 500);
    subscribeCol<Assessment>('assessments', setAssessments, 'ownerUid', 250);
    subscribeCol<Grade>('grades', setGrades, 'ownerUid', 500);
    subscribeCol<TeachingModule>('teaching_modules', setTeachingModules, 'ownerUid', 200);
    subscribeCol<BankQuestion>('bank_questions', setBankQuestions, 'ownerUid', 300);
    subscribeCol<LessonJournal>('lesson_journals', setLessonJournals, 'ownerUid', 250);
    subscribeCol<TeachingDocument>('teaching_documents', setTeachingDocuments, 'ownerUid', 250);
    subscribeCol<Announcement>('announcements', setAnnouncements, undefined, 50);
    subscribeCol<AppNotification>('notifications', setNotifications, 'recipientUid', 100);
    subscribeCol<ActivityLog>('activity_logs', setActivityLogs, 'actorUid', 100);
    subscribeCol<ImportExportHistory>('import_export_histories', setImportExportHistories, 'ownerUid', 100);

    const unsubSchool = onSnapshot(
      query(collection(db, 'school_profile'), limit(5)),
      (snap) => {
        const mainDoc = snap.docs.find((d) => d.id === 'main') || snap.docs[0];
        if (mainDoc) {
          const merged: SchoolProfile = {
            ...DEFAULT_SCHOOL_PROFILE,
            ...(mainDoc.data() as Partial<SchoolProfile>),
            id: mainDoc.id,
          };
          setSchoolProfile(merged);
          try {
            localStorage.setItem(
              'siguru_school_cache',
              JSON.stringify({
                name: merged.name,
                shortName: merged.shortName,
                region: merged.region,
                logoUrl: merged.logoUrl,
              })
            );
          } catch {
            // Ignore localStorage quota errors
          }
        } else {
          setSchoolProfile(DEFAULT_SCHOOL_PROFILE);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'school_profile');
      }
    );
    unsubs.push(unsubSchool);

    if (isAdmin) {
      subscribeCol<AdminInvite>('admin_invites', setAdminInvites, undefined, 100);
    } else {
      setAdminInvites([]);
    }

    setLoadingData(false);
    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, firebaseUser, userProfile, isAdmin]);

  const activeSchoolYear = useMemo(() => {
    return schoolYears.find((y) => y.isActive) || schoolYears[0];
  }, [schoolYears]);

  const logActivity = useCallback(
    async (action: string, moduleName: string, summary: string, targetId?: string) => {
      if (!firebaseUser) return;
      const logId = generateSafeId('log');
      try {
        await setDoc(doc(db, 'activity_logs', logId), {
          actorUid: firebaseUser.uid,
          actorName: clampStr(userProfile?.displayName || firebaseUser.email || 'Guru', 150),
          action: clampStr(action, 60),
          module: clampStr(moduleName, 60),
          targetId: clampStr(targetId || '', 128),
          summary: clampStr(summary, 500),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Audit log skipped:', err);
      }
    },
    [firebaseUser, userProfile]
  );

  const createItem = useCallback(
    async (colName: string, data: Record<string, unknown>, idPrefix = 'item', summary?: string) => {
      if (!firebaseUser) throw new Error('Sesi belum masuk.');
      const docId = generateSafeId(idPrefix);
      try {
        await setDoc(doc(db, colName, docId), {
          ...data,
          ownerUid: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (summary) {
          await logActivity('Tambah', colName, summary, docId);
        }
        return docId;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `${colName}/${docId}`);
      }
    },
    [firebaseUser, logActivity]
  );

  const updateItem = useCallback(
    async (colName: string, id: string, data: Record<string, unknown>, summary?: string) => {
      try {
        await updateDoc(doc(db, colName, id), {
          ...data,
          updatedAt: serverTimestamp(),
        });
        if (summary) {
          await logActivity('Ubah', colName, summary, id);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `${colName}/${id}`);
      }
    },
    [logActivity]
  );

  const deleteItem = useCallback(
    async (colName: string, id: string, summary?: string) => {
      try {
        await deleteDoc(doc(db, colName, id));
        if (summary) {
          await logActivity('Hapus', colName, summary, id);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `${colName}/${id}`);
      }
    },
    [logActivity]
  );

  const updateSchoolProfile = useCallback(
    async (updates: Partial<SchoolProfile>) => {
      if (!firebaseUser) throw new Error('Sesi belum masuk.');
      const merged = { ...schoolProfile, ...updates };
      const payload = {
        name: clampStr(merged.name, 150) || DEFAULT_SCHOOL_PROFILE.name,
        shortName: clampStr(merged.shortName, 60) || DEFAULT_SCHOOL_PROFILE.shortName,
        npsn: clampStr(merged.npsn, 30),
        level: clampStr(merged.level, 40),
        address: clampStr(merged.address, 300),
        region: clampStr(merged.region, 120) || DEFAULT_SCHOOL_PROFILE.region,
        province: clampStr(merged.province, 80),
        postalCode: clampStr(merged.postalCode, 20),
        phone: clampStr(merged.phone, 40),
        email: clampStr(merged.email, 150),
        website: clampStr(merged.website, 200),
        principalName: clampStr(merged.principalName, 150),
        principalNip: clampStr(merged.principalNip, 40),
        motto: clampStr(merged.motto, 250),
        logoUrl: clampStr(merged.logoUrl, 1000) || DEFAULT_SCHOOL_PROFILE.logoUrl,
        updatedByUid: firebaseUser.uid,
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, 'school_profile', 'main'), payload);
        await logActivity('Ubah', 'school_profile', `Memperbarui profil sekolah: ${payload.name}`, 'main');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'school_profile/main');
      }
    },
    [firebaseUser, schoolProfile, logActivity]
  );

  const addAdminInvite = useCallback(
    async (email: string, role: 'admin_sekolah' | 'super_admin', note?: string) => {
      if (!firebaseUser) throw new Error('Sesi belum masuk.');
      const cleanEmail = clampStr(email.toLowerCase(), 200);
      const inviteId = getAdminInviteId(cleanEmail);
      if (!inviteId || !cleanEmail.includes('@')) {
        throw new Error('Format email admin tidak valid.');
      }
      try {
        await setDoc(doc(db, 'admin_invites', inviteId), {
          email: cleanEmail,
          role,
          note: clampStr(note, 200),
          createdByUid: firebaseUser.uid,
          createdByName: clampStr(userProfile?.displayName || firebaseUser.email || 'Admin', 150),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await logActivity('Tambah Admin', 'admin_invites', `Memberikan akses ${role} untuk ${cleanEmail}`, inviteId);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `admin_invites/${inviteId}`);
      }
    },
    [firebaseUser, userProfile, logActivity]
  );

  const removeAdminInvite = useCallback(
    async (inviteId: string) => {
      try {
        await deleteDoc(doc(db, 'admin_invites', inviteId));
        await logActivity('Hapus Admin', 'admin_invites', 'Mencabut undangan akses admin', inviteId);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `admin_invites/${inviteId}`);
      }
    },
    [logActivity]
  );

  const saveTeacherRecord: DataContextValue['saveTeacherRecord'] = useCallback(
    async (input) => {
      if (!firebaseUser) throw new Error('Sesi belum masuk.');
      const cleanName = clampStr(input.fullName, 150);
      if (!cleanName) throw new Error('Nama lengkap guru wajib diisi.');

      const targetUid = input.userUid || input.teacherId;
      const existingTeacher =
        teachers.find((t) => t.id === input.teacherId) ||
        (targetUid ? teachers.find((t) => t.uid === targetUid || t.id === targetUid) : undefined);
      const existingUser = targetUid
        ? usersList.find((u) => u.uid === targetUid || u.id === targetUid)
        : undefined;

      const isSelfOnly = !isAdmin && existingTeacher?.uid === firebaseUser.uid;
      if (!isAdmin && !isSelfOnly) {
        throw new Error('Hanya Admin Sekolah yang dapat mengelola data guru lain.');
      }

      const teacherFields: Record<string, unknown> = {
        fullName: cleanName,
        nip: clampStr(input.nip, 40),
        nuptk: clampStr(input.nuptk, 40),
        pangkatGolongan: clampStr(input.pangkatGolongan, 80),
        jabatan: clampStr(input.jabatan, 120),
        pendidikan: clampStr(input.pendidikan, 200),
        bebanMengajarJam: Math.max(0, Math.min(100, Number(input.bebanMengajarJam) || 0)),
        riwayatPelatihan: clampStr(input.riwayatPelatihan, 2000),
        photoUrl: clampStr(input.photoUrl, 1000),
        updatedAt: serverTimestamp(),
      };

      if (isAdmin) {
        teacherFields.role = input.role;
        teacherFields.status = input.status;
      }

      try {
        const batch = writeBatch(db);
        let targetLogId = existingTeacher?.id || existingUser?.uid || '';

        if (existingTeacher) {
          batch.update(doc(db, 'teacher_profiles', existingTeacher.id), teacherFields);
          targetLogId = existingTeacher.id;
        } else if (isAdmin) {
          const newProfileId = existingUser?.uid || generateSafeId('tp');
          batch.set(doc(db, 'teacher_profiles', newProfileId), {
            uid: newProfileId,
            ...teacherFields,
            role: input.role,
            status: input.status,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          targetLogId = newProfileId;
        }

        if (existingUser) {
          const userUpdates: Record<string, unknown> = {
            displayName: cleanName,
            phone: clampStr(input.phone, 40),
            photoUrl: clampStr(input.photoUrl, 1000),
            updatedAt: serverTimestamp(),
          };
          if (isAdmin) {
            userUpdates.role = input.role;
            userUpdates.status = input.status;
          }
          batch.update(doc(db, 'users', existingUser.uid), userUpdates);
        }

        await batch.commit();
        await logActivity(
          existingTeacher || existingUser ? 'Ubah Guru' : 'Tambah Guru',
          'teacher_profiles',
          `${existingTeacher || existingUser ? 'Memperbarui' : 'Menambahkan'} data guru: ${cleanName}`,
          targetLogId
        );
      } catch (err) {
        handleFirestoreError(
          err,
          existingTeacher || existingUser ? OperationType.UPDATE : OperationType.CREATE,
          `teacher_profiles/${existingTeacher?.id || existingUser?.uid || 'new'}`
        );
      }
    },
    [firebaseUser, isAdmin, teachers, usersList, logActivity]
  );

  const deleteTeacherAndAccount: DataContextValue['deleteTeacherAndAccount'] = useCallback(
    async ({ teacherId, userUid, displayName }) => {
      if (!firebaseUser || !isAdmin) {
        throw new Error('Hanya Admin Sekolah yang dapat menghapus data guru.');
      }
      const targetTeacher =
        teachers.find((t) => t.id === teacherId) ||
        (userUid ? teachers.find((t) => t.uid === userUid || t.id === userUid) : undefined);
      const effectiveUid = userUid || targetTeacher?.uid;

      if (effectiveUid && effectiveUid === firebaseUser.uid) {
        throw new Error('Anda tidak dapat menghapus akun Anda sendiri yang sedang aktif.');
      }

      const targetUser = effectiveUid
        ? usersList.find((u) => u.uid === effectiveUid || u.id === effectiveUid)
        : undefined;

      try {
        const batch = writeBatch(db);
        if (targetTeacher) {
          batch.delete(doc(db, 'teacher_profiles', targetTeacher.id));
        }
        if (targetUser && targetUser.uid !== firebaseUser.uid) {
          batch.delete(doc(db, 'users', targetUser.uid));
        }
        await batch.commit();
        await logActivity(
          'Hapus Guru',
          'teacher_profiles',
          `Menghapus data guru/akun: ${displayName || targetTeacher?.fullName || targetUser?.displayName || effectiveUid}`,
          targetTeacher?.id || targetUser?.uid
        );
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.DELETE,
          `teacher_profiles/${targetTeacher?.id || targetUser?.uid || 'unknown'}`
        );
      }
    },
    [firebaseUser, isAdmin, teachers, usersList, logActivity]
  );

  const recordImportExport = useCallback(
    async (entry: Omit<ImportExportHistory, 'id' | 'ownerUid' | 'actorName' | 'createdAt'>) => {
      if (!firebaseUser) return;
      const histId = generateSafeId('ie');
      try {
        await setDoc(doc(db, 'import_export_histories', histId), {
          ...entry,
          fileName: clampStr(entry.fileName, 200),
          module: clampStr(entry.module, 60),
          format: clampStr(entry.format, 30),
          ownerUid: firebaseUser.uid,
          actorName: clampStr(userProfile?.displayName || firebaseUser.email || 'Guru', 150),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `import_export_histories/${histId}`);
      }
    },
    [firebaseUser, userProfile]
  );

  const uploadCentralizedFile: DataContextValue['uploadCentralizedFile'] = useCallback(
    async (file, meta) => {
      if (!firebaseUser) throw new Error('Anda harus login terlebih dahulu.');
      const maxBytes = 5 * 1024 * 1024;
      if (file.size > maxBytes) {
        throw new Error('Ukuran file maksimal adalah 5 MB.');
      }

      const base64Full = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Gagal membaca file.'));
        reader.readAsDataURL(file);
      });

      const base64Body = base64Full.includes(',') ? base64Full.split(',')[1] : base64Full;
      const chunkSize = 400000;
      const chunks: string[] = [];
      for (let i = 0; i < base64Body.length; i += chunkSize) {
        chunks.push(base64Body.slice(i, i + chunkSize));
      }

      const docId = generateSafeId('doc');
      try {
        const batch = writeBatch(db);
        chunks.forEach((chunkData, idx) => {
          const chunkId = `${docId}_c${idx}`;
          batch.set(doc(db, 'file_chunks', chunkId), {
            docId,
            chunkIndex: idx,
            dataBase64: chunkData,
            ownerUid: firebaseUser.uid,
            createdAt: serverTimestamp(),
          });
        });

        batch.set(doc(db, 'teaching_documents', docId), {
          title: clampStr(meta.title || file.name, 200),
          category: clampStr(meta.category || 'Lainnya', 60),
          folder: clampStr(meta.folder || 'Umum', 80),
          fileName: clampStr(file.name, 200),
          mimeType: clampStr(file.type || 'application/octet-stream', 150),
          fileSize: file.size,
          chunkCount: chunks.length,
          extractedText: clampStr(meta.extractedText || '', 80000),
          schoolYearId: clampStr(meta.schoolYearId || '', 128),
          subjectId: clampStr(meta.subjectId || '', 128),
          classId: clampStr(meta.classId || '', 128),
          ownerUid: firebaseUser.uid,
          ownerName: clampStr(userProfile?.displayName || 'Guru', 150),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await batch.commit();
        await logActivity('Upload Dokumen', 'Arsip Dokumen', `Mengunggah ${file.name}`, docId);
        return docId;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `teaching_documents/${docId}`);
      }
    },
    [firebaseUser, userProfile, logActivity]
  );

  const downloadCentralizedFile = useCallback(async (docMeta: TeachingDocument): Promise<Blob> => {
    try {
      const q = query(collection(db, 'file_chunks'), where('docId', '==', docMeta.id), limit(25));
      const snap = await getDocs(q);
      const sorted = snap.docs
        .map((d) => d.data() as { chunkIndex: number; dataBase64: string })
        .sort((a, b) => a.chunkIndex - b.chunkIndex);
      const b64 = sorted.map((c) => c.dataBase64).join('');
      const byteCharacters = atob(b64);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      return new Blob([byteArray], { type: docMeta.mimeType || 'application/octet-stream' });
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `file_chunks/${docMeta.id}`);
    }
  }, []);

  const deleteCentralizedFile = useCallback(
    async (docMeta: TeachingDocument) => {
      try {
        const q = query(collection(db, 'file_chunks'), where('docId', '==', docMeta.id), limit(25));
        const snap = await getDocs(q);
        const batch = writeBatch(db);
        snap.docs.forEach((d) => batch.delete(d.ref));
        batch.delete(doc(db, 'teaching_documents', docMeta.id));
        await batch.commit();
        await logActivity('Hapus Dokumen', 'Arsip Dokumen', `Menghapus ${docMeta.fileName}`, docMeta.id);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `teaching_documents/${docMeta.id}`);
      }
    },
    [logActivity]
  );

  const setActiveSchoolYear = useCallback(
    async (yearId: string) => {
      try {
        const batch = writeBatch(db);
        schoolYears.forEach((sy) => {
          batch.update(doc(db, 'school_years', sy.id), {
            isActive: sy.id === yearId,
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
        pushToast('Tahun ajaran aktif berhasil diperbarui.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `school_years/${yearId}`);
      }
    },
    [schoolYears, pushToast]
  );

  const seedDemoData = useCallback(async () => {
    if (!firebaseUser) return;
    const uid = firebaseUser.uid;
    const teacherName = clampStr(userProfile?.displayName || 'Maya Gita, S.Pd.', 150);

    try {
      const batch = writeBatch(db);
      const existingYear = activeSchoolYear || schoolYears[0];
      const syId = existingYear ? existingYear.id : generateSafeId('demo_sy');
      const syName = existingYear ? existingYear.name : '2026/2027';
      const sem = existingYear ? existingYear.semester : 'Ganjil';
      const classA = generateSafeId('demo_cls');
      const classB = generateSafeId('demo_cls');
      const subMat = generateSafeId('demo_sub');
      const subInf = generateSafeId('demo_sub');

      if (!existingYear) {
        batch.set(doc(db, 'school_years', syId), {
          name: syName,
          semester: sem,
          curriculum: 'Kurikulum Merdeka',
          isActive: true,
          gradingStart: '2026-07-15',
          gradingEnd: '2026-12-20',
          ownerUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(doc(db, 'classes', classA), {
        name: 'X-A',
        gradeLevel: 'X',
        schoolYearId: syId,
        schoolYearName: syName,
        homeroomTeacherUid: uid,
        homeroomTeacherName: teacherName,
        room: 'Ruang 101',
        capacity: 36,
        ownerUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'classes', classB), {
        name: 'XI-A',
        gradeLevel: 'XI',
        schoolYearId: syId,
        schoolYearName: syName,
        homeroomTeacherUid: uid,
        homeroomTeacherName: teacherName,
        room: 'Lab Komputer 1',
        capacity: 36,
        ownerUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'subjects', subMat), {
        code: 'MAT-X',
        name: 'Matematika',
        teacherUid: uid,
        teacherName,
        classId: classA,
        className: 'X-A',
        weeklyHours: 4,
        schoolYearId: syId,
        schoolYearName: syName,
        ownerUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'subjects', subInf), {
        code: 'INF-XI',
        name: 'Informatika',
        teacherUid: uid,
        teacherName,
        classId: classB,
        className: 'XI-A',
        weeklyHours: 3,
        schoolYearId: syId,
        schoolYearName: syName,
        ownerUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const demoStudents = [
        { id: generateSafeId('demo_stu'), nis: '26271001', nisn: '0091234501', fullName: 'Ahmad Rizky Maulana', gender: 'L', classId: classA, className: 'X-A' },
        { id: generateSafeId('demo_stu'), nis: '26271002', nisn: '0091234502', fullName: 'Siti Nurhaliza Putri', gender: 'P', classId: classA, className: 'X-A' },
        { id: generateSafeId('demo_stu'), nis: '26271003', nisn: '0091234503', fullName: 'Bagas Prakoso', gender: 'L', classId: classA, className: 'X-A' },
        { id: generateSafeId('demo_stu'), nis: '25261101', nisn: '0081234504', fullName: 'Nadia Azzahra', gender: 'P', classId: classB, className: 'XI-A' },
        { id: generateSafeId('demo_stu'), nis: '25261102', nisn: '0081234505', fullName: 'Fajar Ramadhan', gender: 'L', classId: classB, className: 'XI-A' },
      ];

      demoStudents.forEach((s) => {
        batch.set(doc(db, 'students', s.id), {
          nis: s.nis,
          nisn: s.nisn,
          fullName: s.fullName,
          birthPlace: 'Karawang',
          birthDate: '2010-04-12',
          gender: s.gender,
          address: 'Kec. Cilamaya Wetan, Kab. Karawang',
          parentName: 'Orang Tua ' + s.fullName.split(' ')[0],
          parentPhone: '081234567890',
          classId: s.classId,
          className: s.className,
          schoolYearId: syId,
          schoolYearName: syName,
          status: 'aktif',
          photoUrl: '',
          ownerUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      batch.set(doc(db, 'schedules', generateSafeId('demo_sch')), {
        day: 'Senin',
        startTime: '07:30',
        endTime: '09:00',
        subjectId: subMat,
        subjectName: 'Matematika',
        classId: classA,
        className: 'X-A',
        teacherUid: uid,
        teacherName,
        room: 'Ruang 101',
        schoolYearId: syId,
        semester: sem,
        ownerUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const asmId = generateSafeId('demo_asm');
      batch.set(doc(db, 'assessments', asmId), {
        title: 'Ulangan Harian 1 - Eksponen & Logaritma',
        type: 'Ulangan Harian',
        subjectId: subMat,
        subjectName: 'Matematika',
        classId: classA,
        className: 'X-A',
        weight: 30,
        maxScore: 100,
        kkm: 75,
        date: '2026-09-10',
        schoolYearId: syId,
        semester: sem,
        ownerUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const demoScores = [
        { sid: demoStudents[0].id, name: 'Ahmad Rizky Maulana', nis: '26271001', score: 92, pred: 'A' },
        { sid: demoStudents[1].id, name: 'Siti Nurhaliza Putri', nis: '26271002', score: 86, pred: 'B' },
        { sid: demoStudents[2].id, name: 'Bagas Prakoso', nis: '26271003', score: 78, pred: 'C' },
      ];
      demoScores.forEach((g) => {
        batch.set(doc(db, 'grades', generateSafeId('demo_grd')), {
          assessmentId: asmId,
          assessmentTitle: 'Ulangan Harian 1 - Eksponen & Logaritma',
          assessmentType: 'Ulangan Harian',
          studentId: g.sid,
          studentName: g.name,
          studentNis: g.nis,
          classId: classA,
          className: 'X-A',
          subjectId: subMat,
          subjectName: 'Matematika',
          score: g.score,
          predicate: g.pred,
          competencyDesc: 'Memahami sifat eksponen dan logaritma dengan baik.',
          historyNote: 'Input awal [Data Demo]',
          schoolYearId: syId,
          semester: sem,
          ownerUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      const today = new Date().toISOString().slice(0, 10);
      demoStudents.slice(0, 3).forEach((s, idx) => {
        batch.set(doc(db, 'attendance', generateSafeId('demo_att')), {
          date: today,
          classId: classA,
          className: 'X-A',
          subjectId: subMat,
          subjectName: 'Matematika',
          studentId: s.id,
          studentName: s.fullName,
          studentNis: s.nis,
          status: idx === 2 ? 'Izin' : 'Hadir',
          notes: idx === 2 ? 'Izin lomba OSN' : '',
          schoolYearId: syId,
          semester: sem,
          ownerUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      batch.set(doc(db, 'teaching_modules', generateSafeId('demo_mod')), {
        category: 'Modul Ajar',
        title: 'Bilangan Berpangkat & Logaritma (Fase E)',
        schoolName: SCHOOL_IDENTITY.name,
        teacherName,
        subjectId: subMat,
        subjectName: 'Matematika',
        classLevel: 'Kelas X',
        fase: 'Fase E',
        semester: sem,
        schoolYearId: syId,
        schoolYearName: syName,
        alokasiWaktu: '4 x 45 Menit',
        capaianPembelajaran: 'Peserta didik dapat menggeneralisasi sifat-sifat bilangan berpangkat dan logaritma.',
        tujuanPembelajaran: 'Siswa mampu menyelesaikan masalah kontekstual menggunakan sifat eksponen.',
        profilPelajar: 'Bernalar Kritis, Mandiri, Bergotong Royong',
        pemahamanBermakna: 'Pertumbuhan eksponensial banyak ditemukan pada bidang sains dan keuangan.',
        pertanyaanPemantik: 'Bagaimana memodelkan pertumbuhan bakteri setiap jam secara matematis?',
        materiPembelajaran: 'Definisi eksponen, sifat operasi pangkat bulat dan pecahan.',
        modelPembelajaran: 'Problem Based Learning (PBL)',
        metodePembelajaran: 'Diskusi kelompok, tanya jawab, penugasan LKPD',
        kegiatanPendahuluan: 'Salam, doa, apersepsi, penyampaian tujuan pembelajaran (15 menit).',
        kegiatanInti: 'Orientasi masalah, eksplorasi LKPD, presentasi kelompok, penguatan konsep (60 menit).',
        kegiatanPenutup: 'Refleksi, asesmen formatif singkat, penugasan rumah (15 menit).',
        asesmen: 'Asesmen diagnostik awal, formatif LKPD, dan sumatif kuis.',
        pengayaan: 'Soal HOTS persamaan eksponensial bertingkat.',
        remedial: 'Pendampingan ulang konsep dasar perkalian berulang.',
        refleksi: 'Sebagian besar siswa aktif berdiskusi dan memahami sifat dasar eksponen.',
        lampiran: 'LKPD Pertemuan 1 dan Rubrik Penilaian Diskusi.',
        status: 'published',
        ownerUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'announcements', generateSafeId('demo_ann')), {
        title: 'Pengisian Nilai Rapor Semester Ganjil 2026/2027',
        content: 'Kepada seluruh Bapak/Ibu Guru SMAN 1 Cilamaya, mohon melengkapi seluruh nilai asesmen dan jurnal mengajar sebelum akhir semester.',
        priority: 'penting',
        ownerUid: uid,
        authorName: teacherName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      await logActivity('Seed Demo', 'Sistem', 'Memuat data contoh demonstrasi SMAN 1 Cilamaya');
      pushToast('Data contoh demonstrasi SMAN 1 Cilamaya berhasil dimuat ke database pusat.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'demo_seed');
    }
  }, [firebaseUser, userProfile, activeSchoolYear, schoolYears, logActivity, pushToast]);

  return (
    <DataContext.Provider
      value={{
        schoolProfile,
        adminInvites,
        loadingData,
        usersList,
        teachers,
        schoolYears,
        activeSchoolYear,
        classes,
        students,
        subjects,
        schedules,
        attendance,
        assessments,
        grades,
        teachingModules,
        bankQuestions,
        lessonJournals,
        teachingDocuments,
        announcements,
        notifications,
        activityLogs,
        importExportHistories,
        toasts,
        pushToast,
        dismissToast,
        createItem,
        updateItem,
        deleteItem,
        updateSchoolProfile,
        addAdminInvite,
        removeAdminInvite,
        saveTeacherRecord,
        deleteTeacherAndAccount,
        logActivity,
        recordImportExport,
        uploadCentralizedFile,
        downloadCentralizedFile,
        deleteCentralizedFile,
        seedDemoData,
        setActiveSchoolYear,
      }}
    >
      {children}
    </DataContext.Provider>
  );
};

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}
