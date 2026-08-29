import twilio from 'twilio';
import { db } from './db.js';
import { daysRemaining } from './supply.js';

const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER } = process.env;

export const smsConfigured = Boolean(TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN && TWILIO_FROM_NUMBER);
const client = smsConfigured ? twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN) : null;

const ALERT_COOLDOWN_MS = 24 * 60 * 60 * 1000;

async function send(to, body) {
  if (!smsConfigured) {
    console.log(`[sms disabled] would text ${to}: ${body}`);
    return;
  }
  await client.messages.create({ to, from: TWILIO_FROM_NUMBER, body });
}

// A user only gets one refill text per medicine per day, so a run of intakes
// while the supply is already low does not turn into a run of texts.
function alertedRecently(medicine) {
  if (!medicine.last_alert_at) return false;
  return Date.now() - new Date(medicine.last_alert_at).getTime() < ALERT_COOLDOWN_MS;
}

export async function checkRefill(user, medicine) {
  const days = daysRemaining(medicine);
  if (days === null || days > user.refill_threshold_days) return false;
  if (!user.phone || alertedRecently(medicine)) return false;

  const body =
    days <= 0
      ? `Pills: you are out of ${medicine.name}. Time for a pharmacy run.`
      : `Pills: ${medicine.name} will last about ${days} more day${days === 1 ? '' : 's'} (${medicine.total_amount} left). Time for a pharmacy run.`;

  try {
    await send(user.phone, body);
    db.prepare("UPDATE medicines SET last_alert_at = datetime('now') WHERE id = ?").run(medicine.id);
    return true;
  } catch (err) {
    console.error('Failed to send refill SMS:', err.message);
    return false;
  }
}
