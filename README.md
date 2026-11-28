# CityCare Hospital Management System

A full-stack hospital-operations portfolio application demonstrating patient administration, appointment workflows, clinical-support modules, billing, inventory and staff operations.

> **Important:** This is a software portfolio/demo project, not a certified clinical system or a production hospital information system. Do not enter real patient records, protected health information or live clinical data.

## Overview

CityCare brings multiple hospital workflows into role-oriented workspaces. The current feature set includes patient registration, doctor scheduling, appointments, ward and bed management, pharmacy, laboratory, billing, insurance, staff operations and administrative reporting.

## Roles and workspaces

| Role | Example workflows |
|---|---|
| Admin | Staff administration, departments, payroll, recruitment and analytics |
| Doctor | Appointments, OPD queue, prescriptions, lab review and discharge workflows |
| Nurse | Ward/bed operations, vitals, medication notes and duty roster |
| Receptionist | Patient registration, appointments, billing and insurance |
| Patient | Appointment requests, prescriptions, lab reports and bills |

## Functional areas

- **Patient care:** patient records, appointments, OPD queue, prescriptions, vitals, lab reports and discharge.
- **Emergency operations:** ambulance dispatch and fleet information.
- **Facilities:** wards, beds, OT scheduling and visitor passes.
- **Finance and supply:** billing, insurance claims, pharmacy, inventory and purchase orders.
- **Workforce:** staff hierarchy, payroll, attendance, roster, recruitment and appraisals.
- **Administration:** notices, feedback, analytics and compliance-oriented workflows.

Feature availability should be verified against the current application and configured services; a listed module is not a certification of clinical completeness.

## Technology

| Layer | Technology |
|---|---|
| Frontend | React, Vite |
| Backend | Node.js, Express 5 |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcryptjs, email OTP |
| Security libraries | Helmet, express-rate-limit, express-validator |
| Realtime | Socket.IO |
| Documents | PDFKit, Cloudinary / Multer |
| API documentation | Swagger UI |

## Repository structure

```text
client/
  src/
    components/
    context/
    i18n/
    pages/
server/
  routes/
  models/
  seed/
  server.js
  swagger.js
```

## Local setup

### Requirements

- Node.js and npm
- MongoDB
- Email account/app password for OTP flows
- Cloudinary credentials if the configured upload flows are used

### 1. Configure the backend

```bash
cd server
npm install
```

Create `server/.env`:

```dotenv
MONGO_URI=mongodb://127.0.0.1:27017/citycare_hospital
JWT_SECRET=replace-with-at-least-32-random-characters
OTP_HASH_SECRET=replace-with-a-separate-32-byte-random-secret
EMAIL_USER=your_email@example.com
EMAIL_PASS=your_email_app_password
CLIENT_URL=http://localhost:5173
PORT=5000
```

Before the first login, provision exactly one administrator from the server environment. Set
`BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_EMAIL` and a unique
`BOOTSTRAP_ADMIN_PASSWORD` (16-72 bytes), then run:

```bash
npm run bootstrap:admin
```

The command refuses to run once an Admin account exists. Remove the
`BOOTSTRAP_ADMIN_*` values from the environment after successful setup.
Public OTP registration creates Patient accounts only. OTPs are stored as keyed
HMAC hashes, expire after three minutes, and allow at most five verification
attempts before lockout. Set a dedicated `OTP_HASH_SECRET` (at least 32 random
characters) and keep it private; if omitted, the backend uses `JWT_SECRET` as a
compatibility fallback. Existing OTPs are invalidated when the hash secret changes.

An authenticated Admin can provision Doctor, Nurse and Receptionist accounts
through `POST /api/admin/users`; the request requires a 16-72 byte initial
password. Admin accounts are not publicly registerable and the initial Admin
must be created once with `npm run bootstrap:admin` using deployment secrets.
The staff seed/sync and admin reporting endpoints require a persisted Admin role.

Start the API:

```bash
npm start
```

### 2. Start the frontend

In a second terminal:

```bash
cd client
npm install
npm run dev
```

Use the frontend's configured API base URL to point to the local API.

## Security, privacy and production limitations

