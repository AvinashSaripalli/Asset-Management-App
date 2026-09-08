# Asset Management Web Application

A full-stack asset management system built with React, Node.js, Express, and PostgreSQL.

## Features

- **Authentication & Authorization** - JWT-based auth with role-based access (Admin, Manager, Viewer)
- **Asset Management** - Full CRUD for assets with image upload, categories, locations, status tracking
- **Dashboard** - Visual analytics with charts for asset status, categories, monthly trends, and depreciation
- **Maintenance Tracking** - Log and track maintenance activities per asset
- **Audit Trail** - Complete history of all actions with user and timestamp
- **CSV Export** - Export your asset inventory to CSV
- **Responsive UI** - Modern interface built with React and Tailwind CSS

## Tech Stack

### Frontend
- React 18 + Vite
- Redux Toolkit (state management)
- React Router v6
- Tailwind CSS
- Recharts (charts)
- Axios

### Backend
- Node.js + Express
- PostgreSQL + Prisma ORM
- JWT Authentication
- Multer (file uploads)
- bcryptjs (password hashing)

## Prerequisites

- Node.js (v18+)
- PostgreSQL (v14+)
- npm

## Setup Instructions

### 1. Install dependencies

```bash
# From the project root
npm install

# Server dependencies
cd server && npm install

# Client dependencies
cd ../client && npm install
```

### 2. Configure the database

Create a PostgreSQL database and update the connection string in `server/.env`:

```
DATABASE_URL="postgresql://<username>:<password>@localhost:5432/asset_management"
```

### 3. Run migrations and seed the database

```bash
cd server
npx prisma migrate dev --name init
npm run db:seed
```

### 4. Start the application

```bash
# From the project root - starts both server and client
npm run dev
```

Or run them separately:
```bash
# Terminal 1 - Backend (port 5000)
cd server && npm run dev

# Terminal 2 - Frontend (port 5173)
cd client && npm run dev
```

Open [http://localhost:5174](http://localhost:5174)

## Demo Accounts

| Role    | Email                 | Password    |
| ------- | --------------------- | ----------- |
| Admin   | admin@example.com     | Admin@123   |
| Manager | manager@example.com   | Manager@123 |
| Viewer  | viewer@example.com    | Viewer@123  |

## Project Structure

```
├── client/               # React frontend
│   └── src/
│       ├── components/   # Reusable UI components
│       ├── features/     # Redux slices (auth, assets, etc.)
│       ├── pages/        # Route-level components
│       ├── services/     # API calls
│       └── utils/        # Helpers and constants
├── server/               # Node.js backend
│   └── src/
│       ├── config/       # Database and config
│       ├── controllers/  # Route handlers
│       ├── middlewares/  # Auth, error handling, uploads
│       ├── routes/       # Express routers
│       └── utils/        # Helpers
└── prisma/               # Prisma schema and migrations
```

## API Endpoints

### Auth
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login
- `POST /api/auth/logout` - Logout
- `GET /api/auth/me` - Get current user

### Assets
- `GET /api/assets` - List assets with filters and pagination
- `POST /api/assets` - Create asset (Admin/Manager)
- `GET /api/assets/:id` - Get asset by ID
- `PUT /api/assets/:id` - Update asset (Admin/Manager)
- `DELETE /api/assets/:id` - Delete asset (Admin)

### Other
- `GET/POST /api/categories` - Manage categories
- `GET/POST /api/locations` - Manage locations
- `GET /api/dashboard/stats` - Dashboard statistics
- `GET /api/dashboard/depreciation` - Depreciation report
- `GET /api/audit-logs` - Audit logs (Admin/Manager)
- `GET/POST /api/maintenance` - Maintenance records
- `GET/PUT/DELETE /api/users` - User management (Admin)

## Role-Based Permissions

| Feature          | Admin | Manager | Viewer |
| ---------------- | ----- | ------- | ------ |
| View assets      | ✓     | ✓       | ✓      |
| Create/edit assets | ✓   | ✓       | ✗      |
| Delete assets    | ✓     | ✗       | ✗      |
| Categories       | Full  | CRUD    | Read   |
| Locations        | Full  | CRUD    | Read   |
| Maintenance      | Full  | Add/View| ✗      |
| Audit log        | ✓     | ✓       | ✗      |
| User management  | ✓     | ✗       | ✗      |
