// ============================================================================
// SOLARIS AI - Technician Controller
// Resilient queries that adapt to actual columns in maintenance_records.
// ============================================================================

const { z } = require('zod');
const { pool } = require('../config/db');

const createTicketSchema = z.object({
  systemId: z.coerce.number().int().positive(),
  title: z.string().trim().min(3).max(160),
  category: z
    .enum(['inspection', 'cleaning', 'battery', 'inverter', 'wiring'])
    .default('inspection'),
  severity: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  notes: z.string().trim().max(1000).optional().default(''),
  systemStatus: z.enum(['active', 'maintenance', 'offline']).optional(),
});

const updateTicketSchema = z.object({
  status: z.enum(['open', 'in_progress', 'resolved']),
  resolutionNotes: z.string().trim().max(1000).optional().default(''),
});

// --- Helper: Inspect existing columns of maintenance_records ---
async function getMaintenanceColumns() {
  const [rows] = await pool.query('SHOW COLUMNS FROM maintenance_records');
  return new Set(rows.map((r) => r.Field));
}

// --- GET /api/technician/systems ---
async function listSystemsForTechnician(_req, res, next) {
  try {
    const [systems] = await pool.query(
      `SELECT s.id, s.name, s.installed_capacity_kw, s.status, s.data_source_mode,
              p.name AS property_name, p.city,
              b.current_soc_pct, b.min_soc_pct, b.capacity_kwh,
              i.rated_power_kw AS inverter_power_kw,
              (SELECT load_kw FROM energy_logs el WHERE el.system_id = s.id ORDER BY el.recorded_at DESC LIMIT 1) AS latest_load_kw,
              (SELECT solar_kw FROM energy_logs el WHERE el.system_id = s.id ORDER BY el.recorded_at DESC LIMIT 1) AS latest_solar_kw,
              (SELECT recorded_at FROM energy_logs el WHERE el.system_id = s.id ORDER BY el.recorded_at DESC LIMIT 1) AS latest_recorded_at
       FROM solar_systems s
       INNER JOIN properties p ON p.id = s.property_id
       LEFT JOIN batteries b ON b.system_id = s.id
       LEFT JOIN inverters i ON i.system_id = s.id
       ORDER BY FIELD(s.status, 'offline', 'maintenance', 'active'), s.id DESC`
    );

    return res.status(200).json({ status: 'ok', systems });
  } catch (error) {
    return next(error);
  }
}

// --- GET /api/technician/maintenance ---
async function listMaintenanceTickets(_req, res, next) {
  try {
    const cols = await getMaintenanceColumns();

    const selectFields = [
      'm.id',
      'm.system_id',
      cols.has('title') ? 'm.title' : "'Maintenance Task' AS title",
      cols.has('severity') ? 'm.severity' : "'medium' AS severity",
      cols.has('status') ? 'm.status' : "'open' AS status",
      cols.has('notes') ? 'm.notes' : "'' AS notes",
      cols.has('resolution_notes') ? 'm.resolution_notes' : "'' AS resolution_notes",
      cols.has('created_at') ? 'm.created_at' : 'NOW() AS created_at',
      cols.has('updated_at') ? 'm.updated_at' : 'NOW() AS updated_at',
      's.name AS system_name',
      'p.name AS property_name',
      cols.has('technician_id') ? 'u.full_name AS technician_name' : 'NULL AS technician_name',
    ];

    const joinTech = cols.has('technician_id')
      ? 'LEFT JOIN users u ON u.id = m.technician_id'
      : '';

    const orderBy = cols.has('status')
      ? `ORDER BY FIELD(m.status, 'open', 'in_progress', 'resolved'), m.id DESC`
      : 'ORDER BY m.id DESC';

    const [tickets] = await pool.query(
      `SELECT ${selectFields.join(', ')}
       FROM maintenance_records m
       INNER JOIN solar_systems s ON s.id = m.system_id
       INNER JOIN properties p ON p.id = s.property_id
       ${joinTech}
       ${orderBy}`
    );

    const normalized = tickets.map((t) => ({
      ...t,
      category: cols.has('category') ? t.category : 'inspection',
    }));

    return res.status(200).json({ status: 'ok', tickets: normalized });
  } catch (error) {
    return next(error);
  }
}

// --- POST /api/technician/maintenance ---
async function createMaintenanceTicket(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const parsed = createTicketSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid maintenance ticket details.',
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const d = parsed.data;
    const [sysRows] = await connection.query(
      'SELECT id FROM solar_systems WHERE id = ? LIMIT 1',
      [d.systemId]
    );
    if (sysRows.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Solar system not found.' });
    }

    const cols = await getMaintenanceColumns();
    const mergedNotes = d.notes ? `[${d.category}] ${d.notes}` : `[${d.category}]`;

    const insertCols = ['system_id'];
    const insertVals = [d.systemId];

    if (cols.has('technician_id')) {
      insertCols.push('technician_id');
      insertVals.push(req.user.id);
    }
    if (cols.has('title')) {
      insertCols.push('title');
      insertVals.push(d.title);
    }
    if (cols.has('category')) {
      insertCols.push('category');
      insertVals.push(d.category);
    }
    if (cols.has('severity')) {
      insertCols.push('severity');
      insertVals.push(d.severity);
    }
    if (cols.has('status')) {
      insertCols.push('status');
      insertVals.push('open');
    }
    if (cols.has('notes')) {
      insertCols.push('notes');
      insertVals.push(mergedNotes);
    }

    const placeholders = insertCols.map(() => '?').join(', ');

    await connection.beginTransaction();

    const [result] = await connection.query(
      `INSERT INTO maintenance_records (${insertCols.join(', ')}) VALUES (${placeholders})`,
      insertVals
    );

    if (d.systemStatus) {
      await connection.query('UPDATE solar_systems SET status = ? WHERE id = ?', [
        d.systemStatus,
        d.systemId,
      ]);
    }

    await connection.commit();

    return res.status(201).json({
      status: 'ok',
      message: 'Maintenance ticket created.',
      ticketId: result.insertId,
    });
  } catch (error) {
    await connection.rollback();
    return next(error);
  } finally {
    connection.release();
  }
}

// --- PATCH /api/technician/maintenance/:id ---
async function updateMaintenanceTicket(req, res, next) {
  try {
    const ticketId = Number(req.params.id);
    const parsed = updateTicketSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ status: 'error', message: 'Invalid status update.' });
    }

    const [rows] = await pool.query(
      'SELECT id, system_id FROM maintenance_records WHERE id = ? LIMIT 1',
      [ticketId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Ticket not found.' });
    }

    const cols = await getMaintenanceColumns();
    const sets = [];
    const params = [];

    if (cols.has('status')) {
      sets.push('status = ?');
      params.push(parsed.data.status);
    }
    if (cols.has('resolution_notes')) {
      sets.push('resolution_notes = ?');
      params.push(parsed.data.resolutionNotes);
    }
    if (cols.has('technician_id')) {
      sets.push('technician_id = ?');
      params.push(req.user.id);
    }

    if (sets.length > 0) {
      params.push(ticketId);
      await pool.query(
        `UPDATE maintenance_records SET ${sets.join(', ')} WHERE id = ?`,
        params
      );
    }

    if (parsed.data.status === 'resolved') {
      await pool.query("UPDATE solar_systems SET status = 'active' WHERE id = ?", [
        rows[0].system_id,
      ]);
    }

    return res.status(200).json({ status: 'ok', message: 'Maintenance ticket updated.' });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listSystemsForTechnician,
  listMaintenanceTickets,
  createMaintenanceTicket,
  updateMaintenanceTicket,
};