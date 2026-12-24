// ============================================================================
// SOLARIS AI - Footer Component
// Displays tagline, data transparency notice, and core navigation links.
// ============================================================================

import { Link } from 'react-router-dom';
import './Footer.css';

function Footer() {
  // --- Dynamic Year ---
  const currentYear = new Date().getFullYear();

  // --- Render ---
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-inner">
          {/* Brand & Transparency Note */}
          <div className="footer-brand">
            <div className="footer-title">SOLARIS AI</div>
            <div className="footer-tagline">
              Power Smarter. Save More. Stay Powered.
            </div>
            <p className="footer-disclaimer">
              Simulated and imported telemetry are explicitly labeled; battery
              health estimates do not replace certified hardware diagnostics.
            </p>
          </div>

          {/* Quick Links */}
          <div className="footer-links">
            <Link to="/" className="footer-link">
              Home
            </Link>
            <Link to="/dashboard" className="footer-link">
              Dashboard
            </Link>
            <Link to="/login" className="footer-link">
              Login
            </Link>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {currentYear} SOLARIS AI. All rights reserved.</span>
          <span>Intelligent Solar &amp; Home Power Management</span>
        </div>
      </div>
    </footer>
  );
}

export default Footer;