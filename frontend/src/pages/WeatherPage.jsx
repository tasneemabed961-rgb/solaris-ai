// ============================================================================
// SOLARIS AI - Dedicated Solar Weather Page
// Loads monitored systems for both standard users and technicians.
// ============================================================================

import { useEffect, useState } from 'react';
import { CloudSun } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import WeatherForecastCard from '../components/WeatherForecastCard';
import { apiRequest } from '../services/api';
import './AuthPages.css';
import './PropertiesPage.css';

function WeatherPage() {
  const token = localStorage.getItem('solaris_token');
  const [systems, setSystems] = useState([]);
  const [selectedSystemId, setSelectedSystemId] = useState('');
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) {
      setError('Please sign in to view solar weather forecasts.');
      setLoading(false);
      return;
    }

    let cancelled = false;

    const loadSystems = async () => {
      setLoading(true);
      setError('');
      let flat = [];

      try {
        const data = await apiRequest('/properties', { token });
        for (const prop of data.properties || []) {
          for (const sys of prop.systems || []) {
            flat.push({ ...sys, propertyName: prop.name });
          }
        }
      } catch {
        flat = [];
      }

      if (flat.length === 0) {
        try {
          const techRes = await apiRequest('/technician/systems', { token });
          flat = (techRes.systems || []).map((sys) => ({
            ...sys,
            propertyName: sys.property_name || 'System',
          }));
        } catch (techErr) {
          if (!cancelled) {
            setError(techErr.message || 'Unable to load systems for weather forecast.');
            setLoading(false);
          }
          return;
        }
      }

      if (cancelled) return;
      setSystems(flat);
      if (flat.length > 0) {
        setSelectedSystemId(String(flat[0].id));
      } else {
        setLoading(false);
      }
    };

    loadSystems();

    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    if (!selectedSystemId || !token) return;

    let cancelled = false;
    setLoading(true);
    setError('');

    apiRequest(`/intelligence/${selectedSystemId}/insights`, { token })
      .then((data) => {
        if (cancelled) return;
        setWeather(data.weather || null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message || 'Failed to load weather forecast.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedSystemId, token]);

  return (
    <div className="page-shell">
      <Navbar />
      <main className="container properties-main">
        <header className="properties-header">
          <div>
            <h1>
              <CloudSun size={22} style={{ verticalAlign: 'middle', marginRight: 8 }} />
              Solar Weather Forecast
            </h1>
            <p>Dedicated solar irradiance and cloud forecast for your selected system.</p>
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
        <WeatherForecastCard weather={weather} />
        {loading && !error && (
          <p className="empty-state">Loading weather forecast...</p>
        )}
        {!loading && !error && !weather && (
          <p className="empty-state">No solar systems available for weather forecast.</p>
        )}
      </main>
      <Footer />
    </div>
  );
}

export default WeatherPage;