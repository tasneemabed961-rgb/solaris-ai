// ============================================================================
// SOLARIS AI - Intelligence, Schedules, Anomalies & AI Advisor Page
// ============================================================================

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CalendarClock, CloudSun, Send, Sparkles } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { apiRequest } from '../services/api';
import './AuthPages.css';
import './PropertiesPage.css';

function AdvisorPage() {
  const token = localStorage.getItem('solaris_token');
  const navigate = useNavigate();

  // --- State ---
  const [systems, setSystems] = useState([]);
  const [selectedSystemId, setSelectedSystemId] = useState('');
  const [insights, setInsights] = useState({ anomalies: [], schedules: [] });
  const [loadingSystems, setLoadingSystems] = useState(true);
  const [loadingInsights, setLoadingInsights] = useState(false);
  const [question, setQuestion] = useState('When is the best time to run my flexible appliances?');
  const [messages, setMessages] = useState([]);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!token) {
      setError('Please sign in to access AI Energy Advisor.');
      setLoadingSystems(false);
      return;
    }

    let cancelled = false;

    const loadSystems = async () => {
      setLoadingSystems(true);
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
            setError(techErr.message || 'Unable to load systems for advisor.');
            setLoadingSystems(false);
          }
          return;
        }
      }

      if (cancelled) return;
      setSystems(flat);
      if (flat.length > 0) {
        setSelectedSystemId(String(flat[0].id));
      } else {
        setError('No solar systems available for advisor.');
      }
      setLoadingSystems(false);
    };

    loadSystems();

    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    if (!selectedSystemId || !token) return;

    let cancelled = false;
    setLoadingInsights(true);
    setError('');

    apiRequest(`/intelligence/${selectedSystemId}/insights`, { token })
      .then((data) => {
        if (cancelled) return;
        setInsights({
          anomalies: data.anomalies || [],
          schedules: data.schedules || [],
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message || 'Failed to load advisor insights.');
      })
      .finally(() => {
        if (!cancelled) setLoadingInsights(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedSystemId, token]);

  const handleAsk = async (event) => {
    event.preventDefault();
    if (!selectedSystemId || !question.trim()) return;

    const currentQ = question.trim();
    setMessages((prev) => [...prev, { role: 'user', text: currentQ }]);
    setQuestion('');
    setSending(true);
    setError('');

    try {
      const data = await apiRequest(`/intelligence/${selectedSystemId}/advisor`, {
        method: 'POST',
        token,
        body: { question: currentQ },
      });
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: data.answer, source: data.source },
      ]);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="page-shell">
      <Navbar />

      <main className="container properties-main">
        <header className="properties-header">
          <div>
            <h1>AI Energy Advisor &amp; Optimizer</h1>
            <p>Grounded answers, flexible schedules, and statistical anomaly flags.</p>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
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
            <button
              type="button"
              className="btn-secondary"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              onClick={() => navigate('/weather')}
            >
              <CloudSun size={16} /> Weather Forecast
            </button>
          </div>
        </header>

        {error && <div className="auth-error">{error}</div>}

        <div className="properties-grid" style={{ marginTop: 18 }}>
          {/* Left: Advisor Chat */}
          <section className="panel-card">
            <h2>
              <Sparkles size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Ask SOLARIS AI
            </h2>

            <div className="stack-form" style={{ marginBottom: 16, maxHeight: 340, overflowY: 'auto' }}>
              {messages.length === 0 && (
                <p className="empty-state">
                  Ask about battery duration, solar totals, or appliance scheduling.
                </p>
              )}
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className="system-tile"
                  style={{
                    borderColor:
                      m.role === 'user' ? 'var(--border-focus)' : 'var(--border-subtle)',
                  }}
                >
                  <strong style={{ fontSize: '0.82rem', color: 'var(--accent-green)' }}>
                    {m.role === 'user' ? 'You' : `SOLARIS AI (${m.source})`}
                  </strong>
                  <p style={{ marginTop: 4, color: 'var(--text-primary)' }}>{m.text}</p>
                </div>
              ))}
            </div>

            <form className="stack-form" onSubmit={handleAsk}>
              <input
                className="form-input"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask a question based on your energy logs..."
                required
              />
              <button
                type="submit"
                className="btn-primary"
                disabled={!selectedSystemId || sending || loadingSystems}
              >
                <Send size={16} /> {sending ? 'Thinking...' : 'Ask Advisor'}
              </button>
            </form>
          </section>

          {/* Right: Schedules & Anomalies */}
          <section className="property-list">
            <article className="property-card">
              <h2>
                <CalendarClock size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Smart Schedule Recommendations
              </h2>
              {loadingInsights ? (
                <p className="empty-state">Loading schedules...</p>
              ) : insights.schedules.length === 0 ? (
                <p className="empty-state">No flexible appliances configured yet.</p>
              ) : (
                <div className="systems-grid">
                  {insights.schedules.map((s) => (
                    <div key={s.appliance_id} className="system-tile">
                      <h4>{s.appliance_name}</h4>
                      <p>Window: {s.recommended_window}</p>
                      <p>{s.explanation}</p>
                    </div>
                  ))}
                </div>
              )}
            </article>

            <article className="property-card">
              <h2>
                <AlertTriangle size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Anomaly Detection
              </h2>
              {loadingInsights ? (
                <p className="empty-state">Checking recent energy logs...</p>
              ) : insights.anomalies.length === 0 ? (
                <p className="empty-state">No unusual readings detected in recent logs.</p>
              ) : (
                <div className="stack-form" style={{ marginTop: 12 }}>
                  {insights.anomalies.map((a, idx) => (
                    <div key={idx} className="system-tile">
                      <div className="property-card-top" style={{ marginBottom: 6 }}>
                        <strong>{a.metric_name}</strong>
                        <span className="type-badge">{a.severity}</span>
                      </div>
                      <p>{a.message}</p>
                      <p>
                        Observed: {a.observed_value} | Expected: {a.expected_value}
                      </p>
                      <p>{a.investigation_hint}</p>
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

export default AdvisorPage;