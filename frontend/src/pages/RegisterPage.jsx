// ============================================================================
// SOLARIS AI - Registration Page
// Allows new users to register with an explicit role selection (Homeowner / Technician).
// Note: Admin accounts must be provisioned on the backend, never self-assigned.
// ============================================================================

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import './AuthPages.css';

function RegisterPage() {
  const navigate = useNavigate();

  // --- Form State ---
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    role: 'user',
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // --- Handlers ---
  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (error) setError('');
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!formData.fullName.trim() || !formData.email.trim()) {
      setError('Full name and email address are required.');
      return;
    }

    if (formData.password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);

    // Temporary navigation placeholder until /api/auth/register is connected
    setTimeout(() => {
      setIsSubmitting(false);
      navigate('/login');
    }, 300);
  };

  // --- Render ---
  return (
    <div className="page-shell">
      <Navbar />

      <main className="auth-main">
        <section className="auth-card" aria-labelledby="register-heading">
          <div className="auth-header">
            <div className="auth-badge" aria-hidden="true">
              <UserPlus size={22} />
            </div>
            <h1 id="register-heading">Create Account</h1>
            <p>Set up your SOLARIS AI workspace in under a minute.</p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {error && (
              <div className="auth-error" role="alert">
                {error}
              </div>
            )}

            <div className="form-group">
              <label htmlFor="register-name">Full Name</label>
              <input
                id="register-name"
                name="fullName"
                type="text"
                className="form-input"
                placeholder="Enter your full name"
                value={formData.fullName}
                onChange={handleChange}
                autoComplete="name"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="register-email">Email Address</label>
              <input
                id="register-email"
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
              <label htmlFor="register-role">Account Type</label>
              <select
                id="register-role"
                name="role"
                className="form-select"
                value={formData.role}
                onChange={handleChange}
              >
                <option value="user">Homeowner / Property Owner</option>
                <option value="technician">Solar Technician</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="register-password">Password</label>
              <input
                id="register-password"
                name="password"
                type="password"
                className="form-input"
                placeholder="Minimum 8 characters"
                value={formData.password}
                onChange={handleChange}
                autoComplete="new-password"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="register-confirm">Confirm Password</label>
              <input
                id="register-confirm"
                name="confirmPassword"
                type="password"
                className="form-input"
                placeholder="Re-enter your password"
                value={formData.confirmPassword}
                onChange={handleChange}
                autoComplete="new-password"
                required
              />
            </div>

            <button
              type="submit"
              className="btn-primary auth-submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>

          <p className="auth-footer">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </section>
      </main>

      <Footer />
    </div>
  );
}

export default RegisterPage;