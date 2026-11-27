# AI-Powered RTI Auto-Responder

> **Demonstration Project:** This application is an academic and technology demonstration portal for managing Right to Information (RTI) workflows. It is **not** an official Government of India website or service.

An intelligent, human-in-the-loop Right to Information (RTI) management platform built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **MongoDB/Mongoose**, and **Google Gemini AI**.

Citizens can submit RTI applications online, upload supporting documents, and track their status. Gemini AI automatically categorizes requests, recommends relevant departments, searches historical RTIs semantically, and prepares structured draft responses—while **authorized Government Officers retain 100% control** over reviewing, editing, approving, and dispatching official replies.

---

## Key Features

### 1. Citizen Portal (`/citizen/*`)
- Secure registration, login, profile management, and password reset.
- Multi-section RTI submission form with unique tracking number generation (`RTI-YYYY-XXXXXXXX`).
- Magic-byte-validated supporting document uploads (PDF, JPG, PNG up to 5 MB).
- Searchable, filterable, paginated **My Applications** list and **Track RTI** lookup.
- Real-time status timeline, in-app notifications, email alerts (via Nodemailer), and downloadable official responses.

### 2. AI-Powered Processing Engine (`src/lib/ai/`)
- **Automatic Categorization**: Classifies RTIs into 10 domains (`Education`, `Healthcare`, `Agriculture`, `Transportation`, `Electricity`, `Water Supply`, `Municipal Services`, `Police and Public Safety`, `Government Schemes`, `Other`) with Zod-validated structured JSON output.
- **Department Identification**: Matches queries against real departments stored in MongoDB and flags low-confidence cases for manual officer review.
- **Semantic Search**: Generates vector embeddings (`gemini-embedding-001`) and retrieves the top 5 similar historical RTIs using MongoDB Atlas Vector Search when configured (`MONGODB_ATLAS_VECTOR_INDEX`) or an explicit local cosine similarity fallback (`LOCAL_COSINE_FALLBACK`).
- **Draft Generation**: Produces structured `[DRAFT RESPONSE — FOR OFFICER REVIEW AND APPROVAL]` replies with `[OFFICER VERIFICATION REQUIRED: ...]` markers—never fabricating facts or auto-sending replies.

### 3. Officer Portal (`/officer/*`)
- 8-metric Officer Dashboard with priority queue and department workload breakdown.
- Searchable, filterable review queue with AI suggested department and status badges.
- Structured AI Review Workspace: Citizen Question, AI Analysis, Department Recommendation, Similar Historical RTIs, and Draft Editor with **Edit**, **Regenerate**, **Approve**, **Reject** (with mandatory reason), and **Send Final Response** confirmation dialogs.

### 4. Super Admin Console (`/admin/*`)
- Real-time KPI overview across Citizens, Officers, Departments, RTIs, and AI processing.
- **Department Management**: Create, view details, edit, activate/deactivate, and safely delete departments.
- **Officer Management**: Create officer accounts, search/filter, view details, edit profiles, reassign departments, and monitor workload.
- **User Management & Central RTI Assignment**: Manage accounts and assign/reassign RTIs to officers.
- **Analytics & Reports**: Interactive Recharts visualizations backed by MongoDB aggregation pipelines, plus filtered CSV report exports.
- **Audit Logs & System Health**: Immutable audit trail and operational health monitoring.

---

## Tech Stack

- **Frontend**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide React, React Hook Form, Zod, Recharts, Sonner
- **Backend**: Next.js API Routes & Server Actions, Node.js, MongoDB, Mongoose
- **Authentication & Security**: `bcryptjs` password hashing, `jose` HTTP-only JWT cookies with `tokenVersion` session invalidation, server-side RBAC, MongoDB-backed rate limiting, magic-byte file upload validation
- **AI**: Google Gen AI SDK (`@google/genai`) with Gemini generation (`gemini-3.5-flash-lite` + model fallback) and `gemini-embedding-001`
- **Email**: Nodemailer (with graceful fallback to in-app notifications when SMTP credentials are not configured)

---

## Getting Started

### Prerequisites
- Node.js 20+
- MongoDB (local instance or MongoDB Atlas)
- Google Gemini API Key

### 1. Clone & Install
```bash
git clone <your-repo-url>
cd rti-auto-responder
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your values:

```bash
cp .env.example .env.local
```

Required variables in `.env.local`:
```env
MONGODB_URI=mongodb://127.0.0.1:27017/rti_auto_responder
GEMINI_API_KEY=your_gemini_api_key
JWT_SECRET=your_strong_random_secret
NEXT_PUBLIC_APP_URL=http://localhost:3000
EMAIL_USER=
EMAIL_PASSWORD=
```

Optional:
- `MONGODB_ATLAS_VECTOR_INDEX`: Name of your MongoDB Atlas Vector Search index (if omitted, semantic search uses local cosine similarity over stored embeddings).
- `GEMINI_MODEL` / `GEMINI_EMBEDDING_MODEL`: Override default Gemini models.

### 3. Run Locally
```bash
# Development server
npm run dev

# Type-check, lint, and production build
npx tsc --noEmit
npm run lint
npm run build
npm run start
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Project Structure

```text
src/
├── app/
│   ├── (public)/          # Landing, About RTI, How It Works, Login, Register, Password Reset
│   ├── admin/             # Super Admin dashboard, analytics, reports, users, departments, officers, audit logs, health
│   ├── api/               # REST API routes (auth, applications, departments, ai, admin, upload, files, notifications)
│   ├── citizen/           # Citizen dashboard, RTI submit, applications, track, notifications, profile
│   └── officer/           # Officer dashboard, review queue, AI draft review workspace, notifications
├── components/
│   ├── layout/            # Navbar, Footer, DashboardShell
│   ├── officer/           # OfficerAIReviewPanel
│   └── ui/                # Reusable UI primitives (Button, Card, Table, Dialog, StatusBadge, etc.)
├── lib/
│   ├── ai/                # Gemini client, categorization, department matching, semantic search, draft & pipeline
│   ├── auth.ts            # Password hashing, session helpers, RBAC guards
│   ├── db.ts              # Cached Mongoose connection & model registration
│   ├── email.ts           # Nodemailer templates & delivery logging
│   ├── notifications.ts   # Deduplicated MongoDB notifications
│   ├── rate-limit.ts      # MongoDB-backed rate limiter
│   └── validators.ts      # Zod validation schemas
├── models/                # Mongoose schemas (User, Department, Officer, RTIApplication, AIAnalysis, RTIResponse, Notification, AuditLog, RateLimit)
└── middleware.ts          # Edge route protection and role-based redirects
```

---

## License

This project is licensed under the [MIT License](LICENSE).
