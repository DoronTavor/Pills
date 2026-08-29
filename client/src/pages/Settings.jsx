import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';

const PRESET_COLORS = ['#2f6fed', '#0f9d58', '#7c3aed', '#e0620d', '#d81b60', '#0f766e'];

export default function Settings() {
  const { user, setUser, signOut } = useAuth();
  const [themeColor, setThemeColor] = useState(user.themeColor);
  const [phone, setPhone] = useState(user.phone || '');
  const [threshold, setThreshold] = useState(String(user.refillThresholdDays));
  const [smsConfigured, setSmsConfigured] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api('/settings')
      .then((data) => setSmsConfigured(data.smsConfigured))
      .catch(() => setSmsConfigured(true));
  }, []);

  const save = async (event) => {
    event.preventDefault();
    setError('');
    setStatus('');
    try {
      const data = await api('/settings', {
        method: 'PUT',
        body: { themeColor, phone, refillThresholdDays: Number(threshold) },
      });
      setUser(data.user);
      setStatus('Settings saved.');
    } catch (err) {
      setError(err.message);
    }
  };

  const deleteAccount = async () => {
    setError('');
    try {
      await api('/settings/account', { method: 'DELETE' });
      signOut();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="stack">
      <header className="page-header">
        <h2>Settings</h2>
      </header>

      <section className="card">
        <h3>Signed in</h3>
        <div className="account">
          {user.picture && <img src={user.picture} alt="" className="avatar" />}
          <div>
            <strong>{user.name}</strong>
            <p className="muted small">{user.email}</p>
          </div>
        </div>
        <p className="muted small">Your medicines are private to this account.</p>
        <button type="button" className="ghost" onClick={signOut}>Sign out</button>
      </section>

      <form onSubmit={save} className="card stack">
        <h3>Appearance</h3>
        <div className="swatches">
          {PRESET_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              className={`swatch ${themeColor.toLowerCase() === color ? 'selected' : ''}`}
              style={{ background: color }}
              onClick={() => setThemeColor(color)}
              aria-label={`Use ${color}`}
            />
          ))}
        </div>
        <label>
          Custom color
          <input type="color" value={themeColor} onChange={(event) => setThemeColor(event.target.value)} />
        </label>

        <h3>Refill reminders</h3>
        {!smsConfigured && (
          <p className="muted small">
            Twilio is not configured on the server, so reminders are written to the server log
            instead of texted.
          </p>
        )}
        <label>
          Mobile number
          <input
            type="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="+14155550123"
          />
        </label>
        <label>
          Text me when a medicine has this many days left
          <input
            type="number"
            min="0"
            max="90"
            value={threshold}
            onChange={(event) => setThreshold(event.target.value)}
          />
        </label>

        {error && <p className="error">{error}</p>}
        {status && <p className="status">{status}</p>}
        <button type="submit" className="primary">Save settings</button>
      </form>

      <section className="card stack">
        <h3>Delete account</h3>
        <p className="muted small">
          This removes your account, every medicine on it, and your whole intake history. It cannot
          be undone.
        </p>
        {confirmDelete ? (
          <div className="row">
            <button type="button" className="danger" onClick={deleteAccount}>
              Yes, delete everything
            </button>
            <button type="button" className="link" onClick={() => setConfirmDelete(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" className="ghost" onClick={() => setConfirmDelete(true)}>
            Delete my account
          </button>
        )}
      </section>
    </div>
  );
}
