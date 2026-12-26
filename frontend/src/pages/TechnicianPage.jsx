// ============================================================================
// SOLARIS AI - Dedicated Solar Technician Workspace
// Monitors all solar systems health, battery limits, and maintenance tickets.
// ============================================================================

import { useEffect, useState } from 'react';
import { CheckCircle2, Wrench } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { apiRequest } from '../services/api';
import './AuthPages.css';
import './PropertiesPage.css';
import './DashboardPage.css';

function TechnicianPage() {
  const token = localStorage.getItem('solaris_token');

  const [systems, setSystems] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [form, setForm] = useState({
    systemId: '',
    title: '',
    category: 'inspection',
    severity: 'medium',
    systemStatus: 'maintenance',
    notes: '',
  });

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

  const handleCreateTicket = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    try {
      await apiRequest('/technician/maintenance', {
        method: 'POST',
        token,
        body: {
          ...form,
          systemId: Number(form.systemId),
        },
      });
      setForm((prev) => ({ ...prev, title: '', notes: '' }));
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

  const flaggedSystems = systems.filter(
    (s) =>
      s.status !== 'active' ||
      (s.current_soc_pct !== null && Number(s.current_soc_pct) <= Number(s.min_soc_pct || 20) + 5)
  );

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
          <article className="kpi-card">
            <div className="kpi-label"><span>Monitored Systems</span></div>
            <div className="kpi-value">{systems.length}</div>
          </article>
          <article className="kpi-card">
            <div className="kpi-label"><span>Flagged / Low SOC</span></div>
            <div className="kpi-value" style={{ color: 'var(--status-warning)' }}>
              {flaggedSystems.length}
            </div>
          </article>
          <article className="kpi-card">
            <div className="kpi-label"><span>Open Tickets</span></div>
            <div className="kpi-value">
              {tickets.filter((t) => t.status !== 'resolved').length}
            </div>
          </article>
        </section>

        <div className="properties-grid" style={{ marginTop: 18 }}>
          <section className="panel-card">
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
                <label htmlFor="tech-title">Issue / Task Title</label>
                <input
                  id="tech-title"
                  className="form-input"
                  placeholder="e.g., Dust cleaning on roof array"
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  required
                />
              </div>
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
              <h2>Systems Health</h2>
              <div className="systems-grid" style={{ marginTop: 12 }}>
                {systems.map((s) => (
                  <div key={s.id} className="system-tile">
                    <h4>{s.name}</h4>
                    <p>{s.property_name} ({s.city || 'N/A'})</p>
                    <p>
                      Status: <strong>{s.status}</strong> • SOC: {s.current_soc_pct ?? '—'}%
                    </p>
                    <p>
                      Solar: {s.latest_solar_kw ?? '—'} kW • Load: {s.latest_load_kw ?? '—'} kW
                    </p>
                  </div>
                ))}
              </div>
            </article>

            <article className="property-card">
              <h2>Maintenance Tickets</h2>
              {tickets.length === 0 ? (
                <p className="empty-state">No maintenance records yet.</p>
              ) : (
                <div className="stack-form" style={{ marginTop: 12 }}>
                  {tickets.map((t) => (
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