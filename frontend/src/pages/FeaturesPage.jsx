// ============================================================================
// SOLARIS AI - Dedicated Features & Intelligence Page
// Groups platform capabilities and AI modules in one clean destination.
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

const FEATURES = [
  {
    icon: Activity,
    title: 'Telemetry & 24h Simulation',
    description:
      'Generate coherent hourly solar, load, battery, and grid logs with explicit data-source labeling.',
  },
  {
    icon: BatteryCharging,
    title: 'Battery Intelligence',
    description:
      'Calculate usable energy above minimum SOC and estimate backup duration with charge/discharge efficiency.',
  },
  {
    icon: CalendarClock,
    title: 'Smart Appliance Optimizer',
    description:
      'Prioritize essential, important, and optional appliances and shift flexible loads to midday solar peaks.',
  },
  {
    icon: Sliders,
    title: 'What-If Energy Simulator',
    description:
      'Compare battery runtime, energy difference, and cost impact before turning on heavy loads.',
  },
  {
    icon: ShieldCheck,
    title: 'Anomaly Detection',
    description:
      'Spot sudden load spikes, low SOC risks, or unexpected daytime solar drops with clear investigation hints.',
  },
  {
    icon: Sparkles,
    title: 'AI Energy Advisor',
    description:
      'Answers questions strictly using real stored telemetry, with a deterministic rule-engine fallback.',
  },
];

function FeaturesPage() {
  return (
    <div className="page-shell">
      <Navbar />

      <main className="landing-main section-block">
        <div className="container">
          <div className="section-header">
            <h2>Features &amp; Intelligence</h2>
            <p>
              Every module in SOLARIS AI turns raw energy measurements into
              explainable predictions, schedules, and financial insights.
            </p>
          </div>

          <div className="highlights-grid">
            {FEATURES.map((item) => {
              const Icon = item.icon;
              return (
                <article key={item.title} className="highlight-card">
                  <div style={{ color: 'var(--accent-green)', marginBottom: 12 }}>
                    <Icon size={24} />
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </article>
              );
            })}
          </div>

          <div style={{ marginTop: 36 }}>
            <Link to="/login" className="btn-primary">
              Login to Try SOLARIS AI
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default FeaturesPage;