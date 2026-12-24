// ============================================================================
// SOLARIS AI - Centralized Energy Calculation & Simulation Engine
// Enforces consistent units: kW (power), kWh (energy), % (SOC), hours (time).
// ============================================================================

/**
 * Computes usable battery energy above minimum allowed SOC.
 * Formula: E_usable = C * (SOC - SOC_min) / 100
 */
function calculateUsableEnergyKwh({ capacityKwh, currentSocPct, minSocPct }) {
  const usablePct = Math.max(0, Number(currentSocPct) - Number(minSocPct));
  return Number(((Number(capacityKwh) * usablePct) / 100).toFixed(3));
}

/**
 * Advances battery energy by one time step (deltaHours) with efficiency losses.
 * Formula: E_next = E_current + (chargeKw * etaCharge - dischargeKw / etaDischarge) * dt
 */
function stepBatteryEnergy({
  currentEnergyKwh,
  capacityKwh,
  minSocPct,
  chargeKw,
  dischargeKw,
  chargeEfficiency = 0.94,
  dischargeEfficiency = 0.94,
  deltaHours = 1,
}) {
  const minEnergyKwh = (capacityKwh * minSocPct) / 100;
  const deltaEnergy =
    chargeKw * chargeEfficiency * deltaHours -
    (dischargeKw / dischargeEfficiency) * deltaHours;

  const nextEnergyKwh = Math.min(
    capacityKwh,
    Math.max(minEnergyKwh, currentEnergyKwh + deltaEnergy)
  );
  const nextSocPct = capacityKwh > 0 ? (nextEnergyKwh / capacityKwh) * 100 : 0;

  return {
    nextEnergyKwh: Number(nextEnergyKwh.toFixed(4)),
    nextSocPct: Number(nextSocPct.toFixed(2)),
  };
}

/**
 * Estimates backup duration (hours) until battery hits minSocPct under constant load.
 */
function estimateBackupDurationHours({
  capacityKwh,
  currentSocPct,
  minSocPct,
  effectiveLoadKw,
  dischargeEfficiency = 0.94,
}) {
  const load = Number(effectiveLoadKw);
  if (load <= 0) return null;

  const usableEnergy = calculateUsableEnergyKwh({
    capacityKwh,
    currentSocPct,
    minSocPct,
  });

  const hours = (usableEnergy * dischargeEfficiency) / load;
  return Number(hours.toFixed(2));
}

/**
 * Generates 24 coherent hourly telemetry points respecting system constraints.
 */
function generate24HourSimulation({
  installedCapacityKw = 5,
  batteryCapacityKwh = 10,
  minSocPct = 20,
  initialSocPct = 65,
  inverterPowerKw = 5,
  chargeEfficiencyPct = 94,
  dischargeEfficiencyPct = 94,
}) {
  const etaCharge = Number(chargeEfficiencyPct) / 100;
  const etaDischarge = Number(dischargeEfficiencyPct) / 100;
  let currentEnergyKwh = (Number(batteryCapacityKwh) * Number(initialSocPct)) / 100;
  const minEnergyKwh = (Number(batteryCapacityKwh) * Number(minSocPct)) / 100;

  const now = new Date();
  now.setMinutes(0, 0, 0);

  const logs = [];

  for (let i = 23; i >= 0; i -= 1) {
    const timestamp = new Date(now.getTime() - i * 60 * 60 * 1000);
    const hour = timestamp.getHours();

    // Bell-curve solar irradiance between 06:00 and 18:00
    let solarFactor = 0;
    if (hour >= 6 && hour <= 18) {
      solarFactor = Math.sin(((hour - 6) / 12) * Math.PI);
    }
    const weatherNoise = 0.9 + (hour % 3) * 0.04;
    const rawSolarKw = installedCapacityKw * solarFactor * weatherNoise;
    const solarKw = Number(Math.min(inverterPowerKw, Math.max(0, rawSolarKw)).toFixed(4));

    // Typical residential household load profile (morning & evening peaks)
    let loadKw = 0.85;
    if (hour >= 7 && hour <= 9) loadKw = 1.65;
    else if (hour >= 10 && hour <= 16) loadKw = 1.35;
    else if (hour >= 18 && hour <= 22) loadKw = 2.15;
    else if (hour >= 23 || hour <= 5) loadKw = 0.65;
    loadKw = Number((loadKw + ((hour % 2) * 0.12)).toFixed(4));

    // Energy balance decision
    const netPowerKw = solarKw - loadKw;
    let batteryChargeKw = 0;
    let batteryDischargeKw = 0;
    let gridImportKw = 0;

    if (netPowerKw > 0) {
      const roomKwh = Math.max(0, batteryCapacityKwh - currentEnergyKwh);
      const maxChargeKw = roomKwh / etaCharge;
      batteryChargeKw = Number(Math.min(netPowerKw, maxChargeKw, inverterPowerKw).toFixed(4));
    } else if (netPowerKw < 0) {
      const deficitKw = Math.abs(netPowerKw);
      const availableKwh = Math.max(0, currentEnergyKwh - minEnergyKwh);
      const maxDischargeKw = availableKwh * etaDischarge;
      batteryDischargeKw = Number(
        Math.min(deficitKw, maxDischargeKw, inverterPowerKw).toFixed(4)
      );
      const remainingDeficit = deficitKw - batteryDischargeKw;
      if (remainingDeficit > 0) {
        gridImportKw = Number(remainingDeficit.toFixed(4));
      }
    }

    const stepResult = stepBatteryEnergy({
      currentEnergyKwh,
      capacityKwh: batteryCapacityKwh,
      minSocPct,
      chargeKw: batteryChargeKw,
      dischargeKw: batteryDischargeKw,
      chargeEfficiency: etaCharge,
      dischargeEfficiency: etaDischarge,
      deltaHours: 1,
    });

    currentEnergyKwh = stepResult.nextEnergyKwh;

    logs.push({
      recordedAt: timestamp,
      solarKw,
      loadKw,
      batteryChargeKw,
      batteryDischargeKw,
      batterySocPct: stepResult.nextSocPct,
      gridImportKw,
      generatorKw: 0,
      inverterStatus: 'online',
      dataSource: 'simulation',
      dataQuality: 'valid',
    });
  }

  return logs;
}

module.exports = {
  calculateUsableEnergyKwh,
  stepBatteryEnergy,
  estimateBackupDurationHours,
  generate24HourSimulation,
};