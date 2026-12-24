// ============================================================================
// SOLARIS AI - Properties & Solar Systems Controller
// Manages user-owned properties and their linked solar systems with RBAC isolation.
// ============================================================================

const { z } = require('zod');
const { pool } = require('../config/db');

// --- Validation Schemas ---
const createPropertySchema = z.object({
  name: z.string().trim().min(2).max(140),
  propertyType: z.enum(['residential', 'commercial']).optional().default('residential'),
  country: z.string().trim().max(80).optional().default('Lebanon'),
  city: z.string().trim().max(80).optional().default(''),
  address: z.string().trim().max(255).optional().default(''),
  timezone: z.string().trim().max(64).optional().default('Asia/Beirut'),
});

const createSystemSchema = z.object({
  propertyId: z.coerce.number().int().positive(),
  name: z.string().trim().min(2).max(140),
  dataSourceMode: z.enum(['simulation', 'csv', 'hardware']).optional().default('simulation'),
  installedCapacityKw: z.coerce.number().nonnegative().max(10000),
  batteryCapacityKwh: z.coerce.number().nonnegative().max(100000).optional().default(10),
  minSocPct: z.coerce.number().min(0).max(95).optional().default(20),
  inverterPowerKw: z.coerce.number().nonnegative().max(10000).optional().default(5),
});

// --- GET /api/properties ---
async function listProperties(req, res, next) {
  try {
    const isAdmin = req.user.role === 'admin';

    const [properties] = isAdmin
      ? await pool.query(
          `SELECT id, user_id, name, property_type, country, city, address, timezone, created_at
           FROM properties
           ORDER BY created_at DESC`
        )
      : await pool.query(
          `SELECT id, user_id, name, property_type, country, city, address, timezone, created_at
           FROM properties
           WHERE user_id = ?
           ORDER BY created_at DESC`,
          [req.user.id]
        );

    const [systems] = await pool.query(
      `SELECT s.id, s.property_id, s.name, s.data_source_mode, s.status,
              s.installed_capacity_kw, s.created_at,
              b.capacity_kwh AS battery_capacity_kwh,
              b.current_soc_pct AS battery_soc_pct,
              b.min_soc_pct AS battery_min_soc_pct,
              i.rated_power_kw AS inverter_power_kw
       FROM solar_systems s
       LEFT JOIN batteries b ON b.system_id = s.id
       LEFT JOIN inverters i ON i.system_id = s.id
       ORDER BY s.created_at DESC`
    );

    const systemsByProperty = new Map();
    for (const sys of systems) {
      if (!systemsByProperty.has(sys.property_id)) {
        systemsByProperty.set(sys.property_id, []);
      }
      systemsByProperty.get(sys.property_id).push(sys);
    }

    const enriched = properties.map((prop) => ({
      ...prop,
      systems: systemsByProperty.get(prop.id) || [],
    }));

    return res.status(200).json({
      status: 'ok',
      properties: enriched,
    });
  } catch (error) {
    return next(error);
  }
}

// --- POST /api/properties ---
async function createProperty(req, res, next) {
  try {
    const parsed = createPropertySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid property details.',
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const { name, propertyType, country, city, address, timezone } = parsed.data;

    const [result] = await pool.query(
      `INSERT INTO properties (user_id, name, property_type, country, city, address, timezone)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [req.user.id, name, propertyType, country, city || null, address || null, timezone]
    );

    return res.status(201).json({
      status: 'ok',
      message: 'Property created successfully.',
      property: {
        id: result.insertId,
        user_id: req.user.id,
        name,
        property_type: propertyType,
        country,
        city,
        address,
        timezone,
        systems: [],
      },
    });
  } catch (error) {
    return next(error);
  }
}

// --- POST /api/properties/systems ---
async function createSolarSystem(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const parsed = createSystemSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid solar system details.',
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const {
      propertyId,
      name,
      dataSourceMode,
      installedCapacityKw,
      batteryCapacityKwh,
      minSocPct,
      inverterPowerKw,
    } = parsed.data;

    // Verify property ownership unless admin
    const [propRows] = await connection.query(
      'SELECT id, user_id FROM properties WHERE id = ? LIMIT 1',
      [propertyId]
    );

    if (propRows.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Property not found.',
      });
    }

    if (req.user.role !== 'admin' && propRows[0].user_id !== req.user.id) {
      return res.status(403).json({
        status: 'error',
        message: 'You do not own this property.',
      });
    }

    await connection.beginTransaction();

    // 1. Create solar system
    const [sysResult] = await connection.query(
      `INSERT INTO solar_systems (property_id, name, data_source_mode, status, installed_capacity_kw)
       VALUES (?, ?, ?, 'active', ?)`,
      [propertyId, name, dataSourceMode, installedCapacityKw]
    );
    const systemId = sysResult.insertId;

    // 2. Create default battery configuration
    await connection.query(
      `INSERT INTO batteries (system_id, chemistry, capacity_kwh, min_soc_pct, current_soc_pct)
       VALUES (?, 'LiFePO4', ?, ?, 80.00)`,
      [systemId, batteryCapacityKwh, minSocPct]
    );

    // 3. Create default inverter configuration
    await connection.query(
      `INSERT INTO inverters (system_id, model, rated_power_kw, efficiency_pct, status)
       VALUES (?, 'Hybrid Inverter', ?, 95.00, 'online')`,
      [systemId, inverterPowerKw]
    );

    await connection.commit();

    return res.status(201).json({
      status: 'ok',
      message: 'Solar system created with default battery and inverter.',
      system: {
        id: systemId,
        property_id: propertyId,
        name,
        data_source_mode: dataSourceMode,
        status: 'active',
        installed_capacity_kw: installedCapacityKw,
        battery_capacity_kwh: batteryCapacityKwh,
        battery_soc_pct: 80,
        battery_min_soc_pct: minSocPct,
        inverter_power_kw: inverterPowerKw,
      },
    });
  } catch (error) {
    await connection.rollback();
    return next(error);
  } finally {
    connection.release();
  }
}

module.exports = {
  listProperties,
  createProperty,
  createSolarSystem,
};