export type UserRole = 'super_admin' | 'admin_sekolah' | 'guru';
export type UserStatus = 'active' | 'inactive';

export type TabId =
  | 'dashboard'
  | 'students'
  | 'classes'
  | 'attendance'
  | 'grades'
  | 'modules'
  | 'bank_questions'
  | 'reports'
  | 'journals'
  | 'archive'
  | 'import_export'
  | 'teachers'
  | 'school'
  | 'settings'
  | 'download_app';

export interface UserProfile {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: UserStatus;
  photoUrl?: string;
  phone?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TeacherProfile {
  id: string;
  uid: string;
  fullName: string;
  nip?: string;
  nuptk?: string;
  pangkatGolongan?: string;
  jabatan?: string;
  pendidikan?: string;
  bebanMengajarJam?: number;
  riwayatPelatihan?: string;
  photoUrl?: string;
  role: UserRole;
  status: UserStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SchoolYear {
  id: string;
  name: string;
  semester: 'Ganjil' | 'Genap';
  curriculum: 'Kurikulum Merdeka' | 'Kurikulum 2013' | 'Keduanya';
  isActive: boolean;
  gradingStart?: string;
  gradingEnd?: string;
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SchoolClass {
  id: string;
  name: string;
  gradeLevel: 'X' | 'XI' | 'XII' | 'VII' | 'VIII' | 'IX' | 'Umum';
  schoolYearId: string;
  schoolYearName?: string;
  homeroomTeacherUid?: string;
  homeroomTeacherName?: string;
  room?: string;
  capacity?: number;
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Student {
  id: string;
  nis: string;
  nisn: string;
  fullName: string;
  birthPlace?: string;
  birthDate?: string;
  gender: 'L' | 'P';
  address?: string;
  parentName?: string;
  parentPhone?: string;
  classId: string;
  className?: string;
  schoolYearId: string;
  schoolYearName?: string;
  status: 'aktif' | 'nonaktif';
  photoUrl?: string;
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  teacherUid?: string;
  teacherName?: string;
  classId: string;
  className?: string;
  weeklyHours?: number;
  schoolYearId: string;
  schoolYearName?: string;
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type DayOfWeek = 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat' | 'Sabtu';

export interface Schedule {
  id: string;
  day: DayOfWeek;
  startTime: string;
  endTime: string;
  subjectId: string;
  subjectName?: string;
  classId: string;
  className?: string;
  teacherUid?: string;
  teacherName?: string;
  room?: string;
  schoolYearId: string;
  semester: 'Ganjil' | 'Genap';
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AttendanceStatus = 'Hadir' | 'Izin' | 'Sakit' | 'Alpa' | 'Dispensasi';

export interface AttendanceRecord {
  id: string;
  date: string;
  classId: string;
  className?: string;
  subjectId?: string;
  subjectName?: string;
  studentId: string;
  studentName?: string;
  studentNis?: string;
  status: AttendanceStatus;
  notes?: string;
  schoolYearId: string;
  semester: 'Ganjil' | 'Genap';
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AssessmentType =
  | 'Tugas'
  | 'Kuis'
  | 'Ulangan Harian'
  | 'Penilaian Harian'
  | 'Praktik'
  | 'Proyek'
  | 'PTS'
  | 'PAS'
  | 'Sumatif'
  | 'Formatif';

export interface Assessment {
  id: string;
  title: string;
  type: AssessmentType;
  subjectId: string;
  subjectName?: string;
  classId: string;
  className?: string;
  weight: number;
  maxScore: number;
  kkm?: number;
  date?: string;
  schoolYearId: string;
  semester: 'Ganjil' | 'Genap';
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Grade {
  id: string;
  assessmentId: string;
  assessmentTitle?: string;
  assessmentType?: string;
  studentId: string;
  studentName?: string;
  studentNis?: string;
  classId: string;
  className?: string;
  subjectId: string;
  subjectName?: string;
  score: number;
  predicate?: string;
  competencyDesc?: string;
  historyNote?: string;
  schoolYearId: string;
  semester: 'Ganjil' | 'Genap';
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ModuleCategory =
  | 'Modul Ajar'
  | 'ATP'
  | 'CP'
  | 'TP'
  | 'PROTA'
  | 'PROMES'
  | 'RPP'
  | 'Bahan Ajar'
  | 'LKPD'
  | 'Media Pembelajaran'
  | 'Kisi-kisi Soal'
  | 'Soal Evaluasi'
  | 'Rubrik Penilaian'
  | 'Refleksi Pembelajaran';

export interface TeachingModule {
  id: string;
  category: ModuleCategory | string;
  title: string;
  schoolName?: string;
  teacherName?: string;
  subjectId?: string;
  subjectName?: string;
  classLevel?: string;
  fase?: string;
  semester: 'Ganjil' | 'Genap';
  schoolYearId: string;
  schoolYearName?: string;
  alokasiWaktu?: string;
  capaianPembelajaran?: string;
  tujuanPembelajaran?: string;
  profilPelajar?: string;
  pemahamanBermakna?: string;
  pertanyaanPemantik?: string;
  materiPembelajaran?: string;
  modelPembelajaran?: string;
  metodePembelajaran?: string;
  kegiatanPendahuluan?: string;
  kegiatanInti?: string;
  kegiatanPenutup?: string;
  asesmen?: string;
  pengayaan?: string;
  remedial?: string;
  refleksi?: string;
  lampiran?: string;
  importedFileId?: string;
  importedHtml?: string;
  status: 'draft' | 'published' | 'archived';
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type QuestionType = 'Pilihan Ganda' | 'Isian Singkat' | 'Uraian' | 'Benar/Salah';
export type QuestionDifficulty = 'Mudah' | 'Sedang' | 'Sulit';

export interface BankQuestion {
  id: string;
  subjectId: string;
  subjectName?: string;
  classLevel?: string;
  type: QuestionType;
  difficulty: QuestionDifficulty;
  questionText: string;
  options?: string[];
  answerKey?: string;
  weight: number;
  topic?: string;
  ownerUid: string;
  teacherName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LessonJournal {
  id: string;
  date: string;
  classId: string;
  className?: string;
  subjectId: string;
  subjectName?: string;
  materi: string;
  tujuanPembelajaran?: string;
  kegiatan?: string;
  attendanceSummary?: string;
  kendala?: string;
  catatan?: string;
  schoolYearId: string;
  semester: 'Ganjil' | 'Genap';
  ownerUid: string;
  teacherName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TeachingDocument {
  id: string;
  title: string;
  category: string;
  folder?: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  chunkCount: number;
  extractedText?: string;
  schoolYearId?: string;
  subjectId?: string;
  classId?: string;
  ownerUid: string;
  ownerName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  priority: 'normal' | 'penting';
  ownerUid: string;
  authorName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AppNotification {
  id: string;
  recipientUid: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  linkTab?: string;
  ownerUid: string;
  createdAt?: unknown;
}

export interface ActivityLog {
  id: string;
  actorUid: string;
  actorName?: string;
  action: string;
  module: string;
  targetId?: string;
  summary: string;
  createdAt?: unknown;
}

export interface ImportExportHistory {
  id: string;
  direction: 'import' | 'export';
  module: string;
  fileName: string;
  format: string;
  totalRows?: number;
  successCount?: number;
  failCount?: number;
  mode?: string;
  ownerUid: string;
  actorName?: string;
  createdAt?: unknown;
}

export interface SchoolProfile {
  id: string;
  name: string;
  shortName: string;
  npsn?: string;
  level?: string;
  address?: string;
  region: string;
  province?: string;
  postalCode?: string;
  phone?: string;
  email?: string;
  website?: string;
  principalName?: string;
  principalNip?: string;
  motto?: string;
  logoUrl: string;
  updatedByUid?: string;
  updatedAt?: unknown;
}

export interface AdminInvite {
  id: string;
  email: string;
  role: 'admin_sekolah' | 'super_admin';
  note?: string;
  createdByUid: string;
  createdByName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}
