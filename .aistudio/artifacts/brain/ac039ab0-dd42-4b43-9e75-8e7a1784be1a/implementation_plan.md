# DDS Expo AI — Comprehensive Post-Audit Remediation & Hardening Plan

This plan remediates all security vulnerabilities, dashboard runtime crashes, fabricated public data, design-system inconsistencies, HR document PDF layout flaws, missing admin screens, and voice intake UX gaps identified in the post-audit review—while preserving the React 19 + Vite + TypeScript + Express + SQLite architecture, the Violet & White brand identity, and `PAYMENT_PROVIDER=DISABLED`.

## User Review & Confirmed Decisions

> [!IMPORTANT]
> The following architectural and product choices have been confirmed and govern the implementation:

- **Database Seeding & Demo Data Purge (Confirmed)**: Remove `seedDefaultUsersIfEmpty()` sample/demo accounts and purge all pre-seeded demo users, fake reviews, and sample marketplace records from the active SQLite database now. Implement idempotent first-admin bootstrap via `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PASSWORD` ($\ge 12$ characters) with `mustChangePassword = true`.
- **Voice AI Intake Guest Exploration (Confirmed)**: Prospective customers can record their voice via the microphone, receive live Gemini transcription, and preview/edit the structured AI Project Brief before signing in. Authentication (Sign In or Quick Register) is required only when saving or confirming the project brief into the database while preserving the in-progress session seamlessly.
- **HR ID Card Validity Calculation (Confirmed)**: Calculate automatic card expiry dates (`validTill`) from the **card issue date** (12 months for in-house, 6 months for remote, 3 months for intern, permanent for founder) and display an explicit warning banner if a custom validity date is set in the past.
- **Payment Gateway Status (Non-Negotiable)**: `PAYMENT_PROVIDER=DISABLED` remains enforced across all backend endpoints (`503 PAYMENTS_DISABLED`) and frontend/admin workspaces. Zero Razorpay network calls, zero mock captures, and zero fabricated financial records.

---

## 1. Overview & Core Concept

- **What It Does**: Transforms DDS Expo AI into a hardened, audit-verified voice-first AI project marketplace and internal HR operations suite where every public metric, developer profile, contract milestone, and administrative report reflects genuine database state.
- **Target Audience / Personas**:
  - **Prospective & Registered Customers (`SELLER`)**: Speak project requirements in English, Hindi, or Telugu; review and refine structured AI project briefs; review matched developers; manage milestones and deliverables without payment blockers.
  - **Freelancers & Internal Staff (`FREELANCER`, `STAFF`)**: Maintain verified skill and portfolio profiles, receive capability-matched project assignments, log task hours, and submit milestone deliverables.
  - **Administrators & HR Operators (`ADMIN`)**: Bootstrap and manage platform security, monitor disabled-payment financial ledgers, resolve disputes, audit AI usage, issue CR80 Employee ID cards, and generate multi-page A4 Offer Letters.
- **Key Value**: Eliminates public source-code exposure and demo backdoors, resolves all 5 dashboard crashes with defensive normalization and granular error boundaries, replaces fabricated public listings with live database queries, and delivers print-accurate HR PDFs and complete admin governance views.

---

## 2. User Experience & Visual Design

### Key User Flows
1. **First-Admin Bootstrap & Forced Password Rotation**:
   - On startup, if zero `ADMIN` accounts exist and `ADMIN_BOOTSTRAP_EMAIL` + `ADMIN_BOOTSTRAP_PASSWORD` ($\ge 12$ chars) are provided, the server creates the initial administrator with `mustChangePassword = true`.
   - Upon first login, the administrator is directed to a dedicated password rotation screen before accessing protected admin routes, clearing `mustChangePassword` and invalidating bootstrap re-entry.
