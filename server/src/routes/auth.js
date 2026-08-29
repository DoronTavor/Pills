import { Router } from 'express';
import { googleConfigured, issueToken, upsertUser, verifyGoogleCredential, requireAuth } from '../auth.js';

export const authRouter = Router();

authRouter.get('/config', (req, res) => {
  res.json({
    googleClientId: process.env.GOOGLE_CLIENT_ID || null,
    devLoginEnabled: !googleConfigured,
  });
});

authRouter.post('/google', async (req, res) => {
  if (!googleConfigured) return res.status(400).json({ error: 'Google sign-in is not configured' });
  const { credential } = req.body;
  if (!credential) return res.status(400).json({ error: 'Missing credential' });

  let payload;
  try {
    payload = await verifyGoogleCredential(credential);
  } catch {
    return res.status(401).json({ error: 'Google sign-in failed' });
  }

  const user = upsertUser({
    sub: payload.sub,
    email: payload.email,
    name: payload.name,
    picture: payload.picture,
  });
  res.json({ token: issueToken(user), user: publicUser(user) });
});

// Only reachable when Google credentials are absent, so the app can be run locally.
authRouter.post('/dev', (req, res) => {
  if (googleConfigured) return res.status(404).json({ error: 'Not found' });
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!email) return res.status(400).json({ error: 'Email is required' });

  const user = upsertUser({ email, name: email.split('@')[0] });
  res.json({ token: issueToken(user), user: publicUser(user) });
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

export function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    picture: user.picture,
    phone: user.phone,
    themeColor: user.theme_color,
    refillThresholdDays: user.refill_threshold_days,
  };
}
