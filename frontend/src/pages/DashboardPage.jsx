// ============================================================================
// SOLARIS AI - Overview Dashboard Page
// Keeps simulation, KPIs, cutoff time, safe load, overload alerts, Can-I-Run,
// Manual Real Reading, CSV Import, Smart Appliance Schedule, and normalizes
// the chart axis into a 24-hour chronological view.
// ============================================================================

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BatteryCharging,
  CalendarClock,
  CheckCircle2,
  Clock,
  Play,
  Sun,
  Upload,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { apiRequest } from '../services/api';
import './AuthPages.css';
import './DashboardPage.css';

function DashboardPage() {
  const token = localStorage.getItem('solaris_token');

  // --- Core State ---
  const [systems, setSystems] = useState([]);
  const [selectedSystemId, setSelectedSystemId] = useState('');
  const [dashboard, setDashboard] = useState(null);
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // --- "Can I Run This?" Checker State ---
  const [checker, setChecker] = useState({
    applianceName: 'Washing Machine',
    watts: '1500',
    durationHours: '1.5',
  });
  const [checkResult, setCheckResult] = useState(null);
  const [checking, setChecking] = useState(false);

  // --- Manual Real Reading State ---
  const [manual, setManual] = useState({
    solarKw: '3.2',
    loadKw: '1.8',
    batterySocPct: '78',
    gridImportKw: '0',
  });
  const [savingManual, setSavingManual] = useState(false);

  // --- CSV Import State ---
  const [csvText, setCsvText] = useState(
    'recorded_at,solar_kw,load_kw,battery_soc_pct,grid_import_kw\n2026-12-26T10:00:00,2.8,1.2,72,0\n2026-12-26T11:00:00,3.6,1.5,84,0'
  );
  const [importingCsv, setImportingCsv] = useState(false);

  // --- Load Available Systems ---
  const loadSystems = async () => {
    try {
      setLoading(true);
      const data = await apiRequest('/properties', { token });
      const flatSystems = [];
      for (const prop of data.properties || []) {
        for (const sys of prop.systems || []) {
          flatSystems.push({ ...sys, propertyName: prop.name });
        }
      }
      setSystems(flatSystems);
      if (flatSystems.length > 0 && !selectedSystemId) {
        setSelectedSystemId(String(flatSystems[0].id));
      } else if (flatSystems.length === 0) {
        setLoading(false);
      }
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  // --- Load Telemetry + Smart Schedule ---
  const loadDashboard = async (sysId) => {
    if (!sysId) return;
    try {
      setLoading(true);
      setError('');
      const [dashData, insightData] = await Promise.all([
        apiRequest(`/telemetry/${sysId}/dashboard`, { token }),
        apiRequest(`/intelligence/${sysId}/insights`, { token }).catch(() => ({ schedules: [] })),
      ]);
      setDashboard(dashData);
      setSchedules(insightData.schedules || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!token) {
      setError('Please sign in to access your energy dashboard.');
      setLoading(false);
      return;
    }
    loadSystems();
  }, []);

  useEffect(() => {
    if (selectedSystemId) {
      loadDashboard(selectedSystemId);
      setCheckResult(null);
      setMessage('');
    }
  }, [selectedSystemId]);

  // --- Run 24-Hour Simulation ---
  const handleRunSimulation = async () => {
    if (!selectedSystemId) return;
    try {
      setSimulating(true);
      setError('');
      setMessage('');
      await apiRequest(`/telemetry/${selectedSystemId}/simulate`, {
        method: 'POST',
        token,
      });
      setMessage('24-hour simulation generated.');
      await loadDashboard(selectedSystemId);
    } catch (err) {
      setError(err.message);
    } finally {
      setSimulating(false);
    }
  };

  // --- Save Manual Real Reading ---
  const handleSaveManual = async (event) => {
    event.preventDefault();
    if (!selectedSystemId) return;
    try {
      setSavingManual(true);
      setError('');
      setMessage('');
      await apiRequest(`/telemetry/${selectedSystemId}/manual`, {
        method: 'POST',
        token,
        body: {
          solarKw: Number(manual.solarKw),
          loadKw: Number(manual.loadKw),
          batterySocPct: Number(manual.batterySocPct),
          gridImportKw: Number(manual.gridImportKw),
        },
      });
      setMessage('Manual reading saved successfully.');
      await loadDashboard(selectedSystemId);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingManual(false);
    }
  };

  // --- Import CSV Readings ---
  const handleImportCsv = async (event) => {
    event.preventDefault();
    if (!selectedSystemId) return;
    try {
      setImportingCsv(true);
      setError('');
      setMessage('');
      const res = await apiRequest(`/telemetry/${selectedSystemId}/import-csv`, {
        method: 'POST',
        token,
        body: { csvText },
      });
      setMessage(res.message);
      await loadDashboard(selectedSystemId);
    } catch (err) {
      setError(err.message);
    } finally {
      setImportingCsv(false);
    }
  };

  // --- Check If Appliance Can Run Now ---
  const handleCanRunCheck = async (event) => {
    event.preventDefault();
    if (!selectedSystemId) return;
    try {
      setChecking(true);
      const data = await apiRequest(`/telemetry/${selectedSystemId}/can-run`, {
        method: 'POST',
        token,
        body: {
          applianceName: checker.applianceName,
          watts: Number(checker.watts),
          durationHours: Number(checker.durationHours),
        },
      });
      setCheckResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setChecking(false);
    }
  };

  // --- Format Chart Series into a 24-Hour Chronological View ---
  const rawLogs = dashboard?.logs || [];
  const hasExplicit24hWindow =
    rawLogs.length >= 12 &&
    rawLogs.every((r) => new Date(r.recorded_at).getMinutes() === 0);

  const chartData = hasExplicit24hWindow
    ? Array.from({ length: 24 }, (_, hour) => {
        const label = `${String(hour).padStart(2, '0')}:00`;
        const matching = rawLogs.filter(
          (row) => new Date(row.recorded_at).getHours() === hour
        );
        const latestForHour = matching[matching.length - 1];
        return {
          time: label,
          solarKw: latestForHour ? Number(latestForHour.solar_kw) : 0,
          loadKw: latestForHour ? Number(latestForHour.load_kw) : 0,
        };
      })
    : rawLogs.map((row) => ({
        time: new Date(row.recorded_at).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }),
        solarKw: Number(row.solar_kw),
        loadKw: Number(row.load_kw),
      }));

  const summary = dashboard?.summary;
  const socClass =
    (summary?.currentSocPct ?? 0) >= 50
      ? 'status-pill-good'
      : (summary?.currentSocPct ?? 0) >= 25
        ? 'status-pill-warning'
        : 'status-pill-critical';

  // --- Render ---
  return (
    <div className="page-shell">
      <Navbar />

      <main className="container dashboard-main">
        <header className="dashboard-topbar">
          <div>
            <h1>Energy Overview</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
              {summary?.latestTimestamp
                ? `Last reading: ${new Date(summary.latestTimestamp).toLocaleString()}`
                : 'Enter a real reading, import CSV, or run a 24h simulation.'}
            </p>
          </div>

          <div className="dashboard-controls">
            {summary?.dataSource && (
              <span className="source-badge">Source: {summary.dataSource}</span>
            )}

            {systems.length > 0 && (
              <select
                className="form-select"
                style={{ width: 'auto', minWidth: 200 }}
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

            <button
              type="button"
              className="btn-primary"
              onClick={handleRunSimulation}
              disabled={!selectedSystemId || simulating}
            >
              <Play size={16} />
              {simulating ? 'Simulating...' : 'Run 24h Simulation'}
            </button>
          </div>
        </header>

        {/* Overload Alert Banner */}
        {summary?.overloadAlert && (
          <div
            className="auth-error"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              marginBottom: 18,
              fontWeight: 600,
            }}
          >
            <AlertTriangle size={20} />
            <span>{summary.overloadAlert.message}</span>
          </div>
        )}

        {error && <div className="auth-error" style={{ marginBottom: 18 }}>{error}</div>}
        {message && <div className="auth-info" style={{ marginBottom: 18 }}>{message}</div>}

        {!loading && systems.length === 0 && (
          <div className="chart-card">
            <p style={{ color: 'var(--text-secondary)', marginBottom: 14 }}>
              You do not have any solar systems registered yet.
            </p>
            <Link to="/properties" className="btn-primary">
              Add Property &amp; Solar System
            </Link>
          </div>
        )}

        {dashboard && (
          <>
            {/* Top KPI Cards */}
            <section className="kpi-grid">
              <article className="kpi-card">
                <div className="kpi-label">
                  <span>Solar Output</span>
                  <Sun size={18} color="var(--accent-solar)" />
                </div>
                <div className="kpi-value">{summary.currentSolarKw} kW</div>
                <div className="kpi-sub">Instantaneous power</div>
              </article>

              <article className="kpi-card">
                <div className="kpi-label">
                  <span>Load / Safe Limit</span>
                  <Zap size={18} color="var(--accent-green)" />
                </div>
                <div className="kpi-value">{summary.currentLoadKw} kW</div>
                <div className="kpi-sub">Safe hourly limit: {summary.safeLoadKw} kW</div>
              </article>

              <article className="kpi-card">
                <div className="kpi-label">
                  <span>Battery SOC</span>
                  <BatteryCharging size={18} color="var(--status-good)" />
                </div>
                <div className={`kpi-value ${socClass}`}>
                  {summary.currentSocPct}%
                </div>
                <div className="kpi-sub">
                  Min limit: {dashboard.system.minSocPct}%
                </div>
              </article>

              <article className="kpi-card">
                <div className="kpi-label">
                  <span>Est. Power Cutoff</span>
                  <Clock size={18} color="var(--text-secondary)" />
                </div>
                <div className="kpi-value">
                  {summary.estimatedBackupHours !== null
                    ? `${summary.estimatedBackupHours} h`
                    : '—'}
                </div>
                <div className="kpi-sub">
                  {summary.estimatedDepletionTime
                    ? `Approx. ${new Date(summary.estimatedDepletionTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}`
                    : 'Battery stable'}
                </div>
              </article>
            </section>

            {/* "Can I Run This Appliance Now?" Interactive Checker */}
            <section className="chart-card">
              <div className="chart-header">
                <h2>Can I Run This Appliance Now?</h2>
              </div>
              <form
                onSubmit={handleCanRunCheck}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1.4fr 1fr 1fr auto',
                  gap: 12,
                  alignItems: 'end',
                }}
              >
                <div className="form-group">
                  <label htmlFor="chk-name">Appliance Name</label>
                  <input
                    id="chk-name"
                    className="form-input"
                    value={checker.applianceName}
                    onChange={(e) =>
                      setChecker((p) => ({ ...p, applianceName: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="chk-watts">Power (Watts)</label>
                  <input
                    id="chk-watts"
                    type="number"
                    className="form-input"
                    value={checker.watts}
                    onChange={(e) =>
                      setChecker((p) => ({ ...p, watts: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="chk-hours">Duration (Hours)</label>
                  <input
                    id="chk-hours"
                    type="number"
                    step="0.5"
                    className="form-input"
                    value={checker.durationHours}
                    onChange={(e) =>
                      setChecker((p) => ({ ...p, durationHours: e.target.value }))
                    }
                    required
                  />
                </div>
                <button type="submit" className="btn-primary" disabled={checking}>
                  {checking ? 'Checking...' : 'Check Now'}
                </button>
              </form>

              {checkResult && (
                <div
                  className={checkResult.canRun ? 'auth-info' : 'auth-error'}
                  style={{
                    marginTop: 16,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  {checkResult.canRun ? (
                    <CheckCircle2 size={20} />
                  ) : (
                    <XCircle size={20} />
                  )}
                  <span>{checkResult.reason}</span>
                </div>
              )}
            </section>

            {/* Real Data Input: Manual Entry + CSV Import */}
            <section className="summary-row" style={{ gridTemplateColumns: '1fr 1fr', marginBottom: 24 }}>
              <article className="chart-card" style={{ marginBottom: 0 }}>
                <div className="chart-header">
                  <h2>Enter Real Reading (Manual)</h2>
                </div>
                <form
                  onSubmit={handleSaveManual}
                  style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}
                >
                  <div className="form-group">
                    <label htmlFor="man-solar">Solar (kW)</label>
                    <input
                      id="man-solar"
                      type="number"
                      step="0.1"
                      className="form-input"
                      value={manual.solarKw}
                      onChange={(e) => setManual((p) => ({ ...p, solarKw: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="man-load">Load (kW)</label>
                    <input
                      id="man-load"
                      type="number"
                      step="0.1"
                      className="form-input"
                      value={manual.loadKw}
                      onChange={(e) => setManual((p) => ({ ...p, loadKw: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="man-soc">Battery SOC (%)</label>
                    <input
                      id="man-soc"
                      type="number"
                      min="0"
                      max="100"
                      className="form-input"
                      value={manual.batterySocPct}
                      onChange={(e) =>
                        setManual((p) => ({ ...p, batterySocPct: e.target.value }))
                      }
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="man-grid">Grid Import (kW)</label>
                    <input
                      id="man-grid"
                      type="number"
                      step="0.1"
                      className="form-input"
                      value={manual.gridImportKw}
                      onChange={(e) =>
                        setManual((p) => ({ ...p, gridImportKw: e.target.value }))
                      }
                    />
                  </div>
                  <button
                    type="submit"
                    className="btn-primary"
                    style={{ gridColumn: '1 / -1' }}
                    disabled={savingManual}
                  >
                    {savingManual ? 'Saving...' : 'Save Real Reading'}
                  </button>
                </form>
              </article>

              <article className="chart-card" style={{ marginBottom: 0 }}>
                <div className="chart-header">
                  <h2>
                    <Upload size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                    Import Real CSV Data
                  </h2>
                </div>
                <form onSubmit={handleImportCsv} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <textarea
                    className="form-input"
                    rows={5}
                    value={csvText}
                    onChange={(e) => setCsvText(e.target.value)}
                    style={{ fontFamily: 'monospace', fontSize: '0.82rem' }}
                  />
                  <button type="submit" className="btn-secondary" disabled={importingCsv}>
                    {importingCsv ? 'Importing...' : 'Import CSV Readings'}
                  </button>
                </form>
              </article>
            </section>

            {/* Smart Schedule: Best Hours to Run Appliances */}
            <section className="chart-card">
              <div className="chart-header">
                <h2>
                  <CalendarClock size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                  Best Hours to Run Your Appliances
                </h2>
                <Link to="/appliances" className="btn-secondary" style={{ padding: '7px 14px', fontSize: '0.85rem' }}>
                  Manage Appliances
                </Link>
              </div>
              {schedules.length === 0 ? (
                <p style={{ color: 'var(--text-muted)' }}>
                  Add flexible appliances in the Appliances page to see recommended operating windows.
                </p>
              ) : (
                <div className="systems-grid">
                  {schedules.map((s) => (
                    <div key={s.appliance_id} className="system-tile">
                      <h4>{s.appliance_name}</h4>
                      <p style={{ color: 'var(--accent-green)', fontWeight: 600 }}>
                        Best Window: {s.recommended_window}
                      </p>
                      <p>{s.explanation}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Solar Production vs Load Chart */}
            <section className="chart-card">
              <div className="chart-header">
                <h2>Solar Production vs Household Load (kW)</h2>
                <Link
                  to="/properties"
                  className="btn-secondary"
                  style={{ padding: '7px 14px', fontSize: '0.85rem' }}
                >
                  Manage Systems
                </Link>
              </div>

              {chartData.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', padding: '32px 0' }}>
                  No telemetry logs yet. Enter a real reading, import CSV, or click &ldquo;Run 24h Simulation&rdquo;.
                </p>
              ) : (
                <div className="chart-wrapper">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid stroke="rgba(74,222,128,0.1)" strokeDasharray="3 3" />
                      <XAxis dataKey="time" stroke="#94a39b" fontSize={12} />
                      <YAxis stroke="#94a39b" fontSize={12} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0e1a14',
                          border: '1px solid rgba(74,222,128,0.25)',
                          borderRadius: '8px',
                          color: '#f1f5f3',
                        }}
                      />
                      <Legend />
                      <Bar dataKey="solarKw" name="Solar (kW)" fill="#4ade80" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="loadKw" name="Load (kW)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            {/* Daily Energy Summary Row */}
            <section className="summary-row">
              <article className="kpi-card">
                <div className="kpi-label"><span>Solar Generated (24h)</span></div>
                <div className="kpi-value">{summary.todaySolarKwh} kWh</div>
              </article>
              <article className="kpi-card">
                <div className="kpi-label"><span>Energy Consumed (24h)</span></div>
                <div className="kpi-value">{summary.todayLoadKwh} kWh</div>
              </article>
              <article className="kpi-card">
                <div className="kpi-label"><span>Grid Import (24h)</span></div>
                <div className="kpi-value">{summary.todayGridImportKwh} kWh</div>
              </article>
            </section>
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default DashboardPage;