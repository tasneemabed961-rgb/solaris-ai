// ============================================================================
// SOLARIS AI - Intelligence, Scheduling & Advisor Controller
// ============================================================================

const { z } = require('zod');
const { pool } = require('../config/db');
const {
  detectAnomalies,
  buildSchedules,
  answerAdvisorQuestion,
} = require('../services/intelligenceService');
const { getSolarWeatherForecast } = require('../services/weatherService');

const advisorSchema = z.object({
  question: z.string().trim().min(2).max(600),
});

async function loadSystemContext(systemId, user) {
  const [sysRows] = await pool.query(
    `SELECT s.id, s.name, p.user_id, p.name AS property_name, p.city, b.min_soc_pct
     FROM solar_systems s
     INNER JOIN properties p ON p.id = s.property_id
     LEFT JOIN batteries b ON b.system_id = s.id
     WHERE s.id = ?
     LIMIT 1`,
    [systemId]
  );

  if (sysRows.length === 0) return { error: 'Solar system not found.', status: 404 };

  const isPrivileged = ['admin', 'technician'].includes(user.role);
  if (!isPrivileged && sysRows[0].user_id !== user.id) {
    return { error: 'Access denied.', status: 403 };
  }

  const [logs] = await pool.query(
    `SELECT recorded_at, data_source, solar_kw, load_kw, battery_soc_pct, grid_import_kw
     FROM energy_logs
     WHERE system_id = ?
     ORDER BY recorded_at ASC
     LIMIT 48`,
    [systemId]
  );

  const [appliances] = await pool.query(
    `SELECT id, name, rated_watts, estimated_daily_hours, priority, schedule_type, duration_hours, preferred_window
     FROM appliances
     WHERE system_id = ?`,
    [systemId]
  );

  const latest = logs.length > 0 ? logs[logs.length - 1] : null;
  const totals = {
    solarKwh: Number(logs.reduce((s, r) => s + Number(r.solar_kw || 0), 0).toFixed(2)),
    loadKwh: Number(logs.reduce((s, r) => s + Number(r.load_kw || 0), 0).toFixed(2)),
    gridKwh: Number(logs.reduce((s, r) => s + Number(r.grid_import_kw || 0), 0).toFixed(2)),
  };

  const anomalies = detectAnomalies(logs, sysRows[0].min_soc_pct ?? 20);
  const schedules = buildSchedules(appliances);

  return {
    context: {
      systemId: sysRows[0].id,
      systemName: sysRows[0].name,
      propertyName: sysRows[0].property_name,
      location: sysRows[0].city || sysRows[0].property_name || sysRows[0].name,
      latest,
      totals,
      appliancesCount: appliances.length,
      schedulesCount: schedules.length,
      anomaliesCount: anomalies.length,
      schedules,
    },
    anomalies,
    schedules,
  };
}

// --- GET /api/intelligence/:systemId/insights ---
async function getInsights(req, res, next) {
  try {
    const systemId = Number(req.params.systemId);
    const result = await loadSystemContext(systemId, req.user);
    if (result.error) {
      return res.status(result.status).json({ status: 'error', message: result.error });
    }

    let weather = null;
    try {
      weather = await getSolarWeatherForecast(result.context.location || 'beirut');
    } catch (_err) {
      weather = null;
    }

    return res.status(200).json({
      status: 'ok',
      anomalies: result.anomalies,
      schedules: result.schedules,
      totals: result.context.totals,
      weather,
    });
  } catch (error) {
    return next(error);
  }
}

// --- POST /api/intelligence/:systemId/advisor ---
async function askAdvisor(req, res, next) {
  try {
    const parsed = advisorSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Please enter a valid question.',
      });
    }

    const systemId = Number(req.params.systemId);
    const result = await loadSystemContext(systemId, req.user);
    if (result.error) {
      return res.status(result.status).json({ status: 'error', message: result.error });
    }

    const reply = await answerAdvisorQuestion({
      question: parsed.data.question,
      context: result.context,
    });

    return res.status(200).json({
      status: 'ok',
      ...reply,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getInsights,
  askAdvisor,
};