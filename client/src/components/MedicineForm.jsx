import { useState } from 'react';

export const emptyMedicine = {
  name: '',
  dailyAmount: '',
  totalAmount: '',
  dosage: '',
  lastPharmacyDate: '',
  isOccasional: false,
};

export function toFormValues(medicine) {
  return {
    name: medicine.name,
    dailyAmount: String(medicine.daily_amount ?? ''),
    totalAmount: String(medicine.total_amount ?? ''),
    dosage: medicine.dosage ?? '',
    lastPharmacyDate: medicine.last_pharmacy_date ?? '',
    isOccasional: Boolean(medicine.is_occasional),
  };
}

export default function MedicineForm({ initial, submitLabel, onSubmit }) {
  const [values, setValues] = useState(initial);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const update = (field) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setValues((current) => ({ ...current, [field]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onSubmit({
        ...values,
        dailyAmount: values.isOccasional ? 0 : Number(values.dailyAmount || 0),
        totalAmount: Number(values.totalAmount || 0),
      });
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="card stack">
      <label>
        Name
        <input value={values.name} onChange={update('name')} placeholder="Metformin" required />
      </label>

      <label>
        Dosage per pill
        <input value={values.dosage} onChange={update('dosage')} placeholder="500mg" />
      </label>

      <label className="checkbox">
        <input type="checkbox" checked={values.isOccasional} onChange={update('isOccasional')} />
        <span>
          Occasional — I take this only when I need it
          <span className="muted small block">No daily count, and no supply countdown.</span>
        </span>
      </label>

      {!values.isOccasional && (
        <label>
          Pills per day
          <input
            type="number"
            min="0"
            step="0.5"
            inputMode="decimal"
            value={values.dailyAmount}
            onChange={update('dailyAmount')}
            placeholder="2"
            required
          />
        </label>
      )}

      <label>
        Pills I have now
        <input
          type="number"
          min="0"
          step="1"
          inputMode="numeric"
          value={values.totalAmount}
          onChange={update('totalAmount')}
          placeholder="30"
          required
        />
      </label>

      <label>
        Last pharmacy pickup
        <input type="date" value={values.lastPharmacyDate} onChange={update('lastPharmacyDate')} />
      </label>

      {error && <p className="error">{error}</p>}

      <button type="submit" className="primary" disabled={saving}>
        {saving ? 'Saving…' : submitLabel}
      </button>
    </form>
  );
}