2. **Guest-Accessible Voice AI Intake → Authenticated Confirmation**:
   - Visitors open the Voice AI Intake studio directly, see a prominent violet-glowing microphone control with live timer, pause/resume, max duration indicator, and conversation history.
   - Audio is transcribed via `gemini-3.5-transcribe` and structured into a `ProjectBrief` via `gemini-4-hydrogen` with clarifying Q&A.
   - Clicking **Save & Confirm Project** prompts unauthenticated visitors with an inline Auth Gate modal (Sign In / Create Client Account) that binds and confirms the draft session immediately after login.
3. **Crash-Proof Seller & Developer Dashboards**:
   - Seller **Contracts** and **Verification** tabs and Developer **Contracts**, **Earnings**, and **Trust** tabs normalize API payloads defensively, render clear empty states when no records exist, and are wrapped in reusable `DashboardErrorBoundary` panels with diagnostic reference IDs and one-click retry.
4. **Honest Public Marketplace & Homepage**:
   - Homepage, Find Freelancers, Categories, Category Details, Freelancer Profile, and Seller Profile pages fetch live records from the backend API.
   - Self-reported skills/experience are visually distinguished from platform-verified work history; zero-count metrics and empty review sections are hidden or shown with honest empty states and calls to action.
5. **HR ID Card & Multi-Page Offer Letter Studios**:
   - **ID Card Center**: Non-overlapping Joining Date and Next ID preview controls; validity computed from issue date with past-date warnings; conditional rendering of company address/return instructions from Brand Settings; compressed JPEG/canvas assets for lightweight 2-page CR80 PDF export.
   - **Offer Letter Center**: Multi-page A4 `jsPDF` layout engine using `splitTextToSize`, automatic page-break detection, per-page headers/footers with `Page X of Y` numbering, formatted employment terms (`Full-time`, `INR 95,000 per month`), aligned work arrangement/location defaults, and formal signatory + candidate acceptance blocks without leaking internal IDs or `DRAFT` watermarks.
6. **Complete Admin Operations Suite**:
   - Dedicated Admin tabs for **Finance Overview & Config Status**, **Invoices, Payouts & Refunds** (explicitly displaying `DISABLED / NOT CONFIGURED`), **Dispute Management**, and **Platform & Developer Reports**.

### Visual Identity & Theme
- **Aesthetic Direction**: High-craft enterprise Violet & White workspace combining crisp white structural surfaces, subtle lavender containers, and deep royal violet primary actions.
- **Color Palette & Centralized Tokens (`src/index.css`)**:
  - **Primary Canvas**: Pure White (`--dds-bg-primary: #FFFFFF`) and Soft Lavender Surface (`--dds-lavender-surface: #FAF8FF`, `--dds-lavender-bg: #F5F3FF`).
  - **Structural Border**: `--dds-border: #E9DDFB`.
  - **Brand Accents**: `--dds-violet-primary: #6D28D9`, `--dds-violet-secondary: #8B5CF6`, `--dds-violet-deep: #4C1D95`.
  - **Typography Hierarchy & Contrast**: Primary Ink (`--dds-text-primary: #1F1635`), Secondary Copy (`--dds-text-secondary: #6B6480`), and WCAG AA Muted Text (`--dds-text-muted: #736B88` — minimum 4.8:1 contrast on white).
  - **Primary Button & Dark Header Surfaces**: Deep violet gradient (`linear-gradient(135deg, #4C1D95 0%, #6D28D9 100%)`) for white-text surfaces; new `outline-inverse` button variant (`bg-transparent text-white border-white/35 hover:bg-white/12 focus-visible:ring-white`) for dark admin headers.
  - **Unified Component Palette**: Recolors `SkillAssessmentsHub` and `AIAgentOrchestrator` from emerald/black to the centralized violet-and-white token system, and replaces stray blue status pills with the shared `Badge` component.
