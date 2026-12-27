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
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) {
      setError('Please sign in to view solar weather forecasts.');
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

  useEffect(() => {
    if (!selectedSystemId) return;
    apiRequest(`/intelligence/${selectedSystemId}/insights`, { token })
      .then((data) => setWeather(data.weather || null))
      .catch((err) => setError(err.message));
  }, [selectedSystemId]);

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
        {!weather && !error && (
          <p className="empty-state">Loading weather forecast...</p>
        )}
      </main>
      <Footer />
    </div>
  );
}

export default WeatherPage;