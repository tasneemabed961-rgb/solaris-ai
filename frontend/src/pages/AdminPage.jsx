// ============================================================================
// SOLARIS AI - Admin Overview & Tariff Configuration Page
// Displays platform stats for admins and configurable tariffs for properties.
// ============================================================================

import { useEffect, useState } from 'react';
import { DollarSign, Shield } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { apiRequest } from '../services/api';
import './AuthPages.css';
import './PropertiesPage.css';
import './DashboardPage.css';

function AdminPage() {
  const token = localStorage.getItem('solaris_token');
  const storedUser = JSON.parse(localStorage.getItem('solaris_user') || 'null');
  const isAdmin = storedUser?.role === 'admin';

  // --- State ---
  const [overview, setOverview] = useState(null);
  const [properties, setProperties] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [tariff, setTariff] = useState({
    propertyId: '',
    currency: 'USD',
    gridRatePerKwh: '0.10',
    generatorRatePerKwh: '0.38',
    monthlySubscriptionFee: '15',
    annualOpexEstimate: '200',
    capexInvestment: '6500',
  });

  useEffect(() => {
    if (!token) {
      setError('Please sign in to access this page.');
      return;
    }

    apiRequest('/properties', { token })
      .then((data) => {
        const list = data.properties || [];
        setProperties(list);
        if (list.length > 0) {
          setTariff((prev) => ({ ...prev, propertyId: String(list[0].id) }));
        }
      })
      .catch((err) => setError(err.message));

    if (isAdmin) {
      apiRequest('/admin/overview', { token })
        .then((data) => setOverview(data))
        .catch((err) => setError(err.message));
    }
  }, []);

  const handleSaveTariff = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');

    try {
      await apiRequest('/admin/tariffs', {
        method: 'POST',
        token,
        body: {
          ...tariff,
          propertyId: Number(tariff.propertyId),
          gridRatePerKwh: Number(tariff.gridRatePerKwh),
          generatorRatePerKwh: Number(tariff.generatorRatePerKwh),
          monthlySubscriptionFee: Number(tariff.monthlySubscriptionFee),
          annualOpexEstimate: Number(tariff.annualOpexEstimate),
          capexInvestment: Number(tariff.capexInvestment),
        },
      });
      setMessage('Electricity & generator tariff saved.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleUser = async (userId, currentActive) => {
    try {
      await apiRequest(`/admin/users/${userId}/status`, {
        method: 'PATCH',
        token,
        body: { isActive: !currentActive },
      });
      const refreshed = await apiRequest('/admin/overview', { token });
      setOverview(refreshed);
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
            <h1>Administration &amp; Tariffs</h1>
            <p>
              Configurable grid/generator rates (including local pricing) and
              role-protected platform oversight.
            </p>
          </div>
        </header>

        {error && <div className="auth-error">{error}</div>}
        {message && <div className="auth-info">{message}</div>}

        {isAdmin && overview && (
          <section className="kpi-grid" style={{ marginTop: 18 }}>
            <article className="kpi-card">
              <div className="kpi-label"><span>Total Users</span></div>
              <div className="kpi-value">{overview.metrics.totalUsers}</div>
            </article>
            <article className="kpi-card">
              <div className="kpi-label"><span>Properties</span></div>
              <div className="kpi-value">{overview.metrics.totalProperties}</div>
            </article>
            <article className="kpi-card">
              <div className="kpi-label"><span>Solar Systems</span></div>
              <div className="kpi-value">{overview.metrics.totalSystems}</div>
            </article>
            <article className="kpi-card">
              <div className="kpi-label"><span>Active Systems</span></div>
              <div className="kpi-value">{overview.metrics.activeSystems}</div>
            </article>
          </section>
        )}

        <div className="properties-grid" style={{ marginTop: 18 }}>
          {/* Tariff Configuration */}
          <section className="panel-card">
            <h2>
              <DollarSign size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Tariff &amp; ROI Parameters
            </h2>
            <form className="stack-form" onSubmit={handleSaveTariff}>
              <div className="form-group">
                <label htmlFor="tar-prop">Property</label>
                <select
                  id="tar-prop"
                  className="form-select"
                  value={tariff.propertyId}
                  onChange={(e) => setTariff((p) => ({ ...p, propertyId: e.target.value }))}
                  required
                >
                  {properties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="tar-gen">Generator Rate ($/kWh)</label>
                <input
                  id="tar-gen"
                  type="number"
                  step="0.01"
                  className="form-input"
                  value={tariff.generatorRatePerKwh}
                  onChange={(e) =>
                    setTariff((p) => ({ ...p, generatorRatePerKwh: e.target.value }))
                  }
                />
              </div>
              <div className="form-group">
                <label htmlFor="tar-grid">Grid Rate ($/kWh)</label>
                <input
                  id="tar-grid"
                  type="number"
                  step="0.01"
                  className="form-input"
                  value={tariff.gridRatePerKwh}
                  onChange={(e) =>
                    setTariff((p) => ({ ...p, gridRatePerKwh: e.target.value }))
                  }
                />
              </div>
              <div className="form-group">
                <label htmlFor="tar-capex">System CAPEX ($)</label>
                <input
                  id="tar-capex"
                  type="number"
                  className="form-input"
                  value={tariff.capexInvestment}
                  onChange={(e) =>
                    setTariff((p) => ({ ...p, capexInvestment: e.target.value }))
                  }
                />
              </div>
              <button type="submit" className="btn-primary" disabled={!tariff.propertyId}>
                Save Tariff
              </button>
            </form>
          </section>

          {/* Admin User Table */}
          <section className="property-card">
            <h2>
              <Shield size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              User Management
            </h2>
            {!isAdmin ? (
              <p className="empty-state">
                Admin privileges are required to view or modify platform users.
              </p>
            ) : (
              <div className="stack-form" style={{ marginTop: 12 }}>
                {(overview?.users || []).map((u) => (
                  <div key={u.id} className="property-card-top system-tile">
                    <div>
                      <h4>{u.full_name}</h4>
                      <p>
                        {u.email} • Role: {u.role}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => handleToggleUser(u.id, u.is_active)}
                    >
                      {u.is_active ? 'Disable' : 'Enable'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default AdminPage;