// ============================================================================
// SOLARIS AI - Telemetry, Safe Load, Manual/CSV Import & Can-I-Run Controller
// Preserves simulation engine, adds real manual & CSV ingestion, and normalizes
// the dashboard chart to a clean 24-hour chronological window.
// ============================================================================

const { pool } = require('../config/db');
const {
  generate24HourSimulation,
  estimateBackupDurationHours,
  calculateUsableEnergyKwh,
} = require('../services/energyCalculationService');

// --- Helper: Ensure caller owns the solar system (or is admin/technician) ---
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
  if (
    user.role !== 'admin' &&
    user.role !== 'technician' &&
    rows[0].user_id !== user.id
  ) {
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

// --- POST /api/telemetry/:systemId/manual ---
async function addManualReading(req, res, next) {
  try {
    const systemId = Number(req.params.systemId);
    const { system, error, status } = await getAuthorizedSystem(systemId, req.user);
    if (error) return res.status(status).json({ status: 'error', message: error });

    const solarKw = Number(req.body?.solarKw ?? 0);
    const loadKw = Number(req.body?.loadKw ?? 0);
    const batterySocPct = Number(req.body?.batterySocPct ?? system.battery_soc_pct ?? 50);
    const gridImportKw = Number(req.body?.gridImportKw ?? 0);
    const generatorKw = Number(req.body?.generatorKw ?? 0);
    const recordedAt = req.body?.recordedAt ? new Date(req.body.recordedAt) : new Date();

    if (
      Number.isNaN(solarKw) ||
      Number.isNaN(loadKw) ||
      Number.isNaN(batterySocPct) ||
      batterySocPct < 0 ||
      batterySocPct > 100
    ) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid reading values. Battery SOC must be between 0 and 100.',
      });
    }

    const netKw = solarKw - loadKw;
    const batteryChargeKw = netKw > 0 ? Number(netKw.toFixed(4)) : 0;
    const batteryDischargeKw = netKw < 0 ? Number(Math.abs(netKw).toFixed(4)) : 0;

    await pool.query(
      `INSERT INTO energy_logs (
        system_id, recorded_at, data_source, data_quality,
        solar_kw, load_kw, battery_charge_kw, battery_discharge_kw,
        battery_soc_pct, grid_import_kw, generator_kw, inverter_status
      ) VALUES (?, ?, 'manual', 'valid', ?, ?, ?, ?, ?, ?, ?, 'online')`,
      [
        systemId,
        recordedAt,
        solarKw,
        loadKw,
        batteryChargeKw,
        batteryDischargeKw,
        batterySocPct,
        gridImportKw,
        generatorKw,
      ]
    );

    await pool.query(
      'UPDATE batteries SET current_soc_pct = ? WHERE system_id = ?',
      [batterySocPct, systemId]
    );

    return res.status(201).json({
      status: 'ok',
      message: 'Real manual reading saved to database.',
    });
  } catch (err) {
    return next(err);
  }
}

