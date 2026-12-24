// ============================================================================
// SOLARIS AI - Landing Page
// Introduces the platform value proposition, core capabilities, and auth CTAs.
// ============================================================================

import { Link } from 'react-router-dom';
import {
  Activity,
  BatteryCharging,
  CalendarClock,
  ShieldCheck,
  Sliders,
  Sparkles,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import './LandingPage.css';

// --- Static Preview Bar Heights (Illustrative UI sample only) ---
const SAMPLE_BAR_HEIGHTS = [38, 56, 74, 96, 84, 62, 48, 34];

// --- Core Platform Pillars ---
const CORE_FEATURES = [
  {
    icon: Activity,
    title: 'Live Monitoring & Digital Twin',
    description:
      'Track solar production, battery flow, inverter status, and grid or generator usage with clear timestamps.',
  },
  {
    icon: BatteryCharging,
    title: 'Battery Intelligence',
    description:
      'Estimate backup duration and minimum SOC depletion using time-step energy balance rather than static guesses.',
  },
  {
    icon: CalendarClock,
    title: 'Smart Appliance Optimizer',
    description:
      'Schedule flexible loads around solar forecasts and priority tiers with transparent explanations.',
  },
  {
    icon: Sliders,
    title: 'What-If Energy Simulator',
    description:
      'Compare battery runtime, load shifts, and financial impact before turning on heavy appliances.',
  },
  {
    icon: ShieldCheck,
    title: 'Anomaly & Health Signals',
    description:
      'Flag unusual load spikes, production drops, and maintenance checks without claiming unverified faults.',
  },
  {
    icon: Sparkles,
    title: 'DB-Grounded AI Advisor',
    description:
      'Ask questions against real stored telemetry and calculation outputs, backed by a deterministic fallback.',
  },
];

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
                SOLARIS AI turns raw solar, battery, and household load readings
                into forecasts, appliance schedules, scenario simulations, and
                tariff-aware savings analytics.
              </p>

              <div className="hero-actions">
                <Link to="/register" className="btn-primary">
                  Create Free Account
                </Link>
                <Link to="/dashboard" className="btn-secondary">
                  Explore Dashboard
                </Link>
              </div>

              <div className="hero-metrics">
                <div className="hero-metric-item">
                  <strong>3 Modes</strong>
                  <span>Simulation, CSV &amp; Hardware</span>
                </div>
                <div className="hero-metric-item">
                  <strong>RBAC</strong>
                  <span>User, Admin &amp; Technician</span>
                </div>
                <div className="hero-metric-item">
                  <strong>Multi-Site</strong>
                  <span>Properties &amp; Solar Systems</span>
                </div>
              </div>
            </div>

            {/* Illustrative Telemetry Preview */}
            <aside className="preview-card" aria-label="Illustrative Preview">
              <div className="preview-header">
                <span className="preview-title">SOLARIS Telemetry Preview</span>
                <span className="preview-tag">Simulation Preview</span>
              </div>

              <div className="preview-kpis">
                <div className="preview-kpi">
                  <span>Solar Output</span>
                  <strong>4.2 kW</strong>
                </div>
                <div className="preview-kpi">
                  <span>Battery SOC</span>
                  <strong>82%</strong>
                </div>
              </div>

              <div className="preview-bars" aria-hidden="true">
                {SAMPLE_BAR_HEIGHTS.map((height, index) => (
                  <div
                    key={index}
                    className="preview-bar"
                    style={{ height: `${height}%` }}
                  />
                ))}
              </div>

              <p className="preview-note">
                Illustrative UI layout only. Live readings and database charts
                appear after connecting a property or simulation run.
              </p>
            </aside>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="section-block">
          <div className="container">
            <div className="section-header">
              <h2>Built for Real Energy Decisions</h2>
              <p>
                Designed for residential homes and small commercial sites with
                configurable tariffs, including local generator and grid pricing.
              </p>
            </div>

            <div className="features-grid">
              {CORE_FEATURES.map((item) => {
                const IconComponent = item.icon;
                return (
                  <article key={item.title} className="feature-card">
                    <div className="feature-icon" aria-hidden="true">
                      <IconComponent size={20} />
                    </div>
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Intelligence & CTA Section */}
        <section id="intelligence" className="section-block">
          <div className="container">
            <div className="cta-banner">
              <div>
                <h2>Ready to simulate your solar setup?</h2>
                <p>
                  Start with realistic energy logs, test What-If loads, and
                  export PDF or Excel reports.
                </p>
              </div>
              <Link to="/login" className="btn-primary">
                Sign In to Workspace
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

export default LandingPage;