// ============================================================================
// SOLARIS AI - Telemetry & Simulation Controller
// Provides realistic simulation seeding and dashboard metrics from MySQL.
// ============================================================================

const { pool } = require('../config/db');
const {
  generate24HourSimulation,
  estimateBackupDurationHours,
} = require('../services/energyCalculationService');

// --- Helper: Ensure caller owns the solar system (or is admin) ---
async function getAuthorizedSystem(systemId, user) {
  const [rows] = await pool.query(
    `SELECT s.id, s.name, s.installed_capacity_kw, s.data_source_mode,
            p.user_id,
            b.capacity_kwh AS battery_capacity_kwh,
            b.min_soc_pct AS battery_min_soc_pct,
            b.current_soc_pct AS battery_soc_pct,
            b.charge_efficiency_pct,
            b.discharge_efficiency_pct,
            i.rated_power_kw AS inverter_power_kw
     FROM solar_systems s
     INNER JOIN properties p ON p.id = s.property_id
     LEFT JOIN batteries b ON b.system_id = s.id
     LEFT JOIN inverters i ON i.system_id = s.id
     WHERE s.id = ?
     LIMIT 1`,
    [systemId]
  );

  if (rows.length === 0) return { error: 'Solar system not found.', status: 404 };
  if (user.role !== 'admin' && rows[0].user_id !== user.id) {
    return { error: 'Access denied for this solar system.', status: 403 };
  }
  return { system: rows[0] };
}

// --- POST /api/telemetry/:systemId/simulate ---
async function runSimulation(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const systemId = Number(req.params.systemId);
    const { system, error, status } = await getAuthorizedSystem(systemId, req.user);
    if (error) return res.status(status).json({ status: 'error', message: error });

    const logs = generate24HourSimulation({
      installedCapacityKw: Number(system.installed_capacity_kw) || 5,
      batteryCapacityKwh: Number(system.battery_capacity_kwh) || 10,
      minSocPct: Number(system.battery_min_soc_pct) || 20,
      initialSocPct: 65,
      inverterPowerKw: Number(system.inverter_power_kw) || 5,
      chargeEfficiencyPct: Number(system.charge_efficiency_pct) || 94,
      dischargeEfficiencyPct: Number(system.discharge_efficiency_pct) || 94,
    });

    await connection.beginTransaction();

    // Remove previous simulated logs for this system so charts stay clean
    await connection.query(
      "DELETE FROM energy_logs WHERE system_id = ? AND data_source = 'simulation'",
      [systemId]
    );

    const values = logs.map((l) => [
      systemId,
      l.recordedAt,
      l.dataSource,
      l.dataQuality,
      l.solarKw,
      l.loadKw,
      l.batteryChargeKw,
      l.batteryDischargeKw,
      l.batterySocPct,
      l.gridImportKw,
      l.generatorKw,
      l.inverterStatus,
    ]);

    await connection.query(
      `INSERT INTO energy_logs (
        system_id, recorded_at, data_source, data_quality,
        solar_kw, load_kw, battery_charge_kw, battery_discharge_kw,
        battery_soc_pct, grid_import_kw, generator_kw, inverter_status
      ) VALUES ?`,
      [values]
    );

    const latest = logs[logs.length - 1];
    await connection.query(
      'UPDATE batteries SET current_soc_pct = ? WHERE system_id = ?',
      [latest.batterySocPct, systemId]
    );

    await connection.commit();

    return res.status(201).json({
      status: 'ok',
      message: '24-hour realistic simulation generated and stored.',
      pointsInserted: logs.length,
    });
  } catch (err) {
    await connection.rollback();
    return next(err);
  } finally {
    connection.release();
  }
}

// --- GET /api/telemetry/:systemId/dashboard ---
async function getDashboardData(req, res, next) {
  try {
    const systemId = Number(req.params.systemId);
    const { system, error, status } = await getAuthorizedSystem(systemId, req.user);
    if (error) return res.status(status).json({ status: 'error', message: error });

    const [logs] = await pool.query(
      `SELECT id, recorded_at, data_source, data_quality,
              solar_kw, load_kw, battery_charge_kw, battery_discharge_kw,
              battery_soc_pct, grid_import_kw, generator_kw, inverter_status
       FROM energy_logs
       WHERE system_id = ?
       ORDER BY recorded_at ASC
       LIMIT 48`,
      [systemId]
    );

    const latest = logs.length > 0 ? logs[logs.length - 1] : null;
    const totalSolarKwh = logs.reduce((sum, r) => sum + Number(r.solar_kw || 0), 0);
    const totalLoadKwh = logs.reduce((sum, r) => sum + Number(r.load_kw || 0), 0);
    const totalGridKwh = logs.reduce((sum, r) => sum + Number(r.grid_import_kw || 0), 0);

    const backupHours = latest
      ? estimateBackupDurationHours({
          capacityKwh: Number(system.battery_capacity_kwh) || 10,
          currentSocPct: Number(latest.battery_soc_pct ?? system.battery_soc_pct ?? 0),
          minSocPct: Number(system.battery_min_soc_pct) || 20,
          effectiveLoadKw: Number(latest.load_kw) || 0,
          dischargeEfficiency: (Number(system.discharge_efficiency_pct) || 94) / 100,
        })
      : null;

    return res.status(200).json({
      status: 'ok',
      system: {
        id: system.id,
        name: system.name,
        dataSourceMode: system.data_source_mode,
        installedCapacityKw: Number(system.installed_capacity_kw),
        batteryCapacityKwh: Number(system.battery_capacity_kwh || 0),
        minSocPct: Number(system.battery_min_soc_pct || 20),
      },
      summary: {
        latestTimestamp: latest ? latest.recorded_at : null,
        dataSource: latest ? latest.data_source : system.data_source_mode,
        currentSolarKw: latest ? Number(latest.solar_kw) : 0,
        currentLoadKw: latest ? Number(latest.load_kw) : 0,
        currentSocPct: latest ? Number(latest.battery_soc_pct) : Number(system.battery_soc_pct || 0),
        batteryChargeKw: latest ? Number(latest.battery_charge_kw) : 0,
        batteryDischargeKw: latest ? Number(latest.battery_discharge_kw) : 0,
        estimatedBackupHours: backupHours,
        todaySolarKwh: Number(totalSolarKwh.toFixed(2)),
        todayLoadKwh: Number(totalLoadKwh.toFixed(2)),
        todayGridImportKwh: Number(totalGridKwh.toFixed(2)),
      },
      logs,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  runSimulation,
  getDashboardData,
};