import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth } from '../auth.js';
import { publicUser } from './auth.js';
import { HttpError } from '../http.js';
import { smsConfigured } from '../sms.js';

export const settingsRouter = Router();
settingsRouter.use(requireAuth);

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const PHONE = /^\+[1-9]\d{6,14}$/;

settingsRouter.get('/', (req, res) => {
  res.json({ user: publicUser(req.user), smsConfigured });
});

settingsRouter.put('/', (req, res) => {
  const { themeColor, phone, refillThresholdDays } = req.body;

  if (themeColor !== undefined && !HEX_COLOR.test(String(themeColor))) {
    throw new HttpError(400, 'Theme color must be a hex value like #2f6fed');
  }

  const trimmedPhone = phone === undefined ? undefined : String(phone).trim();
  if (trimmedPhone) {
    if (!PHONE.test(trimmedPhone)) {
      throw new HttpError(400, 'Phone must be in international format, e.g. +14155550123');
    }
  }

  let threshold;
  if (refillThresholdDays !== undefined) {
    threshold = Number(refillThresholdDays);
    if (!Number.isInteger(threshold) || threshold < 0 || threshold > 90) {
      throw new HttpError(400, 'Refill reminder must be between 0 and 90 days');
    }
  }

  db.prepare(
    `UPDATE users
        SET theme_color = COALESCE(@themeColor, theme_color),
            phone = CASE WHEN @phoneProvided = 1 THEN @phone ELSE phone END,
            refill_threshold_days = COALESCE(@threshold, refill_threshold_days)
      WHERE id = @id`
  ).run({
    themeColor: themeColor ?? null,
    phoneProvided: trimmedPhone === undefined ? 0 : 1,
    phone: trimmedPhone || null,
    threshold: threshold ?? null,
    id: req.user.id,
  });

  res.json({ user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)) });
});

settingsRouter.delete('/account', (req, res) => {
  db.prepare('DELETE FROM users WHERE id = ?').run(req.user.id);
  res.json({ ok: true });
});
