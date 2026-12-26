// ============================================================================
// SOLARIS AI - Frequently Asked Questions (FAQ) Page
// Interactive accordion answering common user questions about the platform.
// ============================================================================

import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import './LandingPage.css';
import './FaqPage.css';

const FAQ_ITEMS = [
  {
    q: 'Do I need physical solar hardware to use SOLARIS AI?',
    a: 'No. SOLARIS AI supports a realistic 24-hour Simulation Mode out of the box so you can test dashboards, battery calculations, scheduling, and What-If scenarios without hardware. Simulated logs are always clearly labeled.',
  },
  {
    q: 'How does the What-If Energy Simulator calculate battery duration?',
    a: 'It uses the same centralized EnergyCalculationService that powers the dashboard. Usable energy above your configured minimum SOC is divided by the effective load while factoring in battery discharge efficiency.',
  },
  {
    q: 'Can I configure local electricity and generator rates (e.g., Lebanon)?',
    a: 'Yes. The Tariffs page lets you set custom grid rates, generator rates per kWh, monthly subscription fees, annual OPEX estimates, and system CAPEX in your chosen currency.',
  },
  {
    q: 'How does the AI Energy Advisor stay accurate?',
    a: 'Every answer is grounded in your real database telemetry (solar kW, load kW, battery SOC, appliances, and anomalies). If no external LLM API key is configured on the server, a deterministic rule-based fallback responds transparently.',
  },
  {
    q: 'What is the difference between kW and kWh in the dashboard?',
    a: 'kW measures instantaneous power (how fast energy is produced or consumed right now). kWh measures total energy accumulated over time (such as your 24-hour solar generation or consumption).',
  },
  {
    q: 'Who can access the Admin dashboard?',
    a: 'Only accounts with the admin role enforced on the backend via JWT and RBAC middleware. Standard users and technicians cannot self-assign admin privileges during registration.',
  },
];

function FaqPage() {
  const [openIndex, setOpenIndex] = useState(0);

  const toggleItem = (index) => {
    setOpenIndex((prev) => (prev === index ? -1 : index));
  };

  return (
    <div className="page-shell">
      <Navbar />

      <main className="landing-main section-block">
        <div className="container">
          <div className="section-header">
            <h2>Frequently Asked Questions</h2>
            <p>
              Quick answers about SOLARIS AI monitoring, simulations, pricing,
              and account roles.
            </p>
          </div>

          <div className="faq-list">
            {FAQ_ITEMS.map((item, index) => {
              const isOpen = openIndex === index;
              return (
                <div key={item.q} className={`faq-item ${isOpen ? 'open' : ''}`}>
                  <button
                    type="button"
                    className="faq-question"
                    onClick={() => toggleItem(index)}
                    aria-expanded={isOpen}
                  >
                    <span>{item.q}</span>
                    {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </button>
                  {isOpen && <div className="faq-answer">{item.a}</div>}
                </div>
              );
            })}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default FaqPage;