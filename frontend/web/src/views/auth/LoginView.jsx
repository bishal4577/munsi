import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../services/api/httpClient';
import { Button } from '../../components/common/Button';
import './AuthViews.css';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
  mfaCode: z.string().trim().optional(),
});

export function LoginView() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: '', password: '', mfaCode: '' });
  const [mfaRequired, setMfaRequired] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const parsed = loginSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        email: parsed.data.email,
        password: parsed.data.password,
        ...(mfaRequired && parsed.data.mfaCode ? { mfaCode: parsed.data.mfaCode } : {}),
      };
      await login(payload);
      showToast('Signed in to Munsi');
      navigate('/dashboard');
    } catch (err) {
      if (err?.response?.data?.code === 'MFA_REQUIRED') {
        setMfaRequired(true);
        setError('Enter your 6-digit authenticator code or recovery code');
      } else {
        setError(getErrorMessage(err, 'Unable to sign in'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card fade-in">
        <div className="auth-card__brand">
          <div className="auth-card__logo">M</div>
          <strong>Munsi</strong>
        </div>
        <h1>Sign in</h1>
        <p className="auth-card__subtitle">Manage your personal finances with clarity.</p>

        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              type="email"
              className="form-input"
              autoComplete="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              type="password"
              className="form-input"
              autoComplete="current-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
          </div>

          {mfaRequired && (
            <div className="form-field">
              <label htmlFor="login-mfa">Authenticator or Recovery Code</label>
              <input
                id="login-mfa"
                type="text"
                className="form-input"
                autoComplete="one-time-code"
                placeholder="123456 or XXXX-XXXX"
                value={form.mfaCode}
                onChange={(e) => setForm({ ...form, mfaCode: e.target.value })}
                required
              />
            </div>
          )}

          {error && <p className="form-error">{error}</p>}

          <Button type="submit" loading={submitting}>
            Sign In
          </Button>
        </form>

        <div className="auth-card__footer">
          <p>
            <Link to="/forgot-password">Forgot password?</Link>
          </p>
          <p style={{ marginTop: '0.5rem' }}>
            New to Munsi? <Link to="/register">Create an account</Link>
          </p>
        </div>
      </section>
    </main>
  );
}
