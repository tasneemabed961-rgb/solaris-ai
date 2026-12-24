// ============================================================================
// SOLARIS AI - What-If Energy Simulator Page
// Compares baseline vs simulated battery runtime, energy delta, and cost impact.
// ============================================================================

import { useEffect, useState } from 'react';
import { Sliders } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { apiRequest } from '../services/api';
import './AuthPages.css';
import './PropertiesPage.css';
import './DashboardPage.css';

function SimulatorPage() {
  const token = localStorage.getItem('solaris_token');

  // --- State ---
  const [systems, setSystems] = useState([]);
  const [selectedSystemId, setSelectedSystemId] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);

  const [params, setParams] = useState({
    title: 'Turn on AC for 2 hours',
    addedLoadWatts: '1200',
    durationHours: '2',
    overrideSocPct: '',
    tariffPerKwh: '0.35',
  });

  useEffect(() => {
    if (!token) {
      setError('Please sign in to use the What-If simulator.');
      return;
    }
    apiRequest('/properties', { token })
      .then((data) => {
        const flat = [];
        for (const prop of data.properties || []) {
          for (const sys of prop.systems || []) {
            flat.push({ ...sys, propertyName: prop.name });
          }
        }
        setSystems(flat);
        if (flat.length > 0) setSelectedSystemId(String(flat[0].id));
      })
      .catch((err) => setError(err.message));
  }, []);

  const handleSimulate = async (event) => {
    event.preventDefault();
    setError('');
    setRunning(true);

    try {
      const payload = {
        systemId: Number(selectedSystemId),
        title: params.title,
        addedLoadWatts: Number(params.addedLoadWatts),
        durationHours: Number(params.durationHours),
        tariffPerKwh: Number(params.tariffPerKwh),
      };
      if (params.overrideSocPct !== '') {
        payload.overrideSocPct = Number(params.overrideSocPct);
      }

      const data = await apiRequest('/simulator/run', {
        method: 'POST',
        token,
        body: payload,
      });
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="page-shell">
      <Navbar />

      <main className="container properties-main">
        <header className="properties-header">
          <div>
            <h1>What-If Energy Simulator</h1>
            <p>Test load changes before turning on heavy appliances.</p>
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

        {error && <div className="auth-error">{error}</div>}

        <div className="properties-grid" style={{ marginTop: 18 }}>
          <section className="panel-card">
            <h2>
              <Sliders size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Scenario Setup
            </h2>
            <form className="stack-form" onSubmit={handleSimulate}>
              <div className="form-group">
                <label htmlFor="sim-title">Scenario Title</label>
                <input
                  id="sim-title"
                  className="form-input"
                  value={params.title}
                  onChange={(e) => setParams((p) => ({ ...p, title: e.target.value }))}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="sim-watts">Load Change (Watts, + or -)</label>
                <input
                  id="sim-watts"
                  type="number"
                  className="form-input"
                  value={params.addedLoadWatts}
                  onChange={(e) =>
                    setParams((p) => ({ ...p, addedLoadWatts: e.target.value }))
                  }
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="sim-hours">Duration (Hours)</label>
                <input
                  id="sim-hours"
                  type="number"
                  step="0.5"
                  className="form-input"
                  value={params.durationHours}
                  onChange={(e) =>
                    setParams((p) => ({ ...p, durationHours: e.target.value }))
                  }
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
                  value={params.overrideSocPct}
                  onChange={(e) =>
                    setParams((p) => ({ ...p, overrideSocPct: e.target.value }))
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
                  value={params.tariffPerKwh}
                  onChange={(e) =>
                    setParams((p) => ({ ...p, tariffPerKwh: e.target.value }))
                  }
                  required
                />
              </div>
              <button
                type="submit"
                className="btn-primary"
                disabled={!selectedSystemId || running}
              >
                {running ? 'Calculating...' : 'Run Simulation'}
              </button>
            </form>
          </section>

          <section className="property-list">
            {!result ? (
              <div className="panel-card">
                <p className="empty-state">
                  Configure a scenario on the left and click &ldquo;Run Simulation&rdquo; to compare before and after impact.
                </p>
              </div>
            ) : (
              <div className="summary-row" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
                <article className="kpi-card">
                  <div className="kpi-label"><span>Before (Baseline)</span></div>
                  <div className="kpi-value">{result.summary.baseline.backupHours ?? '—'} h</div>
                  <div className="kpi-sub">
                    Load: {result.summary.baseline.loadKw} kW • SOC:{' '}
                    {result.summary.baseline.socPct}%
                  </div>
                </article>

                <article className="kpi-card">
                  <div className="kpi-label"><span>After (Simulated)</span></div>
                  <div className="kpi-value" style={{ color: 'var(--accent-solar)' }}>
                    {result.summary.simulated.backupHours ?? '—'} h
                  </div>
                  <div className="kpi-sub">
                    Load: {result.summary.simulated.loadKw} kW • Usable:{' '}
                    {result.summary.simulated.usableEnergyKwh} kWh
                  </div>
                </article>

                <article className="kpi-card">
                  <div className="kpi-label"><span>Energy Difference</span></div>
                  <div className="kpi-value">
                    {result.summary.impact.energyDeltaKwh} kWh
                  </div>
                  <div className="kpi-sub">
                    Runtime change: {result.summary.impact.durationDeltaHours ?? '—'} h
                  </div>
                </article>

                <article className="kpi-card">
                  <div className="kpi-label"><span>Estimated Cost Impact</span></div>
                  <div className="kpi-value">
                    ${result.summary.impact.financialDelta}
                  </div>
                  <div className="kpi-sub">
                    At ${result.summary.impact.tariffPerKwh}/kWh
                  </div>
                </article>
              </div>
            )}
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default SimulatorPage;