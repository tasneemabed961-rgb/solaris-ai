// ============================================================================
// SOLARIS AI - Appliances Management Controller
// CRUD operations for household appliances linked to user-owned solar systems.
// ============================================================================

const { z } = require('zod');
const { pool } = require('../config/db');

// --- Validation Schema ---
const createApplianceSchema = z.object({
  systemId: z.coerce.number().int().positive(),
  name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(80).optional().default('General'),
  ratedWatts: z.coerce.number().positive().max(50000),
  estimatedDailyHours: z.coerce.number().positive().max(24).optional().default(1),
  priority: z.enum(['essential', 'important', 'optional']).optional().default('optional'),
  scheduleType: z.enum(['fixed', 'flexible']).optional().default('flexible'),
  durationHours: z.coerce.number().positive().max(24).optional().default(1),
  preferredWindow: z.string().trim().max(60).optional().default('10:00 - 15:00'),
});

// --- Helper: Verify System Ownership ---
async function verifySystemOwnership(systemId, user) {
  const [rows] = await pool.query(
    `SELECT s.id, p.user_id
     FROM solar_systems s
     INNER JOIN properties p ON p.id = s.property_id
     WHERE s.id = ?
     LIMIT 1`,
    [systemId]
  );
  if (rows.length === 0) return { ok: false, status: 404, message: 'Solar system not found.' };
  if (user.role !== 'admin' && rows[0].user_id !== user.id) {
    return { ok: false, status: 403, message: 'Access denied for this solar system.' };
  }
  return { ok: true };
}

// --- GET /api/appliances/:systemId ---
async function listAppliances(req, res, next) {
  try {
    const systemId = Number(req.params.systemId);
    const authCheck = await verifySystemOwnership(systemId, req.user);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({ status: 'error', message: authCheck.message });
    }

    const [rows] = await pool.query(
      `SELECT id, system_id, name, category, rated_watts, estimated_daily_hours,
              priority, schedule_type, duration_hours, preferred_window, is_active, created_at
       FROM appliances
       WHERE system_id = ?
       ORDER BY FIELD(priority, 'essential', 'important', 'optional'), created_at DESC`,
      [systemId]
    );

    const enriched = rows.map((item) => ({
      ...item,
      daily_kwh: Number(
        ((Number(item.rated_watts) * Number(item.estimated_daily_hours)) / 1000).toFixed(3)
      ),
    }));

    return res.status(200).json({
      status: 'ok',
      appliances: enriched,
    });
  } catch (error) {
    return next(error);
  }
}

// --- POST /api/appliances ---
async function createAppliance(req, res, next) {
  try {
    const parsed = createApplianceSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid appliance details.',
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const data = parsed.data;
    const authCheck = await verifySystemOwnership(data.systemId, req.user);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({ status: 'error', message: authCheck.message });
    }

    const [result] = await pool.query(
      `INSERT INTO appliances (
        system_id, name, category, rated_watts, estimated_daily_hours,
        priority, schedule_type, duration_hours, preferred_window
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.systemId,
        data.name,
        data.category,
        data.ratedWatts,
        data.estimatedDailyHours,
        data.priority,
        data.scheduleType,
        data.durationHours,
        data.preferredWindow,
      ]
    );

    return res.status(201).json({
      status: 'ok',
      message: 'Appliance added successfully.',
      appliance: {
        id: result.insertId,
        system_id: data.systemId,
        name: data.name,
        category: data.category,
        rated_watts: data.ratedWatts,
        estimated_daily_hours: data.estimatedDailyHours,
        priority: data.priority,
        schedule_type: data.scheduleType,
        duration_hours: data.durationHours,
        preferred_window: data.preferredWindow,
        daily_kwh: Number(((data.ratedWatts * data.estimatedDailyHours) / 1000).toFixed(3)),
      },
    });
  } catch (error) {
    return next(error);
  }
}

// --- DELETE /api/appliances/:id ---
async function deleteAppliance(req, res, next) {
  try {
    const applianceId = Number(req.params.id);
    const [rows] = await pool.query(
      `SELECT a.id, p.user_id
       FROM appliances a
       INNER JOIN solar_systems s ON s.id = a.system_id
       INNER JOIN properties p ON p.id = s.property_id
       WHERE a.id = ?
       LIMIT 1`,
      [applianceId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Appliance not found.' });
    }
    if (req.user.role !== 'admin' && rows[0].user_id !== req.user.id) {
      return res.status(403).json({ status: 'error', message: 'Access denied.' });
    }

    await pool.query('DELETE FROM appliances WHERE id = ?', [applianceId]);

    return res.status(200).json({
      status: 'ok',
      message: 'Appliance removed.',
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listAppliances,
  createAppliance,
  deleteAppliance,
};