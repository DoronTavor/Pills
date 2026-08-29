import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';

function supplyClass(days, threshold) {
  if (days === null) return '';
  if (days <= Math.max(1, Math.floor(threshold / 3))) return 'critical';
  if (days <= threshold) return 'low';
  return 'ok';
}

export default function Home() {
  const [medicines, setMedicines] = useState([]);
  const [amounts, setAmounts] = useState({});
  const [threshold, setThreshold] = useState(7);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([api('/medicines'), api('/settings')])
      .then(([medicineData, settingsData]) => {
        setMedicines(medicineData.medicines);
        setThreshold(settingsData.user.refillThresholdDays);
      })
      .catch((err) => setError(err.message));
  }, []);

  const step = (id, delta, dailyAmount) => {
    setAmounts((current) => {
      const base = current[id] ?? (dailyAmount > 0 ? dailyAmount : 1);
      const next = Math.max(0, base + delta);
      return { ...current, [id]: next };
    });
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setStatus('');

    const entries = Object.entries(amounts)
      .map(([medicineId, amount]) => ({ medicineId: Number(medicineId), amount: Number(amount) }))
      .filter((entry) => entry.amount > 0);

    if (entries.length === 0) {
      setError('Enter how many pills you took for at least one medicine.');
      return;
    }

    setSaving(true);
    try {
      const data = await api('/intake', { method: 'POST', body: { entries } });
      setMedicines(data.medicines);
      setAmounts({});
      setStatus(
        data.alerted.length > 0
          ? `Logged. Refill text sent for ${data.alerted.join(', ')}.`
          : 'Logged for today.'
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const undo = async (id) => {
    setError('');
    try {
      const data = await api(`/intake/today/${id}`, { method: 'DELETE' });
      setMedicines(data.medicines);
      setStatus('Today’s entry removed.');
    } catch (err) {
      setError(err.message);
    }
  };

  if (medicines.length === 0) {
    return (
      <div className="card empty">
        <h2>Nothing to track yet</h2>
        <p className="muted">Add your first medicine to start logging what you take.</p>
        <Link to="/add" className="primary button">Add a medicine</Link>
        {error && <p className="error">{error}</p>}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="stack">
      <header className="page-header">
        <h2>Today</h2>
        <p className="muted">
          {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
        </p>
      </header>

      {medicines.map((medicine) => {
        const pending = amounts[medicine.id] ?? '';
        return (
          <article key={medicine.id} className="card medicine">
            <div className="medicine-head">
              <div>
                <h3>{medicine.name}</h3>
                <p className="muted small">
                  {medicine.dosage ? `${medicine.dosage} · ` : ''}
                  {medicine.is_occasional
                    ? 'As needed'
                    : `${medicine.daily_amount} per day`}
                </p>
              </div>
              <div className="stock">
                <strong>{medicine.total_amount}</strong>
                <span className="muted small">left</span>
              </div>
            </div>

            {medicine.days_remaining !== null && (
              <p className={`supply ${supplyClass(medicine.days_remaining, threshold)}`}>
                Enough for {medicine.days_remaining} more day
                {medicine.days_remaining === 1 ? '' : 's'} · runs out {medicine.runs_out_on}
              </p>
            )}

            <div className="counter">
              <button
                type="button"
                onClick={() => step(medicine.id, -1, medicine.daily_amount)}
                aria-label={`One fewer ${medicine.name}`}
              >
                −
              </button>
              <input
                type="number"
                min="0"
                step="0.5"
                inputMode="decimal"
                value={pending}
                placeholder="0"
                aria-label={`Pills of ${medicine.name} taken today`}
                onChange={(event) =>
                  setAmounts((current) => ({ ...current, [medicine.id]: event.target.value }))
                }
              />
              <button
                type="button"
                onClick={() => step(medicine.id, 1, medicine.daily_amount)}
                aria-label={`One more ${medicine.name}`}
              >
                +
              </button>
            </div>

            {medicine.taken_today > 0 && (
              <p className="taken">
                {medicine.taken_today} logged today
                <button type="button" className="link" onClick={() => undo(medicine.id)}>
                  undo
                </button>
              </p>
            )}
          </article>
        );
      })}

      {error && <p className="error">{error}</p>}
      {status && <p className="status">{status}</p>}

      <button type="submit" className="primary" disabled={saving}>
        {saving ? 'Saving…' : 'Log what I took'}
      </button>
    </form>
  );
}
