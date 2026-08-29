# Pills

A medicine tracker: record what you have, log what you take each day, and get a text
when it's time for a pharmacy run.

- **Today** — enter how many pills you took from each medicine. Daily medicines show how
  many days the remaining supply covers; occasional ones don't.
- **Add** — name, dosage per pill, pills per day, pills on hand, last pharmacy pickup, and
  whether the medicine is regular or occasional.
- **Manage** — edit or delete any medicine.
- **Settings** — theme color, the signed-in account, mobile number and refill threshold,
  and account deletion.

React + Vite on the front, Express + SQLite on the back, Google Sign-In for auth, Twilio
for the refill texts. The layout is built mobile-first, with a bottom tab bar on phones.

## Running it

```bash
cd server && npm install && cp .env.example .env
cd ../client && npm install
```

Then in two terminals:

```bash
cd server && npm run dev     # http://localhost:4000
cd client && npm run dev     # http://localhost:5173
```

The client dev server proxies `/api` to the server, so open http://localhost:5173.

### In VS Code

Open the repository folder, then either:

- **Run and Debug** (Ctrl/Cmd+Shift+D) → **Run Pills (server + client)** → F5. This starts
  the API with breakpoints attached, starts Vite, and opens the app in Chrome.
- Or **Run Task** (Ctrl/Cmd+Shift+P → "Run Task") → **dev**, which starts both dev servers
  in their own terminals without a debugger.

First time only, run the **install** task (or the two `npm install` commands above). A
`.env` file is optional — the server starts fine without one.

### Configuration

Everything lives in `server/.env` (see `server/.env.example`):

| Variable | Purpose |
| --- | --- |
| `JWT_SECRET` | Signs session tokens. Set a long random value before deploying. |
| `GOOGLE_CLIENT_ID` | OAuth client ID for Google Sign-In. |
| `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_FROM_NUMBER` | Sending refill texts. |

Both integrations degrade instead of breaking, so you can run the app before you have
credentials:

- No `GOOGLE_CLIENT_ID` → the login page accepts an email address directly. This route is
  refused as soon as a client ID is configured, so it can't be reached in production.
- No Twilio credentials → refill alerts are written to the server log instead of texted.

For Google Sign-In, create an OAuth client ID (Web application) in Google Cloud Console
and add `http://localhost:5173` as an authorized JavaScript origin.

### Production build

```bash
cd client && npm run build
cd ../server && npm start
```

The server serves `client/dist` when it exists, so the whole app runs on port 4000.

## How the numbers work

Days of supply is `floor(pills on hand / pills per day)`, so it's shown only for daily
medicines. Logging intake subtracts from the pill count; if the result falls at or below
your refill threshold, you get one text per medicine per day. Raising the pill count when
you edit a medicine counts as a restock and re-arms the alert.

## Data model

A SQLite database at `server/data/pills.db`:

- `users` — Google identity, theme color, phone, refill threshold.
- `medicines` — name, daily amount (0 when not daily), total amount, dosage per pill, last
  pharmacy date, occasional flag.
- `intake_log` — one row per medicine per day, so a day's entries accumulate and can be undone.

Medicines and intake rows are scoped to their owner on every query, and deleting an
account cascades to both.
