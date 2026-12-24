// ============================================================================
// SOLARIS AI - Admin & Tariff/Savings Controller
// Enforces RBAC admin permissions on platform metrics and user status updates.
// ============================================================================

const { z } = require('zod');
const { pool } = require('../config/db');

const tariffSchema = z.object({
  propertyId: z.coerce.number().int().positive(),
  currency: z.string().trim().min(2).max(10).default('USD'),
  gridRatePerKwh: z.coerce.number().nonnegative().default(0.1),
  generatorRatePerKwh: z.coerce.number().nonnegative().default(0.38),
  monthlySubscriptionFee: z.coerce.number().nonnegative().default(15),
  annualOpexEstimate: z.coerce.number().nonnegative().default(200),
  capexInvestment: z.coerce.number().nonnegative().default(6500),
});

// --- GET /api/admin/overview ---
async function getPlatformOverview(_req, res, next) {
  try {
    const [[usersCount]] = await pool.query('SELECT COUNT(*) AS total FROM users');
    const [[propsCount]] = await pool.query('SELECT COUNT(*) AS total FROM properties');
    const [[systemsCount]] = await pool.query('SELECT COUNT(*) AS total FROM solar_systems');
    const [[activeSystems]] = await pool.query(
      "SELECT COUNT(*) AS total FROM solar_systems WHERE status = 'active'"
    );
    const [[energyTotals]] = await pool.query(
      `SELECT
         COALESCE(SUM(solar_kw), 0) AS total_solar_kwh_proxy,
         COALESCE(SUM(load_kw), 0) AS total_load_kwh_proxy
       FROM energy_logs`
    );

    const [users] = await pool.query(
      `SELECT u.id, u.full_name, u.email, u.is_active, r.name AS role, u.created_at
       FROM users u
       INNER JOIN roles r ON r.id = u.role_id
       ORDER BY u.created_at DESC`
    );

    return res.status(200).json({
      status: 'ok',
      metrics: {
        totalUsers: Number(usersCount.total),
        totalProperties: Number(propsCount.total),
        totalSystems: Number(systemsCount.total),
        activeSystems: Number(activeSystems.total),
        totalSolarKwhProxy: Number(Number(energyTotals.total_solar_kwh_proxy).toFixed(2)),
        totalLoadKwhProxy: Number(Number(energyTotals.total_load_kwh_proxy).toFixed(2)),
      },
      users,
    });
  } catch (error) {
    return next(error);
  }
}

// --- PATCH /api/admin/users/:id/status ---
async function toggleUserStatus(req, res, next) {
  try {
    const userId = Number(req.params.id);
    const isActive = req.body?.isActive ? 1 : 0;

    await pool.query('UPDATE users SET is_active = ? WHERE id = ?', [isActive, userId]);
    return res.status(200).json({ status: 'ok', message: 'User status updated.' });
  } catch (error) {
    return next(error);
  }
}

// --- POST /api/admin/tariffs ---
async function upsertTariff(req, res, next) {
  try {
    const parsed = tariffSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid tariff values.',
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const t = parsed.data;

    // Ownership check unless admin
    const [props] = await pool.query(
      'SELECT id, user_id FROM properties WHERE id = ? LIMIT 1',
      [t.propertyId]
    );
    if (props.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Property not found.' });
    }
    if (req.user.role !== 'admin' && props[0].user_id !== req.user.id) {
      return res.status(403).json({ status: 'error', message: 'Access denied.' });
    }

    const [existing] = await pool.query(
      'SELECT id FROM electricity_tariffs WHERE property_id = ? LIMIT 1',
      [t.propertyId]
    );

    if (existing.length > 0) {
      await pool.query(
        `UPDATE electricity_tariffs
         SET currency = ?, grid_rate_per_kwh = ?, generator_rate_per_kwh = ?,
             monthly_subscription_fee = ?, annual_opex_estimate = ?, capex_investment = ?
         WHERE property_id = ?`,
        [
          t.currency,
          t.gridRatePerKwh,
          t.generatorRatePerKwh,
          t.monthlySubscriptionFee,
          t.annualOpexEstimate,
          t.capexInvestment,
          t.propertyId,
        ]
      );
    } else {
      await pool.query(
        `INSERT INTO electricity_tariffs (
          property_id, currency, grid_rate_per_kwh, generator_rate_per_kwh,
          monthly_subscription_fee, annual_opex_estimate, capex_investment
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          t.propertyId,
          t.currency,
          t.gridRatePerKwh,
          t.generatorRatePerKwh,
          t.monthlySubscriptionFee,
          t.annualOpexEstimate,
          t.capexInvestment,
        ]
      );
    }

    return res.status(200).json({ status: 'ok', message: 'Tariff saved.' });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getPlatformOverview,
  toggleUserStatus,
  upsertTariff,
};