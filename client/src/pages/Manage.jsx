import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';

export default function Manage() {
  const [medicines, setMedicines] = useState([]);
  const [confirming, setConfirming] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/medicines')
      .then(({ medicines }) => setMedicines(medicines))
      .catch((err) => setError(err.message));
  }, []);

  const remove = async (id) => {
    setError('');
    try {
      await api(`/medicines/${id}`, { method: 'DELETE' });
      setMedicines((current) => current.filter((medicine) => medicine.id !== id));
      setConfirming(null);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="stack">
      <header className="page-header">
        <h2>My medicines</h2>
        <Link to="/add" className="link">Add another</Link>
      </header>

      {medicines.length === 0 && <p className="muted">No medicines yet.</p>}

      {medicines.map((medicine) => (
        <article key={medicine.id} className="card medicine">
          <div className="medicine-head">
            <div>
              <h3>{medicine.name}</h3>
              <p className="muted small">
                {medicine.dosage ? `${medicine.dosage} · ` : ''}
                {medicine.is_occasional ? 'As needed' : `${medicine.daily_amount} per day`}
                {medicine.last_pharmacy_date ? ` · picked up ${medicine.last_pharmacy_date}` : ''}
              </p>
            </div>
            <div className="stock">
              <strong>{medicine.total_amount}</strong>
              <span className="muted small">left</span>
            </div>
          </div>

          {medicine.days_remaining !== null && (
            <p className="muted small">
              About {medicine.days_remaining} day{medicine.days_remaining === 1 ? '' : 's'} of supply
            </p>
          )}

          <div className="row">
            <Link to={`/manage/${medicine.id}`} className="button">Edit</Link>
            {confirming === medicine.id ? (
              <>
                <button type="button" className="danger" onClick={() => remove(medicine.id)}>
                  Delete for good
                </button>
                <button type="button" className="link" onClick={() => setConfirming(null)}>
                  Cancel
                </button>
              </>
            ) : (
              <button type="button" className="ghost" onClick={() => setConfirming(medicine.id)}>
                Delete
              </button>
            )}
          </div>
        </article>
      ))}

      {error && <p className="error">{error}</p>}
    </div>
  );
}
