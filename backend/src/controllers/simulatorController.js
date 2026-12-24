// ============================================================================
// SOLARIS AI - What-If Energy Simulator Controller
// Reuses the centralized EnergyCalculationService for consistent comparisons.
// ============================================================================

const { z } = require('zod');
const { pool } = require('../config/db');
const {
  estimateBackupDurationHours,
  calculateUsableEnergyKwh,
} = require('../services/energyCalculationService');

const simulateSchema = z.object({
  systemId: z.coerce.number().int().positive(),
  title: z.string().trim().min(2).max(160).optional().default('What-If Scenario'),
  addedLoadWatts: z.coerce.number().min(-10000).max(20000).optional().default(0),
  durationHours: z.coerce.number().positive().max(24).optional().default(2),
  overrideBatteryCapacityKwh: z.coerce.number().positive().max(500).optional(),
  overrideSocPct: z.coerce.number().min(0).max(100).optional(),
  tariffPerKwh: z.coerce.number().nonnegative().max(10).optional().default(0.35),
});

// --- POST /api/simulator/run ---
async function runWhatIfScenario(req, res, next) {
  try {
    const parsed = simulateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid simulation parameters.',
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const input = parsed.data;

    // Fetch system specs + latest logged load
    const [sysRows] = await pool.query(
      `SELECT s.id, s.name, p.user_id,
              b.capacity_kwh, b.min_soc_pct, b.current_soc_pct, b.discharge_efficiency_pct
       FROM solar_systems s
       INNER JOIN properties p ON p.id = s.property_id
       LEFT JOIN batteries b ON b.system_id = s.id
       WHERE s.id = ?
       LIMIT 1`,
      [input.systemId]
    );

    if (sysRows.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Solar system not found.' });
    }
    const sys = sysRows[0];
    if (req.user.role !== 'admin' && sys.user_id !== req.user.id) {
      return res.status(403).json({ status: 'error', message: 'Access denied.' });
    }

    const [latestLogs] = await pool.query(
      `SELECT load_kw, battery_soc_pct
       FROM energy_logs
       WHERE system_id = ?
       ORDER BY recorded_at DESC
       LIMIT 1`,
      [input.systemId]
    );

    const baseLoadKw = latestLogs.length > 0 ? Number(latestLogs[0].load_kw) : 1.2;
    const baseCapacityKwh = Number(sys.capacity_kwh || 10);
    const minSocPct = Number(sys.min_soc_pct || 20);
    const baseSocPct =
      latestLogs.length > 0 && latestLogs[0].battery_soc_pct !== null
        ? Number(latestLogs[0].battery_soc_pct)
        : Number(sys.current_soc_pct || 80);
    const dischargeEff = Number(sys.discharge_efficiency_pct || 94) / 100;

    // --- Baseline Calculation ---
    const baselineDurationHours = estimateBackupDurationHours({
      capacityKwh: baseCapacityKwh,
      currentSocPct: baseSocPct,
      minSocPct,
      effectiveLoadKw: baseLoadKw,
      dischargeEfficiency: dischargeEff,
    });

    // --- Simulated Scenario Calculation ---
    const simCapacityKwh = input.overrideBatteryCapacityKwh ?? baseCapacityKwh;
    const simSocPct = input.overrideSocPct ?? baseSocPct;
    const addedLoadKw = input.addedLoadWatts / 1000;
    const simLoadKw = Math.max(0.1, Number((baseLoadKw + addedLoadKw).toFixed(3)));

    const simulatedDurationHours = estimateBackupDurationHours({
      capacityKwh: simCapacityKwh,
      currentSocPct: simSocPct,
      minSocPct,
      effectiveLoadKw: simLoadKw,
      dischargeEfficiency: dischargeEff,
    });

    const usableAfterKwh = calculateUsableEnergyKwh({
      capacityKwh: simCapacityKwh,
      currentSocPct: simSocPct,
      minSocPct,
    });

    const energyDeltaKwh = Number((addedLoadKw * input.durationHours).toFixed(3));
    const financialDelta = Number((energyDeltaKwh * input.tariffPerKwh).toFixed(2));

    const summary = {
      baseline: {
        loadKw: baseLoadKw,
        batteryCapacityKwh: baseCapacityKwh,
        socPct: baseSocPct,
        backupHours: baselineDurationHours,
      },
      simulated: {
        loadKw: simLoadKw,
        batteryCapacityKwh: simCapacityKwh,
        socPct: simSocPct,
        usableEnergyKwh: usableAfterKwh,
        backupHours: simulatedDurationHours,
      },
      impact: {
        durationDeltaHours:
          baselineDurationHours !== null && simulatedDurationHours !== null
            ? Number((simulatedDurationHours - baselineDurationHours).toFixed(2))
            : null,
        energyDeltaKwh,
        financialDelta,
        tariffPerKwh: input.tariffPerKwh,
      },
    };

    // Persist simulation run
    const [simInsert] = await pool.query(
      `INSERT INTO simulations (system_id, user_id, title, parameters_json)
       VALUES (?, ?, ?, ?)`,
      [input.systemId, req.user.id, input.title, JSON.stringify(input)]
    );

    await pool.query(
      `INSERT INTO simulation_results (
        simulation_id, baseline_duration_hours, simulated_duration_hours,
        energy_delta_kwh, financial_delta, summary_json
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      [
        simInsert.insertId,
        baselineDurationHours,
        simulatedDurationHours,
        energyDeltaKwh,
        financialDelta,
        JSON.stringify(summary),
      ]
    );

    return res.status(200).json({
      status: 'ok',
      simulationId: simInsert.insertId,
      title: input.title,
      summary,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  runWhatIfScenario,
};