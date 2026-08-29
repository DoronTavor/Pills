import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';

export default function Login() {
  const { signIn } = useAuth();
  const [config, setConfig] = useState(null);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const googleButton = useRef(null);

  useEffect(() => {
    api('/auth/config').then(setConfig).catch(() => setError('Cannot reach the server'));
  }, []);

  useEffect(() => {
    if (!config?.googleClientId || !googleButton.current) return;

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => {
      window.google.accounts.id.initialize({
        client_id: config.googleClientId,
        callback: async ({ credential }) => {
          try {
            signIn(await api('/auth/google', { method: 'POST', body: { credential } }));
          } catch (err) {
            setError(err.message);
          }
        },
      });
      window.google.accounts.id.renderButton(googleButton.current, {
        theme: 'outline',
        size: 'large',
        width: 280,
      });
    };
    document.body.appendChild(script);
    return () => script.remove();
  }, [config, signIn]);

  const devLogin = async (event) => {
    event.preventDefault();
    setError('');
    try {
      signIn(await api('/auth/dev', { method: 'POST', body: { email } }));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="login">
      <div className="card login-card">
        <h1 className="login-title">Pills</h1>
        <p className="muted">Track what you take and know before you run out.</p>

        {config?.googleClientId && <div ref={googleButton} className="google-button" />}

        {config?.devLoginEnabled && (
          <form onSubmit={devLogin} className="stack">
            <p className="muted small">
              Google sign-in is not configured. Sign in with an email address to use the app locally.
            </p>
            <label>
              Email
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                required
              />
            </label>
            <button type="submit" className="primary">Sign in</button>
          </form>
        )}

        {error && <p className="error">{error}</p>}
      </div>
    </div>
  );
}
