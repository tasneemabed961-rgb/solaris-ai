// ============================================================================
// SOLARIS AI - Telemetry, Safe Load, Depletion Time & Can-I-Run Controller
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

    const batteryCapacity = Number(system.battery_capacity_kwh) || 10;
    const minSoc = Number(system.battery_min_soc_pct) || 20;
    const dischargeEff = (Number(system.discharge_efficiency_pct) || 94) / 100;
    const inverterPowerKw = Number(system.inverter_power_kw) || 5;
    const currentSoc = latest
      ? Number(latest.battery_soc_pct ?? system.battery_soc_pct ?? 0)
      : Number(system.battery_soc_pct || 0);
    const currentLoadKw = latest ? Number(latest.load_kw) : 0;
    const currentSolarKw = latest ? Number(latest.solar_kw) : 0;

    // Estimated backup hours & exact estimated cutoff clock time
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

    // Hourly Safe Load Budget: spread usable energy over 8 backup hours + live solar
    const usableEnergyKwh = calculateUsableEnergyKwh({
      capacityKwh: batteryCapacity,
      currentSocPct: currentSoc,
      minSocPct: minSoc,
    });
    const safeLoadKw = Number(
      Math.min(inverterPowerKw, currentSolarKw + (usableEnergyKwh * dischargeEff) / 8).toFixed(2)
    );

    // Overload Alert Check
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
  getDashboardData,
  checkCanRunAppliance,
};