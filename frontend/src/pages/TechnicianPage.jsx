// ============================================================================
// SOLARIS AI - Dedicated Solar Technician Workspace
// Monitors all solar systems health, battery limits, and maintenance tickets.
// ============================================================================

import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Wrench } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { apiRequest } from '../services/api';
import './AuthPages.css';
import './PropertiesPage.css';
import './DashboardPage.css';

const ISSUE_PRESETS = [
  'Low battery SOC inspection',
  'Dust cleaning on roof array',
  'Inverter fault / restart check',
  'Loose wiring / breaker check',
  'Shading / panel inspection',
];

const CUSTOM_ISSUE_VALUE = '__custom__';

function TechnicianPage() {
  const token = localStorage.getItem('solaris_token');

  const [systems, setSystems] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [onlyFlaggedSystems, setOnlyFlaggedSystems] = useState(false);
  const [ticketFilter, setTicketFilter] = useState('all'); // 'all' | 'open'

  const [issuePreset, setIssuePreset] = useState(ISSUE_PRESETS[0]);
  const [customTitle, setCustomTitle] = useState('');

  const [form, setForm] = useState({
    systemId: '',
    title: ISSUE_PRESETS[0],
    category: 'inspection',
    severity: 'medium',
    systemStatus: 'maintenance',
    notes: '',
  });

  const isSystemFlagged = (s) =>
    s.status !== 'active' ||
    (s.current_soc_pct !== null &&
      s.current_soc_pct !== undefined &&
      Number(s.current_soc_pct) <= Number(s.min_soc_pct || 20) + 5);

  const loadData = async () => {
    try {
      setError('');
      const [sysRes, ticketRes] = await Promise.all([
        apiRequest('/technician/systems', { token }),
        apiRequest('/technician/maintenance', { token }),
      ]);
      const sysList = sysRes.systems || [];
      setSystems(sysList);
      setTickets(ticketRes.tickets || []);
      if (sysList.length > 0 && !form.systemId) {
        setForm((prev) => ({ ...prev, systemId: String(sysList[0].id) }));
      }
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    if (!token) {
      setError('Please sign in as a technician.');
      return;
    }
    loadData();
  }, []);

  const flaggedSystems = useMemo(
    () => systems.filter(isSystemFlagged),
    [systems]
  );

  const openTicketsCount = useMemo(
    () => tickets.filter((t) => t.status !== 'resolved').length,
    [tickets]
  );

  const visibleSystems = useMemo(
    () => (onlyFlaggedSystems ? flaggedSystems : systems),
    [onlyFlaggedSystems, flaggedSystems, systems]
  );

  const visibleTickets = useMemo(
    () =>
      ticketFilter === 'open'
        ? tickets.filter((t) => t.status !== 'resolved')
        : tickets,
    [ticketFilter, tickets]
  );

  const handlePresetChange = (value) => {
    setIssuePreset(value);
    if (value === CUSTOM_ISSUE_VALUE) {
      setForm((prev) => ({ ...prev, title: customTitle }));
    } else {
      setForm((prev) => ({ ...prev, title: value }));
    }
  };

  const handleQuickTicketForSystem = (system) => {
    const lowSoc =
      system.current_soc_pct !== null &&
      system.current_soc_pct !== undefined &&
      Number(system.current_soc_pct) <= Number(system.min_soc_pct || 20) + 5;

    const preset = lowSoc
      ? 'Low battery SOC inspection'
      : 'Inverter fault / restart check';

    setIssuePreset(preset);
    setForm((prev) => ({
      ...prev,
      systemId: String(system.id),
      title: preset,
      category: lowSoc ? 'battery' : 'inverter',
      severity: lowSoc ? 'high' : 'medium',
      systemStatus: 'maintenance',
      notes: lowSoc
        ? `Flagged SOC: ${system.current_soc_pct}% (Solar: ${system.latest_solar_kw ?? '—'} kW).`
        : prev.notes,
    }));

    document.getElementById('tech-form-card')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleCreateTicket = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    const finalTitle =
      issuePreset === CUSTOM_ISSUE_VALUE ? customTitle.trim() : form.title.trim();

    if (!finalTitle) {
      setError('Please choose or enter an issue title.');
      return;
    }

    try {
      await apiRequest('/technician/maintenance', {
        method: 'POST',
        token,
        body: {
          ...form,
          title: finalTitle,
          systemId: Number(form.systemId),
        },
      });
      setCustomTitle('');
      setIssuePreset(ISSUE_PRESETS[0]);
      setForm((prev) => ({ ...prev, title: ISSUE_PRESETS[0], notes: '' }));
      setMessage('Maintenance ticket logged and system status updated.');
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleResolve = async (ticketId) => {
    try {
      await apiRequest(`/technician/maintenance/${ticketId}`, {
        method: 'PATCH',
        token,
        body: {
          status: 'resolved',
          resolutionNotes: 'Verified and restored to active operation.',
        },
      });
      setMessage('Ticket marked as resolved.');
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="page-shell">
      <Navbar />

      <main className="container properties-main">
        <header className="properties-header">
          <div>
            <h1>Technician Field Console</h1>
            <p>System diagnostics, low-SOC flags, and maintenance ticket tracking.</p>
          </div>
        </header>

        {error && <div className="auth-error">{error}</div>}
        {message && <div className="auth-info">{message}</div>}

        <section className="kpi-grid" style={{ marginTop: 18 }}>
          <article
            className="kpi-card"
            style={{
              cursor: 'pointer',
              borderColor: !onlyFlaggedSystems && ticketFilter === 'all' ? 'var(--accent)' : undefined,
            }}
            onClick={() => {
              setOnlyFlaggedSystems(false);
              setTicketFilter('all');
            }}
          >
            <div className="kpi-label"><span>Monitored Systems</span></div>
            <div className="kpi-value">{systems.length}</div>
            <div className="compare-meta">Click to show all systems</div>
          </article>

          <article
            className="kpi-card"
            style={{
              cursor: 'pointer',
              borderColor: onlyFlaggedSystems ? 'var(--status-warning)' : undefined,
            }}
            onClick={() => setOnlyFlaggedSystems((v) => !v)}
          >
            <div className="kpi-label"><span>Flagged / Low SOC</span></div>
            <div className="kpi-value" style={{ color: 'var(--status-warning)' }}>
              {flaggedSystems.length}
            </div>
            <div className="compare-meta">
              {onlyFlaggedSystems ? 'Filtered: Flagged only' : 'Click to inspect flagged'}
            </div>
          </article>

          <article
            className="kpi-card"
            style={{
              cursor: 'pointer',
              borderColor: ticketFilter === 'open' ? 'var(--accent)' : undefined,
            }}
            onClick={() => setTicketFilter((f) => (f === 'open' ? 'all' : 'open'))}
          >
            <div className="kpi-label"><span>Open Tickets</span></div>
            <div className="kpi-value">{openTicketsCount}</div>
            <div className="compare-meta">
              {ticketFilter === 'open'
                ? 'Filtered: Open tickets'
                : `${tickets.length - openTicketsCount} resolved · Click to filter`}
            </div>
          </article>
        </section>

        <div className="properties-grid" style={{ marginTop: 18 }}>
          <section id="tech-form-card" className="panel-card">
            <h2>
              <Wrench size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Log Maintenance Ticket
            </h2>
            <form className="stack-form" onSubmit={handleCreateTicket}>
              <div className="form-group">
                <label htmlFor="tech-sys">Solar System</label>
                <select
                  id="tech-sys"
                  className="form-select"
                  value={form.systemId}
                  onChange={(e) => setForm((p) => ({ ...p, systemId: e.target.value }))}
                  required
                >
                  {systems.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.property_name} — {s.name} ({s.status})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="tech-issue-preset">Issue / Task Preset</label>
                <select
                  id="tech-issue-preset"
                  className="form-select"
                  value={issuePreset}
                  onChange={(e) => handlePresetChange(e.target.value)}
                >
                  {ISSUE_PRESETS.map((preset) => (
                    <option key={preset} value={preset}>
                      {preset}
                    </option>
                  ))}
                  <option value={CUSTOM_ISSUE_VALUE}>Custom issue...</option>
                </select>
              </div>

              {issuePreset === CUSTOM_ISSUE_VALUE && (
                <div className="form-group">
                  <label htmlFor="tech-title">Custom Issue / Task Title</label>
                  <input
                    id="tech-title"
                    className="form-input"
                    placeholder="e.g., Replace MC4 connector on string 2"
                    value={customTitle}
                    onChange={(e) => {
                      setCustomTitle(e.target.value);
                      setForm((p) => ({ ...p, title: e.target.value }));
                    }}
                    required
                  />
                </div>
              )}

              <div className="form-group">
                <label htmlFor="tech-cat">Category</label>
                <select
                  id="tech-cat"
                  className="form-select"
                  value={form.category}
                  onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                >
                  <option value="inspection">Inspection</option>
                  <option value="cleaning">Cleaning</option>
                  <option value="battery">Battery</option>
                  <option value="inverter">Inverter</option>
                  <option value="wiring">Wiring</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="tech-sev">Severity</label>
                <select
                  id="tech-sev"
                  className="form-select"
                  value={form.severity}
                  onChange={(e) => setForm((p) => ({ ...p, severity: e.target.value }))}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="tech-status">Set System Status</label>
                <select
                  id="tech-status"
                  className="form-select"
                  value={form.systemStatus}
                  onChange={(e) => setForm((p) => ({ ...p, systemStatus: e.target.value }))}
                >
                  <option value="maintenance">Maintenance</option>
                  <option value="offline">Offline</option>
                  <option value="active">Active</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="tech-notes">Field Notes</label>
                <textarea
                  id="tech-notes"
                  className="form-input"
                  rows={3}
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                />
              </div>

              <button type="submit" className="btn-primary" disabled={!form.systemId}>
                Submit Ticket
              </button>
            </form>
          </section>

          <section className="property-list">
            <article className="property-card">
              <div className="property-card-top">
                <h2>Systems Health</h2>
                {onlyFlaggedSystems && (
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ padding: '4px 10px' }}
                    onClick={() => setOnlyFlaggedSystems(false)}
                  >
                    Show All ({systems.length})
                  </button>
                )}
              </div>

              {visibleSystems.length === 0 ? (
                <p className="empty-state">No flagged systems right now.</p>
              ) : (
                <div className="systems-grid" style={{ marginTop: 12 }}>
                  {visibleSystems.map((s) => {
                    const flagged = isSystemFlagged(s);
                    return (
                      <div
                        key={s.id}
                        className="system-tile"
                        style={{
                          border: flagged
                            ? '1px solid var(--status-warning)'
                            : undefined,
                          background: flagged
                            ? 'rgba(245, 158, 11, 0.08)'
                            : undefined,
                        }}
                      >
                        <div className="property-card-top" style={{ marginBottom: 4 }}>
                          <h4 style={{ margin: 0 }}>{s.name}</h4>
                          {flagged && (
                            <span className="type-badge" style={{ color: 'var(--status-warning)' }}>
                              <AlertTriangle size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                              FLAGGED
                            </span>
                          )}
                        </div>
                        <p>{s.property_name} ({s.city || 'N/A'})</p>
                        <p>
                          Status: <strong>{s.status}</strong> • SOC: <strong>{s.current_soc_pct ?? '—'}%</strong>
                        </p>
                        <p>
                          Solar: {s.latest_solar_kw ?? '—'} kW • Load: {s.latest_load_kw ?? '—'} kW
                        </p>
                        {flagged && (
                          <button
                            type="button"
                            className="btn-secondary"
                            style={{ marginTop: 8, padding: '6px 10px' }}
                            onClick={() => handleQuickTicketForSystem(s)}
                          >
                            Create Ticket
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </article>

            <article className="property-card">
              <div className="property-card-top">
                <h2>Maintenance Tickets</h2>
                {ticketFilter === 'open' && (
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ padding: '4px 10px' }}
                    onClick={() => setTicketFilter('all')}
                  >
                    Show All ({tickets.length})
                  </button>
                )}
              </div>

              {visibleTickets.length === 0 ? (
                <p className="empty-state">No maintenance records match this view.</p>
              ) : (
                <div className="stack-form" style={{ marginTop: 12 }}>
                  {visibleTickets.map((t) => (
                    <div key={t.id} className="system-tile">
                      <div className="property-card-top" style={{ marginBottom: 6 }}>
                        <strong>{t.title}</strong>
                        <span className="type-badge">{t.status}</span>
                      </div>
                      <p>
                        {t.property_name} — {t.system_name} • {t.category} ({t.severity})
                      </p>
                      {t.notes && <p>{t.notes}</p>}
                      {t.status !== 'resolved' && (
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ marginTop: 8, padding: '6px 12px' }}
                          onClick={() => handleResolve(t.id)}
                        >
                          <CheckCircle2 size={15} /> Mark Resolved
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </article>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default TechnicianPage;