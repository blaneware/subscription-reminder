# Subscription Reminder

Subscription Reminder by The Subscription Guy (@MrSubscriptions). Use your subscriptions. Don't let them use you. I worry about the renewals so you don't have to. Track subscriptions, free trials, intro prices, promo APRs, first-year card fees, and card sign-up bonuses. It watches every subscription, trial, promo rate, and card bonus in one place. The tagline lives in `src/lib/brand.ts`.

The public site is https://blaneware.github.io/subscription-reminder/. Reminder sending lives at https://subscription-reminder.apps.grok.bot.

```bash
npm install
npm test
npm run dev
```

Email reminders need a confirmation click and include an unsubscribe link. App alerts are optional web push notifications, 3 days and 1 day before the charge. On iPhone, add the site to the Home Screen first.

Find my subscriptions can read a CSV or PDF statement in the browser. The file is not uploaded. Bank scan uses Plaid Sandbox and stays off until `PLAID_SCAN_ENABLED=true` plus `PLAID_CLIENT_ID` and `PLAID_SECRET`. While Plaid is in Sandbox, the button says Connect bank · Test mode, because real banks cannot connect yet. Production Plaid stays off unless `PLAID_ENV=production` and `PLAID_PRODUCTION_APPROVED=true`. Gmail scan stays off until `GMAIL_SCAN_ENABLED=true` plus `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Google still returns to `https://blaneware.github.io/trial-alarm/gmail-callback.html` until the new callback is added in Google Cloud. That page forwards the sign-in to the app. The new callback is `https://blaneware.github.io/subscription-reminder/gmail-callback.html`. While Google is in Testing mode, the button says Connect Gmail · Test access. The GitHub Pages copy supports statement upload and links to the full app.
