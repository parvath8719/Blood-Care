# Blood Care — Blood Donor Management System

A full-stack MERN Blood Donor Management System built with React, TypeScript, Tailwind CSS, Axios, React Router, Node.js, Express, and MongoDB (Mongoose), featuring JWT authentication, bcrypt password hashing, role-based access control, and a privacy-preserving donor contact-request workflow.

## Project Structure

```text
├── backend/
│   ├── config/db.ts              # MongoDB Mongoose connection + local persistence fallback
│   ├── controllers/              # Auth, Donor, Admin, and Contact controllers
│   ├── middleware/               # JWT protect, RBAC authorize, and error handler
│   ├── models/                   # User, Donor, ContactMessage, and ContactRequest schemas
│   ├── routes/                   # REST API routers (/api/auth, /api/donors, /api/admin, /api/contact)
│   └── utils/                    # JWT helpers, input validation, and database repository
├── src/
│   ├── assets/images/            # Generated clinical healthcare photography
│   ├── components/               # Navbar, Footer, DonorCard, ContactRequestModal, ProtectedRoute
│   ├── context/AuthContext.tsx   # In-memory JWT & user session state
│   ├── hooks/useAuth.ts
│   ├── layouts/MainLayout.tsx
│   ├── pages/                    # Home, Find Donors, Register, Login, Donor Dashboard, Admin Console, About, Contact
│   ├── services/api.ts           # Axios client with Bearer token interceptor
│   └── types/index.ts
└── server.ts                     # Express entry point serving API + Vite/static SPA on port 3000
```

## Setup & Running Locally

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env` and set your MongoDB connection string:
   ```env
   MONGODB_URI=mongodb://localhost:27017/bloodcare
   ADMIN_ACCESS_CODE=your-optional-admin-passcode
   ```
   > If `MONGODB_URI` is not set, the server automatically activates a local persisted JSON store (`.data/blood_donor_db.json`) and seeds initial public donor records across all 8 blood groups so the application runs immediately.

3. **Run in development**
   ```bash
   npm run dev
   ```

4. **Build and run in production**
   ```bash
   npm run build
   npm start
   ```

## Administrator Access

- Navigate to `/login?tab=admin`.
- If `ADMIN_ACCESS_CODE` is configured in `.env`, sign in using your email and the configured passcode.
- If no administrator account exists yet and `ADMIN_ACCESS_CODE` is unset, use the one-time **First-Run Administrator Setup** form on the Admin Login tab to claim the primary admin account.
