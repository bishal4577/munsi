import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authApi } from '../../services/api/authApi';
import { getErrorMessage } from '../../services/api/httpClient';
import './AuthViews.css';

export function VerifyEmailView() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const [status, setStatus] = useState(token ? 'verifying' : 'missing');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) return;
    authApi
      .verifyEmail({ token })
      .then(() => {
        setStatus('verified');
        setMessage('Your email address has been verified.');
      })
      .catch((err) => {
        setStatus('error');
        setMessage(getErrorMessage(err, 'Verification link is invalid or expired.'));
      });
  }, [token]);

  return (
    <main className="auth-page">
      <section className="auth-card fade-in">
        <h1>Email Verification</h1>
        <p className="auth-card__subtitle">
          {status === 'verifying' && 'Verifying your email address...'}
          {status === 'missing' && 'No verification token provided.'}
          {(status === 'verified' || status === 'error') && message}
        </p>
        <div className="auth-card__footer">
          <Link to="/login">Continue to Sign In</Link>
        </div>
      </section>
    </main>
  );
}
