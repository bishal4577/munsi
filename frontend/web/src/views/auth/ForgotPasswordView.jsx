import { useState } from 'react';
import { Link } from 'react-router-dom';
import { authApi } from '../../services/api/authApi';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../services/api/httpClient';
import { Button } from '../../components/common/Button';
import './AuthViews.css';

export function ForgotPasswordView() {
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await authApi.forgotPassword({ email });
      setSent(true);
      showToast('If that email exists, a reset link has been sent.');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card fade-in">
        <h1>Forgot password</h1>
        <p className="auth-card__subtitle">Enter your email to receive a password reset link.</p>
        {sent ? (
          <p style={{ color: 'var(--text-secondary)' }}>
            Check your inbox for password reset instructions.
          </p>
        ) : (
          <form className="form-grid" onSubmit={handleSubmit}>
            <div className="form-field">
              <label htmlFor="fp-email">Email</label>
              <input
                id="fp-email"
                type="email"
                className="form-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <Button type="submit" loading={submitting}>
              Send Reset Link
            </Button>
          </form>
        )}
        <div className="auth-card__footer">
          <Link to="/login">Back to sign in</Link>
        </div>
      </section>
    </main>
  );
}
