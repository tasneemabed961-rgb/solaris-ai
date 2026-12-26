// ============================================================================
// SOLARIS AI - Home / Landing Page
// Features a crisp solar energy hero illustration, value proposition, and CTAs.
// ============================================================================

import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import './LandingPage.css';

function LandingPage() {
  // --- Render ---
  return (
    <div className="page-shell">
      <Navbar />

      <main className="landing-main">
        {/* Hero Section */}
        <section className="hero-section">
          <div className="container hero-grid">
            <div>
              <div className="hero-badge">
                Power Smarter. Save More. Stay Powered.
              </div>
              <h1 className="hero-title">
                Intelligent Solar Energy &amp; <span>Home Power</span> Management
              </h1>
              <p className="hero-subtitle">
                Monitor your solar production, battery reserves, and household
                appliances in one unified dark energy-tech platform. Simulate
                changes before you act and save more every month.
              </p>

              <div className="hero-actions">
                <Link to="/login" className="btn-primary">
                  Login to Workspace
                </Link>
                <Link to="/features" className="btn-secondary">
                  Explore Features &amp; AI
                </Link>
              </div>

              <div className="hero-metrics">
                <div className="hero-metric-item">
                  <strong>24h Engine</strong>
                  <span>Coherent Simulation</span>
                </div>
                <div className="hero-metric-item">
                  <strong>What-If Lab</strong>
                  <span>Runtime &amp; Cost Preview</span>
                </div>
                <div className="hero-metric-item">
                  <strong>RBAC</strong>
                  <span>User, Tech &amp; Admin</span>
                </div>
              </div>
            </div>

            {/* Hero Visual Card (Inline SVG illustration - zero broken image risk) */}
            <div className="hero-visual-card" aria-label="Solar home energy illustration">
              <svg
                className="hero-visual-image"
                viewBox="0 0 600 420"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <rect width="600" height="420" rx="16" fill="#07110d" />
                <circle cx="470" cy="95" r="56" fill="#f59e0b" fillOpacity="0.18" />
                <circle cx="470" cy="95" r="32" fill="#f59e0b" fillOpacity="0.85" />
                {/* Energy Rays */}
                <path
                  d="M445 130L330 205"
                  stroke="#f59e0b"
                  strokeWidth="2.5"
                  strokeDasharray="6 6"
                  strokeOpacity="0.7"
                />
                <path
                  d="M470 142L375 215"
                  stroke="#4ade80"
                  strokeWidth="2.5"
                  strokeDasharray="6 6"
                  strokeOpacity="0.7"
                />
                {/* Modern Solar Home */}
                <path d="M135 235L285 145L435 235V350H135V235Z" fill="#0f2018" stroke="#4ade80" strokeWidth="2.5" />
                {/* Roof Solar Panels */}
                <path d="M210 198L285 153L360 198L335 214L285 184L235 214L210 198Z" fill="#133827" stroke="#4ade80" strokeWidth="2" />
                {/* Windows */}
                <rect x="178" y="265" width="58" height="48" rx="6" fill="#163024" stroke="#4ade80" strokeOpacity="0.55" />
                <rect x="334" y="265" width="58" height="48" rx="6" fill="#163024" stroke="#4ade80" strokeOpacity="0.55" />
                {/* Door & Battery Indicator */}
                <rect x="262" y="275" width="46" height="75" rx="6" fill="#0a1711" stroke="#4ade80" strokeWidth="2" />
                <rect x="468" y="245" width="66" height="105" rx="10" fill="#0e1a14" stroke="#4ade80" strokeWidth="2.5" />
                <rect x="480" y="268" width="42" height="68" rx="5" fill="#4ade80" fillOpacity="0.22" />
                <rect x="480" y="292" width="42" height="44" rx="5" fill="#4ade80" />
                <path d="M435 300H468" stroke="#4ade80" strokeWidth="3" />
                {/* Ground */}
                <path d="M45 352H555" stroke="rgba(74,222,128,0.28)" strokeWidth="2" />
                {/* Subtle HUD Badge */}
                <rect x="52" y="48" width="168" height="58" rx="10" fill="#0e1a14" stroke="rgba(74,222,128,0.35)" />
                <text x="72" y="72" fill="#94a39b" fontSize="12" fontFamily="sans-serif">
                  LIVE FLOW CONCEPT
                </text>
                <text x="72" y="94" fill="#4ade80" fontSize="18" fontWeight="700" fontFamily="sans-serif">
                  Solar → Battery → Home
                </text>
              </svg>
              <div className="hero-visual-caption">
                <div>Residential &amp; Commercial Solar Systems</div>
                <span>SOLARIS AI</span>
              </div>
            </div>
          </div>
        </section>

        {/* Quick Overview Cards */}
        <section className="section-block">
          <div className="container">
            <div className="section-header">
              <h2>Everything in One Smart Energy Workspace</h2>
              <p>
                Explore the full platform capabilities or jump straight to your
                dashboard after signing in.
              </p>
            </div>

            <div className="highlights-grid">
              <article className="highlight-card">
                <h3>Clear Monitoring</h3>
                <p>
                  Track solar kW, household load, battery SOC, and reserve
                  duration with transparent timestamps.
                </p>
              </article>
              <article className="highlight-card">
                <h3>Intelligent Decisions</h3>
                <p>
                  Detect anomalies, schedule flexible appliances, and query the
                  DB-grounded AI advisor.
                </p>
              </article>
              <article className="highlight-card">
                <h3>Tariff &amp; Cost Control</h3>
                <p>
                  Configure grid and generator rates to estimate real avoided
                  electricity costs and CAPEX payback.
                </p>
              </article>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

export default LandingPage;