- **Typography & Tabular Discipline**:
  - Display headings in `Outfit`, UI and body prose in `Plus Jakarta Sans`, and financial/telemetry numerals in `JetBrains Mono` with `tabular-nums`.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Unified Contract & Verification API Response Contracts**
  - *Chosen Approach*: Return both the full `milestones: MilestoneDocument[]` array and summary counters (`milestonesCount`, `fundedCount`, `completedCount`, `escrowAmount`) from `GET /api/contracts`, and normalize `/api/verification/status` so both `completeness` and `profileCompleteness` expose `{ score, missingFields, isComplete }` alongside the actual persisted `verificationStatus`.
  - *Why*: Eliminates client/server schema drift in `ContractsEscrowWorkspace` and `TrustVerificationCenter` while ensuring missing profile fields never falsely auto-verify an account.
- **Decision 2: First-Admin Bootstrap with Mandatory Password Rotation**
  - *Chosen Approach*: Remove all automatic demo account seeding (`seedDefaultUsersIfEmpty`) and purge existing seeded demo records. Bootstrap the initial admin exclusively when zero admins exist in the database and both `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PASSWORD` ($\ge 12$ chars) are set, flagging `mustChangePassword = true`.
  - *Why*: Prevents credential stuffing and hardcoded backdoors in production while guaranteeing an auditable, idempotent initial setup path.
- **Decision 3: Multi-Page Programmatic A4 PDF Layout for Offer Letters**
  - *Chosen Approach*: Build a deterministic `jsPDF` line-by-line cursor engine using `doc.splitTextToSize()`, page-height margin guards, per-page header/footer rendering, and structured signatory/acceptance blocks rather than single-page raster snapshots.
  - *Why*: Ensures 90+ line offer letters paginate cleanly across multiple A4 pages with zero clipped paragraphs and crisp vector text.

---

## 4. Technical Architecture & Data Strategy

### Architecture & Component Diagram

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                        DDS EXPO AI — CLIENT (React 19 + Vite)                │
├──────────────────────┬───────────────────────────┬───────────────────────────┤
│ Public & Intake      │ Seller & Developer        │ Admin & HR Governance     │
│ ──────────────────── │ ───────────────────────── │ ───────────────────────── │
│ • HomePage (Live DB) │ • DashboardErrorBoundary  │ • AdminDashboardPage      │
│ • FindFreelancers    │ • ContractsEscrow         │   ├─ Finance & Config     │
│ • Categories / Detail│ • WalletEarnings (Safe)   │   ├─ Invoices/Payouts/Ref │
│ • Freelancer/Seller  │ • TrustVerificationCenter │   ├─ Disputes & Reports   │
│ • Guest Voice Studio │ • SkillAssessmentsHub     │ • HRIdCardCenterPage      │
│   + Auth Gate Modal  │ • AIAgentOrchestrator     │ • HROfferLetterCenterPage │
└──────────┬───────────┴─────────────┬─────────────┴─────────────┬─────────────┘
           │ REST / JSON (INR)       │ Bearer JWT + Refresh      │ RBAC Guards
           ▼                         ▼                           ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                        EXPRESS API SERVER (server.ts)                        │
├──────────────────────┬───────────────────────────┬───────────────────────────┤
│ Security & Auth      │ AI & Matching Engine      │ Finance, HR & Public APIs │
│ ──────────────────── │ ───────────────────────── │ ───────────────────────── │
│ • Admin Bootstrap    │ • Gemini 3.5 Transcribe   │ • PaymentProvider=DISABLED│
│ • Password Rotation  │ • Gemini 4 Hydrogen Brief │   (HTTP 503 Guarded)      │
│ • HTML-Escaped Email │ • Capability Matching     │ • Live Public Stats/Search│
│ • No Static ZIPs     │   (Verified vs Reported)  │ • HR ID & Offer Lifecycle │
└──────────┴───────────┴─────────────┬─────────────┴─────────────┴─────────────┘
                                     ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                SQLITE PERSISTENCE (.data/ddsexpoai.sqlite)                   │