// --- POST /api/telemetry/:systemId/import-csv ---
async function importCsvReadings(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const systemId = Number(req.params.systemId);
    const { error, status } = await getAuthorizedSystem(systemId, req.user);
    if (error) return res.status(status).json({ status: 'error', message: error });

    const csvText = String(req.body?.csvText || '').trim();
    if (!csvText) {
      return res.status(400).json({
        status: 'error',
        message: 'CSV content is empty.',
      });
    }

    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length < 2) {
      return res.status(400).json({
        status: 'error',
        message: 'CSV must include a header row and at least one data row.',
      });
    }

    const dataRows = lines.slice(1);
    const values = [];

    for (const line of dataRows) {
      const cols = line.split(',').map((c) => c.trim());
      if (cols.length < 4) continue;

      const recordedAt = new Date(cols[0]);
      if (Number.isNaN(recordedAt.getTime())) continue;

      const solarKw = Number(cols[1]) || 0;
      const loadKw = Number(cols[2]) || 0;
      const batterySocPct = Math.min(100, Math.max(0, Number(cols[3]) || 0));
      const gridImportKw = Number(cols[4] || 0) || 0;
      const netKw = solarKw - loadKw;

      values.push([
        systemId,
        recordedAt,
        'csv',
        'valid',
        solarKw,
        loadKw,
        netKw > 0 ? Number(netKw.toFixed(4)) : 0,
        netKw < 0 ? Number(Math.abs(netKw).toFixed(4)) : 0,
        batterySocPct,
        gridImportKw,
        0,
        'online',
      ]);
    }

    if (values.length === 0) {
      return res.status(400).json({
        status: 'error',
        message:
          'No valid rows found. Format: recorded_at,solar_kw,load_kw,battery_soc_pct,grid_import_kw',
      });
    }

    await connection.beginTransaction();
    await connection.query(
      `INSERT INTO energy_logs (
        system_id, recorded_at, data_source, data_quality,
        solar_kw, load_kw, battery_charge_kw, battery_discharge_kw,
        battery_soc_pct, grid_import_kw, generator_kw, inverter_status
      ) VALUES ?`,
      [values]
    );

    const lastSoc = values[values.length - 1][8];
    await connection.query(
      'UPDATE batteries SET current_soc_pct = ? WHERE system_id = ?',
      [lastSoc, systemId]
    );
    await connection.commit();

    return res.status(201).json({
      status: 'ok',
      message: `Imported ${values.length} real readings from CSV.`,
      rowsImported: values.length,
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

    let [logs] = await pool.query(
      `SELECT id, recorded_at, data_source, data_quality,
              solar_kw, load_kw, battery_charge_kw, battery_discharge_kw,
              battery_soc_pct, grid_import_kw, generator_kw, inverter_status
       FROM (
         SELECT *
         FROM energy_logs
         WHERE system_id = ?
           AND recorded_at >= NOW() - INTERVAL 24 HOUR
         ORDER BY recorded_at DESC
         LIMIT 24
       ) recent_24h
       ORDER BY recorded_at ASC`,
      [systemId]
    );

    if (logs.length === 0) {
      const [fallbackLogs] = await pool.query(
        `SELECT id, recorded_at, data_source, data_quality,
                solar_kw, load_kw, battery_charge_kw, battery_discharge_kw,
                battery_soc_pct, grid_import_kw, generator_kw, inverter_status
         FROM (
           SELECT *
           FROM energy_logs
           WHERE system_id = ?
           ORDER BY recorded_at DESC
           LIMIT 24
         ) latest_24
         ORDER BY recorded_at ASC`,
        [systemId]
      );
      logs = fallbackLogs;
    }

    const latest = logs.length > 0 ? logs[logs.length - 1] : null;
    const totalSolarKwh = logs.reduce((sum, r) => sum + Number(r.solar_kw || 0), 0);
    const totalLoadKwh = logs.reduce((sum, r) => sum + Number(r.load_kw || 0), 0);
    const totalGridKwh = logs.reduce((sum, r) => sum + Number(r.grid_import_kw || 0), 0);

    const batteryCapacity = Number(system.battery_capacity_kwh) || 10;
    const minSoc = Number(system.battery_min_soc_pct) || 20;
    const dischargeEff = (Number(system.discharge_efficiency_pct) || 94) / 100;
    const inverterPowerKw = Number(system.inverter_power_kw) || 5;
    const currentSoc = latest
      ? Number(latest.battery_soc_pct ?? system.battery_soc_pct ?? 0)
      : Number(system.battery_soc_pct || 0);
    const currentLoadKw = latest ? Number(latest.load_kw) : 0;
    const currentSolarKw = latest ? Number(latest.solar_kw) : 0;

    const backupHours = latest
      ? estimateBackupDurationHours({
          capacityKwh: batteryCapacity,
          currentSocPct: currentSoc,
          minSocPct: minSoc,
          effectiveLoadKw: currentLoadKw,
          dischargeEfficiency: dischargeEff,
        })
      : null;

    const estimatedDepletionTime =
      backupHours !== null && backupHours < 72
        ? new Date(Date.now() + backupHours * 60 * 60 * 1000).toISOString()
        : null;

    const usableEnergyKwh = calculateUsableEnergyKwh({
      capacityKwh: batteryCapacity,
      currentSocPct: currentSoc,
      minSocPct: minSoc,
    });
    const safeLoadKw = Number(
      Math.min(inverterPowerKw, currentSolarKw + (usableEnergyKwh * dischargeEff) / 8).toFixed(2)
    );

    const overloadAlert =
      currentLoadKw > inverterPowerKw
        ? {
            severity: 'critical',
            message: `Overload warning: current load (${currentLoadKw} kW) exceeds inverter capacity (${inverterPowerKw} kW). Turn off heavy appliances now.`,
          }
        : currentLoadKw > safeLoadKw && currentLoadKw > 0
          ? {
              severity: 'warning',
              message: `High load alert: current load (${currentLoadKw} kW) exceeds the recommended safe hourly load (${safeLoadKw} kW). Battery will deplete faster than planned.`,
            }
          : null;

    return res.status(200).json({
      status: 'ok',
      system: {
        id: system.id,
        name: system.name,
        dataSourceMode: system.data_source_mode,
        installedCapacityKw: Number(system.installed_capacity_kw),
        batteryCapacityKwh: batteryCapacity,
        minSocPct: minSoc,
        inverterPowerKw,
      },
      summary: {
        latestTimestamp: latest ? latest.recorded_at : null,
        dataSource: latest ? latest.data_source : system.data_source_mode,
        currentSolarKw,
        currentLoadKw,
        currentSocPct: currentSoc,
        batteryChargeKw: latest ? Number(latest.battery_charge_kw) : 0,
        batteryDischargeKw: latest ? Number(latest.battery_discharge_kw) : 0,
        estimatedBackupHours: backupHours,
        estimatedDepletionTime,
        safeLoadKw,
        overloadAlert,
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

// --- POST /api/telemetry/:systemId/can-run ---
async function checkCanRunAppliance(req, res, next) {
  try {
    const systemId = Number(req.params.systemId);
    const { system, error, status } = await getAuthorizedSystem(systemId, req.user);
    if (error) return res.status(status).json({ status: 'error', message: error });

    const applianceName = String(req.body?.applianceName || 'Appliance').trim();
    const watts = Number(req.body?.watts || 0);
    const durationHours = Number(req.body?.durationHours || 1);

    if (watts <= 0 || durationHours <= 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Please provide positive watts and duration hours.',
      });
    }

    const [latestRows] = await pool.query(
      `SELECT solar_kw, load_kw, battery_soc_pct
       FROM energy_logs
       WHERE system_id = ?
       ORDER BY recorded_at DESC
       LIMIT 1`,
      [systemId]
    );

    const latest = latestRows[0] || {
      solar_kw: 0,
      load_kw: 1,
      battery_soc_pct: system.battery_soc_pct || 80,
    };

    const inverterKw = Number(system.inverter_power_kw) || 5;
    const batteryCapacity = Number(system.battery_capacity_kwh) || 10;
    const minSoc = Number(system.battery_min_soc_pct) || 20;
    const dischargeEff = (Number(system.discharge_efficiency_pct) || 94) / 100;

    const addedKw = watts / 1000;
    const projectedLoadKw = Number((Number(latest.load_kw) + addedKw).toFixed(2));
    const usableEnergyKwh = calculateUsableEnergyKwh({
      capacityKwh: batteryCapacity,
      currentSocPct: Number(latest.battery_soc_pct ?? 80),
      minSocPct: minSoc,
    });

    const netDrawKw = Math.max(0, projectedLoadKw - Number(latest.solar_kw));
    const requiredBatteryKwh = (netDrawKw * durationHours) / dischargeEff;

    const exceedsInverter = projectedLoadKw > inverterKw;
    const drainsBattery = requiredBatteryKwh > usableEnergyKwh;

    let canRun = true;
    let reason = `Yes, you can run ${applianceName} (${watts} W for ${durationHours} h). Projected total load is ${projectedLoadKw} kW, safely within your ${inverterKw} kW inverter and available battery reserve.`;

    if (exceedsInverter) {
      canRun = false;
      reason = `No — running ${applianceName} would raise total load to ${projectedLoadKw} kW, exceeding your inverter limit (${inverterKw} kW). Turn off another heavy load first.`;
    } else if (drainsBattery) {
      canRun = false;
      reason = `Not recommended now — running ${applianceName} for ${durationHours} h needs ~${requiredBatteryKwh.toFixed(2)} kWh from the battery, but only ${usableEnergyKwh.toFixed(2)} kWh is usable above ${minSoc}% SOC. Best window: 10:30 AM – 2:30 PM during peak solar.`;
    }

    return res.status(200).json({
      status: 'ok',
      canRun,
      applianceName,
      projectedLoadKw,
      usableEnergyKwh,
      reason,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  runSimulation,
  addManualReading,
  importCsvReadings,
  getDashboardData,
  checkCanRunAppliance,
};