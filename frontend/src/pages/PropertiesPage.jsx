// ============================================================================
// SOLARIS AI - Properties & Solar Systems Page
// Allows authenticated users to create properties and attach solar systems.
// ============================================================================

import { useEffect, useState } from 'react';
import { Building2, Plus, SunMedium } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { apiRequest } from '../services/api';
import './AuthPages.css';
import './PropertiesPage.css';

function PropertiesPage() {
  const token = localStorage.getItem('solaris_token');

  // --- State ---
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [propertyForm, setPropertyForm] = useState({
    name: '',
    propertyType: 'residential',
    city: '',
    country: 'Lebanon',
  });

  const [systemForm, setSystemForm] = useState({
    propertyId: '',
    name: '',
    dataSourceMode: 'simulation',
    installedCapacityKw: '5',
    batteryCapacityKwh: '10',
    minSocPct: '20',
    inverterPowerKw: '5',
  });

  // --- Load Properties ---
  const loadProperties = async () => {
    try {
      setLoading(true);
      const data = await apiRequest('/properties', { token });
      setProperties(data.properties || []);
      if (data.properties?.length > 0 && !systemForm.propertyId) {
        setSystemForm((prev) => ({
          ...prev,
          propertyId: String(data.properties[0].id),
        }));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!token) {
      setError('Please sign in to manage your properties.');
      setLoading(false);
      return;
    }
    loadProperties();
  }, []);

  // --- Create Property ---
  const handleCreateProperty = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');

    try {
      await apiRequest('/properties', {
        method: 'POST',
        token,
        body: propertyForm,
      });
      setPropertyForm({
        name: '',
        propertyType: 'residential',
        city: '',
        country: 'Lebanon',
      });
      setMessage('Property added successfully.');
      await loadProperties();
    } catch (err) {
      setError(err.message);
    }
  };

  // --- Create Solar System ---
  const handleCreateSystem = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');

    try {
      await apiRequest('/properties/systems', {
        method: 'POST',
        token,
        body: {
          ...systemForm,
          propertyId: Number(systemForm.propertyId),
          installedCapacityKw: Number(systemForm.installedCapacityKw),
          batteryCapacityKwh: Number(systemForm.batteryCapacityKwh),
          minSocPct: Number(systemForm.minSocPct),
          inverterPowerKw: Number(systemForm.inverterPowerKw),
        },
      });
      setSystemForm((prev) => ({ ...prev, name: '' }));
      setMessage('Solar system added successfully.');
      await loadProperties();
    } catch (err) {
      setError(err.message);
    }
  };

  // --- Render ---
  return (
    <div className="page-shell">
      <Navbar />

      <main className="container properties-main">
        <header className="properties-header">
          <div>
            <h1>Properties &amp; Solar Systems</h1>
            <p>Register your sites, panels, batteries, and inverter ratings.</p>
          </div>
        </header>

        {error && <div className="auth-error">{error}</div>}
        {message && <div className="auth-info">{message}</div>}

        <div className="properties-grid" style={{ marginTop: 18 }}>
          {/* Left Column: Forms */}
          <div className="stack-form">
            <section className="panel-card">
              <h2>
                <Building2 size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Add Property
              </h2>
              <form className="stack-form" onSubmit={handleCreateProperty}>
                <div className="form-group">
                  <label htmlFor="prop-name">Property Name</label>
                  <input
                    id="prop-name"
                    className="form-input"
                    placeholder="e.g., Beirut Apartment"
                    value={propertyForm.name}
                    onChange={(e) =>
                      setPropertyForm((p) => ({ ...p, name: e.target.value }))
                    }
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="prop-type">Type</label>
                  <select
                    id="prop-type"
                    className="form-select"
                    value={propertyForm.propertyType}
                    onChange={(e) =>
                      setPropertyForm((p) => ({ ...p, propertyType: e.target.value }))
                    }
                  >
                    <option value="residential">Residential</option>
                    <option value="commercial">Commercial</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="prop-city">City</label>
                  <input
                    id="prop-city"
                    className="form-input"
                    placeholder="e.g., Sidon"
                    value={propertyForm.city}
                    onChange={(e) =>
                      setPropertyForm((p) => ({ ...p, city: e.target.value }))
                    }
                  />
                </div>

                <button type="submit" className="btn-primary">
                  <Plus size={16} /> Add Property
                </button>
              </form>
            </section>

            <section className="panel-card">
              <h2>
                <SunMedium size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Add Solar System
              </h2>
              <form className="stack-form" onSubmit={handleCreateSystem}>
                <div className="form-group">
                  <label htmlFor="sys-prop">Property</label>
                  <select
                    id="sys-prop"
                    className="form-select"
                    value={systemForm.propertyId}
                    onChange={(e) =>
                      setSystemForm((p) => ({ ...p, propertyId: e.target.value }))
                    }
                    required
                  >
                    <option value="">Select property...</option>
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="sys-name">System Name</label>
                  <input
                    id="sys-name"
                    className="form-input"
                    placeholder="e.g., Rooftop Array A"
                    value={systemForm.name}
                    onChange={(e) =>
                      setSystemForm((p) => ({ ...p, name: e.target.value }))
                    }
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="sys-kw">Solar Capacity (kW)</label>
                  <input
                    id="sys-kw"
                    type="number"
                    step="0.1"
                    className="form-input"
                    value={systemForm.installedCapacityKw}
                    onChange={(e) =>
                      setSystemForm((p) => ({ ...p, installedCapacityKw: e.target.value }))
                    }
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="sys-bat">Battery Capacity (kWh)</label>
                  <input
                    id="sys-bat"
                    type="number"
                    step="0.1"
                    className="form-input"
                    value={systemForm.batteryCapacityKwh}
                    onChange={(e) =>
                      setSystemForm((p) => ({ ...p, batteryCapacityKwh: e.target.value }))
                    }
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="btn-primary"
                  disabled={properties.length === 0}
                >
                  <Plus size={16} /> Add System
                </button>
              </form>
            </section>
          </div>

          {/* Right Column: Property List */}
          <section className="property-list">
            {loading && <p className="empty-state">Loading properties...</p>}
            {!loading && properties.length === 0 && (
              <div className="panel-card">
                <p className="empty-state">
                  No properties yet. Add your first property on the left.
                </p>
              </div>
            )}

            {properties.map((prop) => (
              <article key={prop.id} className="property-card">
                <div className="property-card-top">
                  <div>
                    <h3>{prop.name}</h3>
                    <div className="property-meta">
                      {prop.city ? `${prop.city}, ` : ''}
                      {prop.country || 'N/A'} • {prop.timezone}
                    </div>
                  </div>
                  <span className="type-badge">{prop.property_type}</span>
                </div>

                {prop.systems?.length > 0 ? (
                  <div className="systems-grid">
                    {prop.systems.map((sys) => (
                      <div key={sys.id} className="system-tile">
                        <h4>{sys.name}</h4>
                        <p>Solar: {sys.installed_capacity_kw} kW</p>
                        <p>Battery: {sys.battery_capacity_kwh ?? 0} kWh</p>
                        <p>Mode: {sys.data_source_mode}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="empty-state" style={{ padding: '8px 0 0' }}>
                    No solar systems attached yet.
                  </p>
                )}
              </article>
            ))}
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default PropertiesPage;