│  Purged of demo seeds; stores real users, intake sessions, projects,         │
│  contracts, milestones, matching records, HR staff, ID cards & audit logs    │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Interactive Component & State Mapping
1. **Security & Bootstrap Lifecycle**:
   - Deleting `public/assets/aistudio/` and cleaning `dist/` ensures HTTP requests for source archives or reference HTML return `404`.
   - `bootstrapInitialAdminIfConfigured()` checks `db.listUsers('ADMIN').length === 0`. If `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PASSWORD` ($\ge 12$ chars) are valid, it creates the admin with `mustChangePassword: true`.
   - `POST /api/auth/change-password` validates the current password, enforces $\ge 12$ character complexity for the new password, clears `mustChangePassword`, and logs `ADMIN_BOOTSTRAP_PASSWORD_CHANGED`.
   - `emailService.ts` applies `escapeHtml()` to all interpolated user strings (`name`, `senderName`, `projectTitle`, `snippet`, `milestoneTitle`, `candidateName`, `designation`, `renderedContent`, `disputeId`, `status`).
2. **Dashboard Crash Remediation & Error Boundaries**:
   - `ContractsEscrowWorkspace`: Uses `(c.milestones || [])` returned by `GET /api/contracts` plus `c.milestonesCount`, guarding `c.totalBudget` and `ms.amount` with `(val ?? 0).toLocaleString('en-IN')`.
   - `WalletEarningsWorkspace`: Guards `(entry.amount ?? 0)` and `(inv.totalAmount ?? inv.total ?? 0)`, displays invoice status accurately instead of hardcoding `PAID`, and explains that real bank transfers and Razorpay payouts are disabled.
   - `TrustVerificationCenter`: Consumes normalized `{ score, missingFields, completedFields, verificationStatus, badges }` from `/api/verification/status` without mutating `isVerified`.
   - `DashboardErrorBoundary`: Catches render exceptions per tab/route, logs a diagnostic reference code (`ERR-<timestamp>`), and renders a recovery card with a **Retry Panel** button.
3. **Public Marketplace & Voice Intake Flow**:
   - Public endpoints (`/api/public/stats`, `/api/freelancers`, `/api/categories`, `/api/projects`, `/api/sellers/:id`) query real SQLite tables, separating `verifiedPortfolioItems` / `completedPlatformProjects` from `selfReportedSkills` / `yearsOfExperience`.
   - Unauthenticated users can create/use a guest intake session for voice recording, Gemini transcription, brief generation, and clarification turns; clicking **Confirm & Create Project** opens the authentication modal and binds the session to the authenticated `SELLER` account before persisting the project.
4. **HR Document Generators, Admin Screens & Final Polish**:
   - `HRIdCardCenterPage`: Fixes grid spacing so **Next ID** never overlaps **Date of Joining**, computes validity from issue date with past-date warnings, omits unconfigured company addresses, and compresses card renders into a compact 2-page CR80 PDF.
   - `HROfferLetterCenterPage`: Formats employment types and INR compensation cleanly, aligns remote vs. on-site location defaults, removes internal IDs/`DRAFT` badges from candidate output, and paginates multi-page A4 PDFs with headers, footers, page numbers, and signature blocks.
   - `AdminDashboardPage`: Adds full sub-views for Finance Overview, Invoices/Payouts/Refunds (`DISABLED`), Disputes, and Platform/Developer Reports, using `Button variant="outline-inverse"` in dark headers.
   - **Assets, Accessibility, Lazy Routing & Docs**: Updates SVG logos (`dds-expo-ai-logo-dark.svg`, aligned wordmarks, favicons, 180px Apple touch icon, OG image), adds `React.lazy` + `Suspense` route splitting, enforces $\ge 44\text{px}$ mobile touch targets and `aria-expanded` / `aria-label` attributes, sets `"name": "dds-expo-ai"` in `package.json` with clean `npm install` compatibility, and writes a comprehensive project `README.md`.
