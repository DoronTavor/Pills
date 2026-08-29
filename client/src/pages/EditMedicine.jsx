import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import MedicineForm, { toFormValues } from '../components/MedicineForm.jsx';

export default function EditMedicine() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [initial, setInitial] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/medicines')
      .then(({ medicines }) => {
        const medicine = medicines.find((item) => String(item.id) === id);
        if (!medicine) {
          setError('That medicine no longer exists.');
          return;
        }
        setInitial(toFormValues(medicine));
      })
      .catch((err) => setError(err.message));
  }, [id]);

  const save = async (values) => {
    await api(`/medicines/${id}`, { method: 'PUT', body: values });
    navigate('/manage');
  };

  if (error) return <p className="error">{error}</p>;
  if (!initial) return <p className="muted">Loading…</p>;

  return (
    <div className="stack">
      <header className="page-header">
        <h2>Edit {initial.name}</h2>
        <p className="muted small">Raising the pill count marks it restocked and re-arms refill alerts.</p>
      </header>
      <MedicineForm initial={initial} submitLabel="Save changes" onSubmit={save} />
    </div>
  );
}
