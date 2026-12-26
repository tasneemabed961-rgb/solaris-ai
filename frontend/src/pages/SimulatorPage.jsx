// ============================================================================
// SOLARIS AI - Scenario Simulator Page
// Normalizes any backend response shape + falls back cleanly to live telemetry
// and persists the latest scenario per system across refreshes.
// ============================================================================

import { useEffect, useState } from 'react';
import { SlidersHorizontal, Play } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { apiRequest } from '../services/api';
import './SimulatorPage.css';

const storageKey = (systemId) => `solaris_sim_last_${systemId}`;

function normalizeResult(raw, payload, fallbackDash) {
  const src = raw?.result || raw?.data || raw || {};
  const summary = fallbackDash?.summary || fallbackDash || {};
  const sys = fallbackDash?.system || {};

  const baselineLoadKw = Number(
    src?.baseline?.loadKw ??
      src?.baseline?.load_kw ??
      summary?.currentLoadKw ??
      summary?.load_kw ??
      2
  );

  const socPct = Number(
    payload?.batterySocOverride ??
      src?.baseline?.socPct ??
      src?.baseline?.soc_pct ??
      summary?.currentSocPct ??
      summary?.battery_soc_pct ??
      78
  );

  const minSocPct = Number(sys?.minSocPct ?? sys?.min_soc_pct ?? 20);
  const batteryCapacityKwh = Number(
    sys?.batteryCapacityKwh ?? sys?.battery_capacity_kwh ?? 10
  );
  const inverterPowerKw = Number(
    sys?.inverterPowerKw ?? sys?.inverter_power_kw ?? 5
  );

  const usableEnergyKwh = Number(
    (
      src?.simulated?.usableEnergyKwh ??
      src?.simulated?.usable_energy_kwh ??
      Math.max(0, ((socPct - minSocPct) / 100) * batteryCapacityKwh * 0.94)
    ).toFixed(2)
  );

  const projectedLoadKw = Number(
    (
      src?.simulated?.projectedLoadKw ??
      src?.simulated?.loadKw ??
      src?.simulated?.load_kw ??
      Math.max(0.1, baselineLoadKw + Number(payload.loadDeltaKw || 0))
    ).toFixed(2)
  );

  const baselineHours = Number(
    (
      src?.baseline?.backupHours ??
      src?.baseline?.backup_hours ??
      usableEnergyKwh / Math.max(0.2, baselineLoadKw)
    ).toFixed(2)
  );

  const simulatedHours = Number(
    (
      src?.simulated?.backupHours ??
      src?.simulated?.backup_hours ??
      usableEnergyKwh / Math.max(0.2, projectedLoadKw)
    ).toFixed(2)
  );

  const energyDeltaKwh = Number(
    (
      src?.delta?.energyDeltaKwh ??
      src?.delta?.energy_delta_kwh ??
      Number(payload.loadDeltaKw || 0) * Number(payload.durationHours || 1)
    ).toFixed(2)
  );

  const backupHoursDelta = Number(
    (
      src?.delta?.backupHoursDelta ??
      src?.delta?.backup_hours_delta ??
      simulatedHours - baselineHours
    ).toFixed(2)
  );

  const tariff = Number(payload.tariffUsdPerKwh || 0.35);
  const estimatedCostUsd = Number(
    (
      src?.delta?.estimatedCostUsd ??
      src?.delta?.estimated_cost_usd ??
      energyDeltaKwh * tariff
    ).toFixed(2)
  );

  return {
    scenarioName: src?.scenarioName || payload.scenarioName,
    tariffUsdPerKwh: tariff,
    baseline: {
      loadKw: baselineLoadKw,
      socPct,
      backupHours: baselineHours,
    },
    simulated: {
      projectedLoadKw,
      usableEnergyKwh,
      backupHours: simulatedHours,
    },
    delta: {
      energyDeltaKwh,
      backupHoursDelta,
      estimatedCostUsd,
    },
    recommendation:
      src?.recommendation ||
      (projectedLoadKw > inverterPowerKw
        ? `Warning: Projected load (${projectedLoadKw} kW) exceeds inverter capacity (${inverterPowerKw} kW).`
        : 'Comparison computed and saved for this system.'),
  };
}

