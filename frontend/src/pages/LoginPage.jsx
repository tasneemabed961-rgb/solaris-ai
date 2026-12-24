// ============================================================================
// SOLARIS AI - Login Page
// Authenticates users against /api/auth/login and stores JWT session data.
// ============================================================================

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { apiRequest } from '../services/api';
import './AuthPages.css';

function LoginPage() {
  const navigate = useNavigate();

  // --- Form State ---
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // --- Handlers ---
  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (error) setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!formData.email.trim() || !formData.password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: {
          email: formData.email,
          password: formData.password,
        },
      });

      localStorage.setItem('solaris_token', data.token);
      localStorage.setItem('solaris_user', JSON.stringify(data.user));
      navigate(data.user.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- Render ---
  return (
    <div className="page-shell">
      <Navbar />

      <main className="auth-main">
        <section className="auth-card" aria-labelledby="login-heading">
          <div className="auth-header">
            <div className="auth-badge" aria-hidden="true">
              <LogIn size={22} />
            </div>
            <h1 id="login-heading">Welcome Back</h1>
            <p>Sign in to monitor and optimize your solar energy systems.</p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {error && (
              <div className="auth-error" role="alert">
                {error}
              </div>
            )}

            <div className="form-group">
              <label htmlFor="login-email">Email Address</label>
              <input
                id="login-email"
                name="email"
                type="email"
                className="form-input"
                placeholder="you@example.com"
                value={formData.email}
                onChange={handleChange}
                autoComplete="email"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                name="password"
                type="password"
                className="form-input"
                placeholder="Enter your password"
                value={formData.password}
                onChange={handleChange}
                autoComplete="current-password"
                required
              />
            </div>

            <button
              type="submit"
              className="btn-primary auth-submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <p className="auth-footer">
            Don&apos;t have an account? <Link to="/register">Create one</Link>
          </p>
        </section>
      </main>

      <Footer />
    </div>
  );
}

export default LoginPage;