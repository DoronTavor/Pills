import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import MedicineForm, { emptyMedicine } from '../components/MedicineForm.jsx';

export default function AddMedicine() {
  const navigate = useNavigate();

  const save = async (values) => {
    await api('/medicines', { method: 'POST', body: values });
    navigate('/manage');
  };

  return (
    <div className="stack">
      <header className="page-header">
        <h2>Add a medicine</h2>
      </header>
      <MedicineForm initial={emptyMedicine} submitLabel="Add medicine" onSubmit={save} />
    </div>
  );
}
