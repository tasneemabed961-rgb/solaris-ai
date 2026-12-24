// ============================================================================
// SOLARIS AI - Top Navigation Bar Component
// Provides brand identity, section navigation, and auth entry actions.
// ============================================================================

import { Link, NavLink } from 'react-router-dom';
import { Sun } from 'lucide-react';
import './Navbar.css';

function Navbar() {
  // --- Render ---
  return (
    <header className="navbar">
      <div className="container navbar-inner">
        {/* Brand Logo */}
        <Link to="/" className="navbar-brand">
          <span className="navbar-logo-icon" aria-hidden="true">
            <Sun size={20} />
          </span>
          <span>
            SOLARIS <em>AI</em>
          </span>
        </Link>

        {/* Primary Navigation Links */}
        <nav className="navbar-links" aria-label="Primary Navigation">
          <a href="#features" className="navbar-link">
            Features
          </a>
          <a href="#intelligence" className="navbar-link">
            Intelligence
          </a>
          <NavLink
            to="/dashboard"
            className={({ isActive }) =>
              isActive ? 'navbar-link active' : 'navbar-link'
            }
          >
            Dashboard
          </NavLink>
        </nav>

        {/* Auth Actions */}
        <div className="navbar-actions">
          <Link to="/login" className="btn-secondary navbar-btn-login">
            Sign In
          </Link>
          <Link to="/register" className="btn-primary navbar-btn-cta">
            Get Started
          </Link>
        </div>
      </div>
    </header>
  );
}

export default Navbar;