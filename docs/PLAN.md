# Al Mehdi Public School — Implementation Plan

## 1. Requirements

**Functional:** public website (Home, About, Academics, Facilities, Admissions, Staff, News & Events, Gallery, Contact); admin system (students, staff, classes, sessions, attendance, exams/results, timetable, inventory/books, announcements, events/gallery, reports, CMS, users, settings, audit, backup); portals for teachers, students and parents.

**Non-functional:** server-side authorization on every read and write; private student data; mobile-first responsive UI with light/dark mode; paginated queries; auditability; simple single-server deployment; maintainable TypeScript.

**Excluded by requirement:** tuition, paid admission, online payments. No fee module is built.

### Assumptions (please confirm or correct)
| # | Assumption |
|---|---|
| A1 | One campus, one school. No multi-tenancy. |
| A2 | Address, phone, email, map, working hours, history and photos are unknown. They are editable in the CMS and hidden (not invented) until filled in. |
| A3 | UI language is English. Urdu names/content can be typed; a full Urdu UI is not included. |
| A4 | Students and parents often have no email, so they sign in with a username (admission no. / phone) and the office resets passwords. Email reset works only if SMTP is configured. |
| A5 | No testimonials are published until genuine ones are entered. |
| A6 | The school gives books free; distribution is recorded per student. |
| A7 | SMS/WhatsApp notifications are out of scope (they need a paid provider). |

## 2. Technology stack
| Choice | Reason |
|---|---|
| Next.js (App Router) + React + TypeScript | One codebase for public SEO pages, dashboards and server logic. No separate API service to deploy. |
| Server Actions + a few Route Handlers | Mutations are typed functions with built-in Origin (CSRF) checking; route handlers serve files and exports. |
| PostgreSQL + Prisma | Relational integrity, migrations, unique constraints that block timetable conflicts. |
| Tailwind CSS + own small component set | Consistent design tokens without a heavy UI dependency. |
| Zod | One server-side validation layer. |
| Own session auth (scrypt, DB sessions) | Five roles, username logins, instant revocation; no third-party identity service. |
| ExcelJS, PDFKit, print CSS | Excel/CSV import-export, PDF reports, printable report cards. |
| Vitest + Playwright | Unit/integration and browser workflow tests. |

## 3. Architecture
```
Browser
  │ HTTPS
Next.js server
  ├─ (site)      public pages        → published content only
  ├─ /admin      staff panel         → session + permission
  ├─ /teacher /student /parent       → session + role + ownership scope
  ├─ actions / route handlers        → validate → authorize → service → audit
  └─ /files/[id]                     → per-file access check
        │                     │
   PostgreSQL          storage/ (outside web root)
```
Layers: `app/` (UI) → `lib/services` (business rules and scoping) → Prisma. Pages never trust the client for role or ownership.

## 4. Modules and dependencies
| Module | Depends on |
|---|---|
| Auth, roles, audit | — |
| Sessions, classes, sections, subjects | Auth |
| Staff, teaching assignments | Classes |
| Students, guardians, enrollment, admissions | Classes |
| Attendance | Enrollment, staff |
| Exams, marks, results | Enrollment, assignments, grade scales |
| Timetable | Sections, assignments, periods |
| Inventory, book distribution | Students |
| Announcements, events, gallery, CMS | Auth, files |
| Reports, portals | All of the above |

## 5. Database
Primary keys are cuid strings; all relations are foreign keys.

| Entity | Key relationships / constraints |
|---|---|
| User, Session, PasswordReset, RateLimit | User.username unique; session stores only a token hash |
| RolePermission | unique(role, permission) |
| AcademicSession | name unique; one current |
| SchoolClass → Section | Section per academic session; unique(session, class, name); optional class teacher |
| Subject, TeachingAssignment | unique(section, subject) → staff |
| Staff | teaching and non-teaching in one table (`type`); optional User |
| Student, Guardian, StudentGuardian | admissionNo unique; many-to-many guardians |
| Enrollment | student × section history; promotion/section change closes one row and opens another |
| StudentEvent, Document, StoredFile | lifecycle history and private files |
| StudentAttendance | unique(enrollment, date) |
| StaffAttendance | unique(staff, date) |
| AttendanceChange | old → new, reason, who, when |
| GradeScale → GradeBand, ExamType, Exam → ExamPaper → Mark | unique(exam, section, subject); unique(paper, enrollment). Results are computed, never stored twice |
| Period, TimetableEntry | unique(section, day, period) and unique(session, teacher, day, period) |
| InventoryCategory → InventoryItem → StockMovement | books are items; distributions are movements linked to a student |
| Announcement, AnnouncementRead | audience + optional class + schedule |
| Event, GalleryCategory, GalleryItem, Testimonial, ContentBlock | website CMS |
| AdmissionInquiry, ContactMessage | public form intake |
| CustomField, ReportTemplate, FacilityRecord, OfficeDocument | configurable PEF support |
| AuditLog | who, action, entity, before/after, IP |

