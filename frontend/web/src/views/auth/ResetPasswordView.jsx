import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authApi } from '../../services/api/authApi';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../services/api/httpClient';
import { Button } from '../../components/common/Button';
import './AuthViews.css';

export function ResetPasswordView() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [token, setToken] = useState(params.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await authApi.resetPassword({ token, newPassword });
      showToast('Password reset successfully. Please sign in.');
      navigate('/login');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card fade-in">
        <h1>Reset password</h1>
        <p className="auth-card__subtitle">Choose a new password for your Munsi account.</p>
        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="rp-token">Reset Token</label>
            <input
              id="rp-token"
              type="text"
              className="form-input"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              required
            />
          </div>
          <div className="form-field">
            <label htmlFor="rp-password">New Password</label>
            <input
              id="rp-password"
              type="password"
              className="form-input"
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </div>
          <Button type="submit" loading={submitting}>
            Reset Password
          </Button>
        </form>
        <div className="auth-card__footer">
          <Link to="/login">Back to sign in</Link>
        </div>
      </section>
    </main>
  );
}
