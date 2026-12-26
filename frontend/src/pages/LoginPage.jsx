// ============================================================================
// SOLARIS AI - Login Page
// Authenticates users via /api/auth/login and redirects by RBAC role:
//   - admin      -> /admin
//   - technician -> /technician
//   - user       -> /dashboard
// ============================================================================

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Mail } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { apiRequest } from '../services/api';
import './AuthPages.css';

function LoginPage() {
  const navigate = useNavigate();

  // --- Form State ---
  const [form, setForm] = useState({
    email: '',
    password: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // --- Submit Handler ---
  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: {
          email: form.email.trim(),
          password: form.password,
        },
      });

      localStorage.setItem('solaris_token', data.token);
      localStorage.setItem('solaris_user', JSON.stringify(data.user));

      const role = data.user?.role || 'user';
      const nextPath =
        role === 'admin'
          ? '/admin'
          : role === 'technician'
            ? '/technician'
            : '/dashboard';

      navigate(nextPath, { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to sign in. Please verify your credentials.');
    } finally {
      setLoading(false);
    }
  };

  // --- Render ---
  return (
    <div className="page-shell">
      <Navbar />

      <main className="auth-main">
        <section className="auth-card">
          <div className="auth-header">
            <h1>Welcome Back</h1>
            <p>Sign in to access your SOLARIS AI workspace.</p>
          </div>

          {error && <div className="auth-error">{error}</div>}

          <form className="stack-form" onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="login-email">Email Address</label>
              <div className="input-icon-wrap">
                <Mail size={17} />
                <input
                  id="login-email"
                  type="email"
                  className="form-input"
                  placeholder="name@example.com"
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="login-password">Password</label>
              <div className="input-icon-wrap">
                <Lock size={17} />
                <input
                  id="login-password"
                  type="password"
                  className="form-input"
                  placeholder="Enter your password"
                  value={form.password}
                  onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                  autoComplete="current-password"
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn-primary auth-submit" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p className="auth-footer-text">
            Don&apos;t have an account? <Link to="/register">Create one</Link>
          </p>
        </section>
      </main>

      <Footer />
    </div>
  );
}

export default LoginPage;