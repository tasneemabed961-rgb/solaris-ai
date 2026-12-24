// ============================================================================
// SOLARIS AI - Appliances Management Page
// Allows adding, categorizing, and removing household appliances per system.
// ============================================================================

import { useEffect, useState } from 'react';
import { Plus, Trash2, Zap } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { apiRequest } from '../services/api';
import './AuthPages.css';
import './PropertiesPage.css';

function AppliancesPage() {
  const token = localStorage.getItem('solaris_token');

  // --- State ---
  const [systems, setSystems] = useState([]);
  const [selectedSystemId, setSelectedSystemId] = useState('');
  const [appliances, setAppliances] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [form, setForm] = useState({
    name: '',
    category: 'Cooling',
    ratedWatts: '1200',
    estimatedDailyHours: '3',
    priority: 'important',
    scheduleType: 'flexible',
    preferredWindow: '10:00 - 15:00',
  });

  // --- Load Systems ---
  const loadSystems = async () => {
    try {
      const data = await apiRequest('/properties', { token });
      const flat = [];
      for (const prop of data.properties || []) {
        for (const sys of prop.systems || []) {
          flat.push({ ...sys, propertyName: prop.name });
        }
      }
      setSystems(flat);
      if (flat.length > 0 && !selectedSystemId) {
        setSelectedSystemId(String(flat[0].id));
      }
    } catch (err) {
      setError(err.message);
    }
  };

  // --- Load Appliances ---
  const loadAppliances = async (sysId) => {
    if (!sysId) return;
    try {
      const data = await apiRequest(`/appliances/${sysId}`, { token });
      setAppliances(data.appliances || []);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    if (!token) {
      setError('Please sign in to manage appliances.');
      return;
    }
    loadSystems();
  }, []);

  useEffect(() => {
    if (selectedSystemId) {
      loadAppliances(selectedSystemId);
    }
  }, [selectedSystemId]);

  // --- Handlers ---
  const handleAddAppliance = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');

    try {
      await apiRequest('/appliances', {
        method: 'POST',
        token,
        body: {
          systemId: Number(selectedSystemId),
          ...form,
          ratedWatts: Number(form.ratedWatts),
          estimatedDailyHours: Number(form.estimatedDailyHours),
          durationHours: Number(form.estimatedDailyHours),
        },
      });
      setForm((prev) => ({ ...prev, name: '' }));
      setMessage('Appliance added successfully.');
      await loadAppliances(selectedSystemId);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (id) => {
    try {
      await apiRequest(`/appliances/${id}`, { method: 'DELETE', token });
      await loadAppliances(selectedSystemId);
    } catch (err) {
      setError(err.message);
    }
  };

  const totalDailyKwh = appliances
    .reduce((sum, item) => sum + Number(item.daily_kwh || 0), 0)
    .toFixed(2);

  // --- Render ---
  return (
    <div className="page-shell">
      <Navbar />

      <main className="container properties-main">
        <header className="properties-header">
          <div>
            <h1>Appliances Management</h1>
            <p>
              Estimated daily total: <strong>{totalDailyKwh} kWh</strong>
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

        {error && <div className="auth-error">{error}</div>}
        {message && <div className="auth-info">{message}</div>}

        <div className="properties-grid" style={{ marginTop: 18 }}>
          <section className="panel-card">
            <h2>
              <Zap size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Add Appliance
            </h2>
            <form className="stack-form" onSubmit={handleAddAppliance}>
              <div className="form-group">
                <label htmlFor="app-name">Name</label>
                <input
                  id="app-name"
                  className="form-input"
                  placeholder="e.g., Inverter AC"
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="app-watts">Rated Power (Watts)</label>
                <input
                  id="app-watts"
                  type="number"
                  className="form-input"
                  value={form.ratedWatts}
                  onChange={(e) => setForm((p) => ({ ...p, ratedWatts: e.target.value }))}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="app-hours">Daily Hours</label>
                <input
                  id="app-hours"
                  type="number"
                  step="0.5"
                  className="form-input"
                  value={form.estimatedDailyHours}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, estimatedDailyHours: e.target.value }))
                  }
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="app-priority">Priority</label>
                <select
                  id="app-priority"
                  className="form-select"
                  value={form.priority}
                  onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
                >
                  <option value="essential">Essential</option>
                  <option value="important">Important</option>
                  <option value="optional">Optional</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="app-schedule">Schedule Type</label>
                <select
                  id="app-schedule"
                  className="form-select"
                  value={form.scheduleType}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, scheduleType: e.target.value }))
                  }
                >
                  <option value="flexible">Flexible</option>
                  <option value="fixed">Fixed</option>
                </select>
              </div>
              <button type="submit" className="btn-primary" disabled={!selectedSystemId}>
                <Plus size={16} /> Add Appliance
              </button>
            </form>
          </section>

          <section className="property-list">
            {appliances.length === 0 ? (
              <div className="panel-card">
                <p className="empty-state">No appliances added for this system yet.</p>
              </div>
            ) : (
              appliances.map((item) => (
                <article key={item.id} className="property-card">
                  <div className="property-card-top">
                    <div>
                      <h3>{item.name}</h3>
                      <div className="property-meta">
                        {item.rated_watts} W • {item.estimated_daily_hours} h/day •{' '}
                        {item.daily_kwh} kWh/day • {item.schedule_type}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span className="type-badge">{item.priority}</span>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        style={{ color: 'var(--status-critical)' }}
                        aria-label={`Delete ${item.name}`}
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                </article>
              ))
            )}
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default AppliancesPage;