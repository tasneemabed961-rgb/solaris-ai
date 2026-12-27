// ============================================================================
// SOLARIS AI - Top Navigation Bar Component
// ============================================================================

import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Sun } from 'lucide-react';
import './Navbar.css';

function Navbar() {
  const navigate = useNavigate();

  const token = localStorage.getItem('solaris_token');
  const user = JSON.parse(localStorage.getItem('solaris_user') || 'null');
  const isAuthenticated = Boolean(token);
  const role = user?.role || 'user';

  const handleLogout = () => {
    localStorage.removeItem('solaris_token');
    localStorage.removeItem('solaris_user');
    navigate('/');
  };

  const brandTarget = !isAuthenticated
    ? '/'
    : role === 'admin'
      ? '/admin'
      : role === 'technician'
        ? '/technician'
        : '/dashboard';

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to={brandTarget} className="navbar-brand">
          <span className="navbar-logo-icon" aria-hidden="true">
            <Sun size={20} />
          </span>
          <span>
            SOLARIS <em>AI</em>
          </span>
        </Link>

        <nav className="navbar-links" aria-label="Primary Navigation">
          {!isAuthenticated ? (
            <>
              <NavLink to="/" end className={({ isActive }) => (isActive ? 'navbar-link active' : 'navbar-link')}>
                Home
              </NavLink>
              <NavLink to="/features" className={({ isActive }) => (isActive ? 'navbar-link active' : 'navbar-link')}>
                Features
              </NavLink>
              <NavLink to="/faq" className={({ isActive }) => (isActive ? 'navbar-link active' : 'navbar-link')}>
                FAQ
              </NavLink>
              <NavLink to="/dashboard" className={({ isActive }) => (isActive ? 'navbar-link active' : 'navbar-link')}>
                Dashboard
              </NavLink>
            </>
          ) : role === 'admin' ? (
            <NavLink to="/admin" className={({ isActive }) => (isActive ? 'navbar-link active' : 'navbar-link')}>
              Admin Panel
            </NavLink>
          ) : role === 'technician' ? (
            <>
              <NavLink to="/technician" className={({ isActive }) => (isActive ? 'navbar-link active' : 'navbar-link')}>
                Technician
              </NavLink>
              <NavLink to="/advisor" className={({ isActive }) => (isActive ? 'navbar-link active' : 'navbar-link')}>
                Advisor
              </NavLink>
              <NavLink to="/weather" className={({ isActive }) => (isActive ? 'navbar-link active' : 'navbar-link')}>
                Weather
              </NavLink>
              <NavLink to="/faq" className={({ isActive }) => (isActive ? 'navbar-link active' : 'navbar-link')}>
                FAQ
              </NavLink>
            </>
          ) : (
            <>
              <NavLink to="/dashboard" className={({ isActive }) => (isActive ? 'navbar-link active' : 'navbar-link')}>
                Dashboard
              </NavLink>
              <NavLink to="/properties" className={({ isActive }) => (isActive ? 'navbar-link active' : 'navbar-link')}>
                Properties
              </NavLink>
              <NavLink to="/appliances" className={({ isActive }) => (isActive ? 'navbar-link active' : 'navbar-link')}>
                Appliances
              </NavLink>
              <NavLink to="/simulator" className={({ isActive }) => (isActive ? 'navbar-link active' : 'navbar-link')}>
                Simulator
              </NavLink>
              <NavLink to="/advisor" className={({ isActive }) => (isActive ? 'navbar-link active' : 'navbar-link')}>
                Advisor
              </NavLink>
              <NavLink to="/weather" className={({ isActive }) => (isActive ? 'navbar-link active' : 'navbar-link')}>
                Weather
              </NavLink>
              <NavLink to="/faq" className={({ isActive }) => (isActive ? 'navbar-link active' : 'navbar-link')}>
                FAQ
              </NavLink>
            </>
          )}
        </nav>

        <div className="navbar-actions">
          {!isAuthenticated ? (
            <Link to="/login" className="btn-primary navbar-btn">
              Login
            </Link>
          ) : (
            <button type="button" onClick={handleLogout} className="navbar-btn-logout">
              <LogOut size={16} />
              Logout
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

export default Navbar;