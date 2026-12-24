# SOLARIS AI

**Power Smarter. Save More. Stay Powered.**

Intelligent Solar Energy & Home Power Management Platform built with React (Vite), Node.js (Express), and MySQL (phpMyAdmin).

## Key Implemented Modules
- **Landing, Navbar & Footer**: Dark Energy-Tech UI with explicit data-source labeling.
- **Authentication & RBAC**: JWT auth, `bcrypt` password hashing, `Zod` validation, and `user` / `technician` / `admin` roles.
- **Properties & Solar Systems**: Multi-property management with battery and inverter specifications.
- **Energy Calculation Engine & Simulation**: Time-step battery balance, `SOC_min` reserve enforcement, and 24h telemetry seeding into `energy_logs`.
- **Dashboard & Charts**: Database-backed KPIs and `Recharts` visualizations.
- **Appliances & What-If Simulator**: Priority-based appliance CRUD and baseline-vs-simulated runtime/cost comparisons.
- **Intelligence & AI Advisor**: Statistical anomaly detection, flexible load scheduling, and DB-grounded advisor with deterministic fallback.
- **Admin & Tariffs**: Role-protected admin overview and configurable grid/generator/CAPEX tariff settings.

## Local Setup
1. Import `database/schema.sql` into MySQL via **phpMyAdmin**.
2. Configure `backend/.env` and run:
   ```bash
   cd backend && npm run dev