The active server now hashes email OTPs with a keyed HMAC, enforces atomic five-attempt limits and one-time consumption, restricts public signup to Patient, and exposes staff-account provisioning only to persisted Admin accounts. The active server also applies an explicit Express CORS allowlist and matching Socket.IO origin allowlist using the comma-separated `CLIENT_URL` setting, Helmet, a 1 MB JSON body limit, and authentication-route rate limiting. It also requires `MONGO_URI` instead of silently falling back to a local database. These are baseline controls, not a complete security boundary. Verify authentication and role authorization on every sensitive route and realtime event, and harden upload handling and file access before deployment.

Before any real deployment, the project requires:

- A documented threat model and independent security review.
- Strong tenant/role isolation and authorization tests.
- Private file storage with access-controlled downloads and retention rules.
- Audit coverage for sensitive clinical and financial operations.
- Encrypted transport, backups, monitoring and incident-response procedures.
- Privacy, regulatory and clinical workflow review by qualified professionals.

Use synthetic demo data only. No claim of HIPAA, GDPR, Indian healthcare regulatory or clinical certification is made.

## Tests and verification

The backend package provides a Jest test command:

```bash
cd server
npm test
```

Run the frontend production build using the client package's build script. A successful build alone does not establish clinical safety or production readiness.

## Maintainer

**Matiur Rahaman** · [GitHub](https://github.com/matiur25580)

## Live Demo

**Frontend:** [Open Live Demo](https://hospital-management-system-drab-one.vercel.app)

> This link points to the deployed frontend. Features that depend on the API, database, email, file storage, or other external services may require the corresponding backend services and environment variables to be configured. Use test data only; this demo is not a production service.


## Dashboard Gallery

Explore 12 illustrative CityCare workspaces for hospital operations, patient administration, appointments, staff, wards and beds, laboratory, pharmacy, billing and insurance, emergency care, OT scheduling, attendance and analytics. All visuals use synthetic sample values and are not live clinical screenshots or real patient/health records. This portfolio project is not a certified clinical system.

### 01. Hospital Operations Overview

Hospital capacity, patient flow, appointments and operational readiness.

![Hospital Operations Overview dashboard preview](docs/readme-dashboard-gallery/dashboard-01.svg)

### 02. Patient Administration

Patient registrations, records, demographics and registration workflow.

![Patient Administration dashboard preview](docs/readme-dashboard-gallery/dashboard-02.svg)

### 03. Appointments & OPD Queue

Appointment schedules, doctor availability, OPD waiting and visit status.

![Appointments & OPD Queue dashboard preview](docs/readme-dashboard-gallery/dashboard-03.svg)

### 04. Doctor & Staff Workspace

Clinician schedules, staff availability, duty rosters and workload distribution.

![Doctor & Staff Workspace dashboard preview](docs/readme-dashboard-gallery/dashboard-04.svg)

### 05. Ward & Bed Management

Ward capacity, bed allocation, occupancy and discharge readiness.

![Ward & Bed Management dashboard preview](docs/readme-dashboard-gallery/dashboard-05.svg)

### 06. Laboratory Operations

Lab orders, sample collection, processing stages and report turnaround.

![Laboratory Operations dashboard preview](docs/readme-dashboard-gallery/dashboard-06.svg)

### 07. Pharmacy & Inventory

Medicine stock, dispensing activity, low-stock alerts and replenishment.

![Pharmacy & Inventory dashboard preview](docs/readme-dashboard-gallery/dashboard-07.svg)

### 08. Billing & Insurance

Patient billing, invoice status, insurance claims and outstanding balances.

![Billing & Insurance dashboard preview](docs/readme-dashboard-gallery/dashboard-08.svg)

### 09. Emergency & Ambulance

Emergency arrivals, triage priority, ambulance dispatch and response status.

![Emergency & Ambulance dashboard preview](docs/readme-dashboard-gallery/dashboard-09.svg)

### 10. OT & Procedure Scheduling

Operation theatre schedules, procedure slots, preparation and utilization.

![OT & Procedure Scheduling dashboard preview](docs/readme-dashboard-gallery/dashboard-10.svg)

### 11. Staff Attendance & Payroll

Staff attendance, shift completion, leave requests and payroll readiness.

![Staff Attendance & Payroll dashboard preview](docs/readme-dashboard-gallery/dashboard-11.svg)

### 12. Hospital Analytics & Compliance

Service performance, patient flow, audit tasks and operational reporting.

![Hospital Analytics & Compliance dashboard preview](docs/readme-dashboard-gallery/dashboard-12.svg)