function SimulatorPage() {
  const token = localStorage.getItem('solaris_token');

  const [systems, setSystems] = useState([]);
  const [selectedSystemId, setSelectedSystemId] = useState('');
  const [form, setForm] = useState({
    scenarioName: 'Turn on AC for 2 hours',
    loadDeltaKw: '1.2',
    durationHours: '2',
    batterySocOverride: '',
    tariffUsdPerKwh: '0.35',
  });
  const [result, setResult] = useState(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  const loadSystems = async () => {
    try {
      const data = await apiRequest('/properties', { token });
      const list = [];
      for (const prop of data.properties || []) {
        for (const sys of prop.systems || []) {
          list.push({ ...sys, propertyName: prop.name });
        }
      }
      setSystems(list);
      if (list.length > 0 && !selectedSystemId) {
        setSelectedSystemId(String(list[0].id));
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const restoreSavedScenario = async (systemId) => {
    if (!systemId) return;

    const historyPaths = [
      `/simulator/${systemId}/history`,
      `/simulator/${systemId}`,
      `/simulator/history/${systemId}`,
    ];

    for (const path of historyPaths) {
      try {
        const hist = await apiRequest(path, { token });
        const latest =
          hist?.scenarios?.[0]?.result ||
          hist?.history?.[0]?.result ||
          (hist?.baseline && hist?.simulated ? hist : null);
        if (latest) {
          const normalized = normalizeResult(latest, form, null);
          setResult(normalized);
          localStorage.setItem(storageKey(systemId), JSON.stringify(normalized));
          return;
        }
      } catch {
        // Try next path
      }
    }

    try {
      const raw = localStorage.getItem(storageKey(systemId));
      if (!raw) {
        setResult(null);
        return;
      }
      const parsed = JSON.parse(raw);
      if (parsed?.baseline?.loadKw !== undefined) {
        setResult(parsed);
      } else {
        setResult(null);
      }
    } catch {
      setResult(null);
    }
  };

  useEffect(() => {
    if (token) loadSystems();
  }, []);

  useEffect(() => {
    if (selectedSystemId) {
      restoreSavedScenario(selectedSystemId);
    }
  }, [selectedSystemId]);

  const handleRun = async (event) => {
    event.preventDefault();
    if (!selectedSystemId) return;

    try {
      setRunning(true);
      setError('');

      const payload = {
        scenarioName: form.scenarioName,
        loadDeltaKw: Number(form.loadDeltaKw),
        durationHours: Number(form.durationHours),
        batterySocOverride:
          form.batterySocOverride === '' ? null : Number(form.batterySocOverride),
        tariffUsdPerKwh: Number(form.tariffUsdPerKwh),
      };

      let dashData = null;
      try {
        dashData = await apiRequest(`/telemetry/${selectedSystemId}/dashboard`, { token });
      } catch {
        dashData = null;
      }

      const candidateCalls = [
        { path: `/simulator/${selectedSystemId}/run`, body: payload },
        { path: `/simulator/${selectedSystemId}/simulate`, body: payload },
        { path: `/simulator/run`, body: { systemId: Number(selectedSystemId), ...payload } },
      ];

      let rawData = null;
      for (const call of candidateCalls) {
        try {
          rawData = await apiRequest(call.path, {
            method: 'POST',
            token,
            body: call.body,
          });
          if (rawData) break;
        } catch (err) {
          if (!String(err.message || '').toLowerCase().includes('not found')) {
            throw err;
          }
        }
      }

      const normalized = normalizeResult(rawData || {}, payload, dashData);
      setResult(normalized);
      localStorage.setItem(storageKey(selectedSystemId), JSON.stringify(normalized));
    } catch (err) {
      setError(err.message);
    } finally {
      setRunning(false);
    }
  };

  const baseline = result?.baseline;
  const simulated = result?.simulated;
  const delta = result?.delta;

  return (
    <div className="page-shell">
      <Navbar />

      <main className="container simulator-main">
        <header className="simulator-header">
          <div>
            <h1>What-If Scenario Simulator</h1>
            <p style={{ color: 'var(--text-secondary)' }}>
              Test extra appliances, battery SOC overrides, or tariff changes before acting.
            </p>
          </div>

          {systems.length > 0 && (
            <select
              className="form-select"
              style={{ width: 'auto', minWidth: 220 }}
              value={selectedSystemId}
              onChange={(e) => setSelectedSystemId(e.target.value)}
            >
              {systems.map((sys) => (
                <option key={sys.id} value={sys.id}>
                  {sys.propertyName} — {sys.name}
                </option>
              ))}
            </select>
          )}
        </header>

        {error && <div className="auth-error" style={{ marginBottom: 18 }}>{error}</div>}

        <div className="simulator-grid">
          <form className="sim-panel" onSubmit={handleRun}>
            <h2>
              <SlidersHorizontal size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Scenario Setup
            </h2>

            <div className="form-group">
              <label htmlFor="sim-title">Scenario Title</label>
              <input
                id="sim-title"
                className="form-input"
                value={form.scenarioName}
                onChange={(e) => setForm((p) => ({ ...p, scenarioName: e.target.value }))}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="sim-delta">Load Change (kW, + or -)</label>
              <input
                id="sim-delta"
                type="number"
                step="0.1"
                className="form-input"
                value={form.loadDeltaKw}
                onChange={(e) => setForm((p) => ({ ...p, loadDeltaKw: e.target.value }))}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="sim-hours">Duration (Hours)</label>
              <input
                id="sim-hours"
                type="number"
                step="0.5"
                min="0.5"
                className="form-input"
                value={form.durationHours}
                onChange={(e) => setForm((p) => ({ ...p, durationHours: e.target.value }))}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="sim-soc">Override Initial SOC % (Optional)</label>
              <input
                id="sim-soc"
                type="number"
                min="0"
                max="100"
                className="form-input"
                placeholder="Leave empty for latest SOC"
                value={form.batterySocOverride}
                onChange={(e) =>
                  setForm((p) => ({ ...p, batterySocOverride: e.target.value }))
                }
              />
            </div>

            <div className="form-group">
              <label htmlFor="sim-tariff">Tariff ($ / kWh)</label>
              <input
                id="sim-tariff"
                type="number"
                step="0.01"
                className="form-input"
                value={form.tariffUsdPerKwh}
                onChange={(e) =>
                  setForm((p) => ({ ...p, tariffUsdPerKwh: e.target.value }))
                }
              />
            </div>

            <button type="submit" className="btn-primary" disabled={running || !selectedSystemId}>
              <Play size={16} />
              {running ? 'Running...' : 'Run Simulation'}
            </button>
          </form>

          <section className="sim-panel">
            <h2>Simulation Comparison</h2>

            {!result ? (
              <p className="sim-empty">
                Configure a scenario on the left and click &ldquo;Run Simulation&rdquo; to compare before and after impact.
              </p>
            ) : (
              <>
                <div className="comparison-grid">
                  <div className="compare-box">
                    <h4>Before (Baseline)</h4>
                    <div className="compare-stat">{baseline?.backupHours ?? '—'} h</div>
                    <p className="compare-meta">
                      Load: {baseline?.loadKw} kW · SOC: {baseline?.socPct}%
                    </p>
                  </div>

                  <div className="compare-box">
                    <h4>After (Simulated)</h4>
                    <div className="compare-stat" style={{ color: 'var(--accent-green)' }}>
                      {simulated?.backupHours ?? '—'} h
                    </div>
                    <p className="compare-meta">
                      Load: {simulated?.projectedLoadKw} kW · Usable: {simulated?.usableEnergyKwh} kWh
                    </p>
                  </div>

                  <div className="compare-box">
                    <h4>Energy Difference</h4>
                    <div className="compare-stat">{delta?.energyDeltaKwh} kWh</div>
                    <p className="compare-meta">
                      Runtime change: {delta?.backupHoursDelta} h
                    </p>
                  </div>

                  <div className="compare-box">
                    <h4>Estimated Cost Impact</h4>
                    <div className="compare-stat" style={{ color: 'var(--accent-solar)' }}>
                      ${delta?.estimatedCostUsd}
                    </div>
                    <p className="compare-meta">
                      At ${result?.tariffUsdPerKwh ?? form.tariffUsdPerKwh}/kWh
                    </p>
                  </div>
                </div>

                {result.recommendation && (
                  <div className="auth-info" style={{ marginTop: 18 }}>
                    {result.recommendation}
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default SimulatorPage;