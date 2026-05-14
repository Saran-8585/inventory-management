# StorePro - Inventory Management & Billing System

A full-featured inventory management and billing system built with the MERN stack (using SQLite).

## Tech Stack

- **Frontend**: React (Vite), Tailwind CSS, shadcn/ui, Recharts, jsPDF
- **Backend**: Node.js, Express.js, better-sqlite3
- **Auth**: JWT (JSON Web Tokens)
- **Database**: SQLite (file-based, zero setup)

## Features

- **Dashboard** — Stats cards, sales charts, recent activity, low stock alerts
- **Product Management** — CRUD operations with search, filter, stock status badges
- **Category Management** — CRUD with product count, delete protection
- **Stock Management** — Adjustments with logging, full history with filters
- **Billing/Invoicing** — Create bills with live calculations, tax breakdown, PDF download
- **Customer Management** — Track customers, view purchase history
- **Reports** — Sales, product-wise, and stock reports with CSV export
- **Role-based Access** — Admin (full access) and Staff (limited access)

## Setup Instructions

### Prerequisites
- Node.js 18+ and npm

### Installation

```bash
# Install all dependencies (root, server, and client)
npm run install:all

# Start the application (both server and client)
npm run dev
```

The server runs on `http://localhost:5000` and the client on `http://localhost:3000`.

### Seed Credentials

| Role  | Email            | Password  |
|-------|------------------|-----------|
| Admin | admin@store.com  | admin123  |
| Staff | staff@store.com  | staff123  |

The database seeds automatically on first run with 40 products, 5 customers, 30 bills, and stock adjustment history.

## Project Structure

```
inventory-billing/
├── client/                      # React frontend (Vite)
│   └── src/
│       ├── components/          # UI and layout components
│       │   ├── layout/          # AppLayout, Sidebar
│       │   └── ui/              # shadcn-style components
│       ├── pages/               # 12+ page components
│       ├── context/             # Auth context
│       ├── hooks/               # Custom hooks
│       └── utils/               # Axios instance
├── server/                      # Express backend
│   ├── controllers/             # Route handlers
│   ├── routes/                  # API route definitions
│   ├── middleware/              # JWT auth middleware
│   ├── db/                      # Database setup and seed
│   └── index.js                 # Entry point
└── data/                        # SQLite database file (auto-created)
```

## API Routes

### Auth
- `POST /api/auth/login` — Login with email/password
- `GET /api/auth/me` — Get current user

### Dashboard
- `GET /api/dashboard/stats` — Summary statistics
- `GET /api/dashboard/recent-bills` — Last 5 bills
- `GET /api/dashboard/low-stock` — Low stock products
- `GET /api/dashboard/sales-chart` — Daily sales (7 days)
- `GET /api/dashboard/category-chart` — Top 5 categories
- `GET /api/dashboard/monthly-chart` — Monthly revenue (6 months)

### Products
- `GET /api/products` — List with search, filter, pagination
- `GET /api/products/search` — Quick search for billing
- `GET /api/products/:id` — Single product
- `POST /api/products` — Create (admin)
- `PUT /api/products/:id` — Update (admin)
- `DELETE /api/products/:id` — Delete (admin)

### Categories, Stock, Customers, Bills, Reports
— Full CRUD with role-based access control.

## License

MIT