**Deletion and retention:** people are never hard-deleted (status/archive). Attendance, marks, stock movements and audit logs are permanent. Reference data can be deleted only while unused (foreign keys enforce this). The school should set a retention period for inquiries and withdrawn-student documents.

## 6. Roles and permissions
Super Admin has everything. School Admin permissions are editable by the Super Admin (defaults below). Teacher, Student and Parent access is fixed by ownership rules.

| Capability | Super | Admin | Teacher | Student | Parent |
|---|---|---|---|---|---|
| Students | manage | manage | view own classes | own | linked children |
| Staff | manage | manage | own profile | — | — |
| Classes/subjects/sessions | manage | manage | assigned | own | children's |
| Student attendance | manage | manage | mark assigned sections | view own | view children |
| Staff attendance | manage | manage | — | — | — |
| Exams setup / publish | manage | manage | view | — | — |
| Marks | manage | manage | enter for assigned subject | published only | published only |
| Timetable | manage | manage | own | own section | children's |
| Inventory | manage | manage | — | own books | children's books |
| Announcements | manage | manage | read targeted | read targeted | read targeted |
| CMS, reports, admissions | manage | manage | — | — | — |
| Admin accounts, permissions, audit, backup, system | manage | — | — | — | — |

## 7. Public sitemap
`/` · `/about` · `/academics` · `/facilities` · `/admissions` (inquiry form + status lookup by reference) · `/staff` · `/news` · `/news/[id]` · `/gallery` · `/contact` · `/login`

## 8. Admin sitemap
`/admin/login` · `/admin/dashboard` · students (list, new, profile, import) · admissions · teachers/staff · classes · sections · subjects · sessions · promotion · attendance (students, staff, report) · examinations · marks · results · timetable · inventory · announcements · events · gallery · messages · website · reports · pef · users · permissions · audit · settings

## 9. Portals
- **Teacher:** dashboard, my classes, students, attendance, marks, timetable, announcements.
- **Student:** dashboard/profile, attendance, results and report cards, timetable, books, announcements.
- **Parent:** dashboard with linked children, then the same academic views per child, plus school contacts.

## 10. Security
scrypt password hashing; random 256-bit session tokens (hashed at rest) in HttpOnly, SameSite=Lax, Secure cookies; idle and absolute expiry; login rate limit and account lockout; forced password change on issued passwords; permission + ownership checks in the service layer; Zod validation; parameterized queries; React escaping (no raw HTML from the CMS); CSP and security headers; uploads checked by size and file signature, random names, stored outside the web root, private by default; audit log; secrets only in environment variables; `pg_dump` + file archive backups with a documented restore.

## 11. PEF considerations
Sources found (accessed 30 Dec 2026):
- [FAS general guidelines and admission policy](https://www.pef.edu.pk/pdf/downloads/FAS-Forms/FAS-General-Guidelines-and-admission-policy-for-Partner-Schools-New.pdf)
- [FAS FAQ](https://pef.edu.pk/FAQ/FAS_FAQ)

These mention monthly Student Information System updates (name, father's name, Form-B number, class, picture, address), admission documents (date-of-birth proof, guardian CNIC, PEF admission form), monitoring of attendance registers, class-wise verification checks and the Quality Assurance Test. **The documents are undated and not fully consistent, so they are not treated as current rules.** Also, the school's exact programme (FAS, NSP, …) is not stated.

Design response: B-Form, CNIC and father's name are first-class fields; extra fields, verification status, report columns and document categories are configurable; nothing is mandatory because of PEF; no thresholds are hardcoded. The system does **not** integrate with PEF's portal.

**Action for the school:** confirm the programme and obtain current formats from the district PEF office.

## 12. Phases
1. Plan (this file) → 2. Foundation (schema, auth, permissions, design system) → 3. Public website → 4. Admin modules → 5. Portals → 6. CMS and PEF tools → 7. Tests and security checks → 8. Deployment docs.

## 13. Risks
| Risk | Mitigation |
|---|---|
| PEF formats differ from assumptions | Configurable fields and reports; verify first |
| Unreliable internet/power at school | Small pages, single server, regular backups |
| Data-entry load at rollout | Excel/CSV import |
| Parents without email | Username logins, office-issued passwords |
| Lost server or disk | Off-site copies of backups; test restore |
| Children's photos published without consent | Obtain guardian consent before uploading to the public gallery |
| Weak issued passwords | Random temporary passwords, forced change |
