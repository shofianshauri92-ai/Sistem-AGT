# Security Specification — Sistem Administrasi Guru Terpadu (SMAN 1 Cilamaya)

## 1. Data Invariants
1. **Authentication & Verification**: All database reads and writes require a verified Google/Firebase account (`request.auth != null && request.auth.token.email_verified == true`).
2. **PII Isolation**: User PII (`email`, `phone` in `/users/{userId}`) is strictly readable and writable only by the account owner (`userId == request.auth.uid`) or a verified Admin (`super_admin` / `admin_sekolah`).
3. **Privilege Escalation Prevention**: Non-admin users creating their own `/users/{uid}` document may only assign `role == 'guru'` (unless `request.auth.token.email == 'mayagita32@guru.smp.belajar.id'` which bootstraps `super_admin`). Users cannot alter their own `role` or `status`.
4. **Ownership & Relational Integrity**: Every created operational record (`students`, `subjects`, `schedules`, `attendance`, `assessments`, `grades`, `teaching_modules`, `bank_questions`, `lesson_journals`, `teaching_documents`, `file_chunks`, `notifications`, `import_export_histories`) must enforce `ownerUid == request.auth.uid` on create and preserve immutable `ownerUid` and `createdAt` (`request.time`) on update.
5. **Bounded Payloads & Safe IDs**: All document path IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), and every string and array enforces strict `.size()` bounds.
6. **Zero Blanket List Queries**: Every `allow list` rule evaluates `resource.data` or verified staff/admin role constraints rather than blanket `isSignedIn()`.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unverified Email Spoof**: `{ role: "super_admin", email: "mayagita32@guru.smp.belajar.id" }` with `email_verified: false`.
2. **Self-Role Escalation on Registration**: Regular user creates `/users/{uid}` with `role: "super_admin"`.
3. **Role Tampering on Profile Update**: Teacher updates `/users/{uid}` changing `role` from `"guru"` to `"admin_sekolah"`.
4. **Shadow Field Injection**: Create student with `{ ...validStudent, isVerifiedAdmin: true }`.
5. **Owner Spoofing**: Teacher A creates a `teaching_modules` doc with `ownerUid: "teacher_B_uid"`.
6. **ID Poisoning**: Write to `/students/` with a 250-character document ID containing `$` or spaces.
7. **Oversized String Denial of Wallet**: Create `lesson_journals` with `materi` > 1000 chars or `title` > 200 chars.
8. **Timestamp Forgery**: Create `attendance` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
9. **Immutable Field Mutation**: Update `grades` trying to change `createdAt` or `ownerUid`.
10. **Unauthorized Cross-User PII Read**: Teacher A tries `get(/users/teacher_B_uid)`.
11. **Non-Admin School Year Mutation**: Regular teacher tries to delete `/school_years/{id}`.
12. **Unauthenticated List Scrape**: Unauthenticated request attempting `list` on `/students` or `/grades`.
