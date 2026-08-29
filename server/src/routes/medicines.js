import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth } from '../auth.js';
import { withSupply } from '../supply.js';
import { checkRefill } from '../sms.js';
import { HttpError, asyncRoute } from '../http.js';

export const medicinesRouter = Router();
medicinesRouter.use(requireAuth);

const today = () => new Date().toISOString().slice(0, 10);

function listForUser(userId) {
  const medicines = db
    .prepare('SELECT * FROM medicines WHERE user_id = ? ORDER BY is_occasional, name COLLATE NOCASE')
    .all(userId);
  const takenToday = db
    .prepare('SELECT medicine_id, amount FROM intake_log WHERE user_id = ? AND taken_on = ?')
    .all(userId, today());
  const byMedicine = new Map(takenToday.map((row) => [row.medicine_id, row.amount]));

  return medicines.map((medicine) => ({
    ...withSupply(medicine),
    taken_today: byMedicine.get(medicine.id) ?? 0,
  }));
}

function parseBody(body) {
  const name = String(body.name || '').trim();
  if (!name) throw new HttpError(400, 'Name is required');

  const isOccasional = Boolean(body.isOccasional);
  const dailyAmount = isOccasional ? 0 : nonNegative(body.dailyAmount, 'Daily amount');
  return {
    name,
    daily_amount: dailyAmount,
    total_amount: nonNegative(body.totalAmount, 'Total amount'),
    dosage: String(body.dosage || '').trim() || null,
    last_pharmacy_date: String(body.lastPharmacyDate || '').trim() || null,
    is_occasional: isOccasional ? 1 : 0,
  };
}

function nonNegative(value, label) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) throw new HttpError(400, `${label} must be zero or more`);
  return number;
}

medicinesRouter.get('/', (req, res) => {
  res.json({ medicines: listForUser(req.user.id) });
});

medicinesRouter.post('/', (req, res) => {
  const fields = parseBody(req.body);
  const info = db
    .prepare(
      `INSERT INTO medicines (user_id, name, daily_amount, total_amount, dosage, last_pharmacy_date, is_occasional)
       VALUES (@user_id, @name, @daily_amount, @total_amount, @dosage, @last_pharmacy_date, @is_occasional)`
    )
    .run({ ...fields, user_id: req.user.id });

  const medicine = db.prepare('SELECT * FROM medicines WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ medicine: withSupply(medicine) });
});

medicinesRouter.put('/:id', (req, res) => {
  const existing = db
    .prepare('SELECT * FROM medicines WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user.id);
  if (!existing) throw new HttpError(404, 'Medicine not found');

  const fields = parseBody(req.body);
  // A restock re-arms the refill alert that fired for the previous supply.
  const restocked = fields.total_amount > existing.total_amount;

  db.prepare(
    `UPDATE medicines
        SET name = @name, daily_amount = @daily_amount, total_amount = @total_amount,
            dosage = @dosage, last_pharmacy_date = @last_pharmacy_date, is_occasional = @is_occasional,
            last_alert_at = CASE WHEN @restocked = 1 THEN NULL ELSE last_alert_at END
      WHERE id = @id AND user_id = @user_id`
  ).run({ ...fields, id: existing.id, user_id: req.user.id, restocked: restocked ? 1 : 0 });

  const medicine = db.prepare('SELECT * FROM medicines WHERE id = ?').get(existing.id);
  res.json({ medicine: withSupply(medicine) });
});

medicinesRouter.delete('/:id', (req, res) => {
  const info = db
    .prepare('DELETE FROM medicines WHERE id = ? AND user_id = ?')
    .run(req.params.id, req.user.id);
  if (info.changes === 0) throw new HttpError(404, 'Medicine not found');
  res.json({ ok: true });
});

export const intakeRouter = Router();
intakeRouter.use(requireAuth);

intakeRouter.post('/', asyncRoute(async (req, res) => {
  const entries = Array.isArray(req.body.entries) ? req.body.entries : [];
  const parsed = entries
    .map((entry) => ({ id: Number(entry.medicineId), amount: Number(entry.amount) }))
    .filter((entry) => Number.isFinite(entry.amount) && entry.amount > 0);

  if (parsed.length === 0) throw new HttpError(400, 'Enter at least one amount');

  const day = today();
  const record = db.transaction((rows) => {
    const touched = [];
    for (const row of rows) {
      const medicine = db
        .prepare('SELECT * FROM medicines WHERE id = ? AND user_id = ?')
        .get(row.id, req.user.id);
      if (!medicine) throw new HttpError(404, 'Medicine not found');

      db.prepare(
        `INSERT INTO intake_log (user_id, medicine_id, taken_on, amount) VALUES (?, ?, ?, ?)
         ON CONFLICT(medicine_id, taken_on) DO UPDATE SET amount = amount + excluded.amount`
      ).run(req.user.id, medicine.id, day, row.amount);

      db.prepare('UPDATE medicines SET total_amount = MAX(0, total_amount - ?) WHERE id = ?')
        .run(row.amount, medicine.id);

      touched.push(db.prepare('SELECT * FROM medicines WHERE id = ?').get(medicine.id));
    }
    return touched;
  });

  const touched = record(parsed);
  const alerted = [];
  for (const medicine of touched) {
    if (await checkRefill(req.user, medicine)) alerted.push(medicine.name);
  }

  res.json({ medicines: listForUser(req.user.id), alerted });
}));

intakeRouter.delete('/today/:medicineId', (req, res) => {
  const day = today();
  const entry = db
    .prepare('SELECT * FROM intake_log WHERE user_id = ? AND medicine_id = ? AND taken_on = ?')
    .get(req.user.id, req.params.medicineId, day);
  if (!entry) throw new HttpError(404, "Nothing logged today for this medicine");

  db.transaction(() => {
    db.prepare('UPDATE medicines SET total_amount = total_amount + ? WHERE id = ?')
      .run(entry.amount, entry.medicine_id);
    db.prepare('DELETE FROM intake_log WHERE id = ?').run(entry.id);
  })();

  res.json({ medicines: listForUser(req.user.id) });
});

intakeRouter.get('/history', (req, res) => {
  const rows = db
    .prepare(
      `SELECT intake_log.taken_on, intake_log.amount, medicines.name
         FROM intake_log JOIN medicines ON medicines.id = intake_log.medicine_id
        WHERE intake_log.user_id = ?
        ORDER BY intake_log.taken_on DESC, medicines.name COLLATE NOCASE
        LIMIT 100`
    )
    .all(req.user.id);
  res.json({ history: rows });
});
