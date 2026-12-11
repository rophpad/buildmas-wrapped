# Environment variables

Every variable the app reads, and what each one does. Put the values in
`.env.local` for development, and in the host's settings (Vercel) for
production. Never commit real values. `.env.example` has the same list, with
empty values.

In development (`npm run dev`) every service is optional. When its variable
is empty, a local stand-in is used instead:

- an embedded database in `.pglite/`;
- simulated payments that always succeed;
- e-mails printed in the terminal, with the sign-in code and link shown on screen;
- any signed-in account can open the admin pages.

## Sign-in

- **No Google keys:** the sign-in is by e-mail only.
  1. The person types their e-mail and gets a message with a 6-digit code.
  2. They type the code on the page, or tap the button in the e-mail (handy when it opens on another device).
- **With `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` set:** "Continuer avec Google" shows above the e-mail form, and both ways work.

There are no passwords. People who make a wrap from an organiser's link never sign in.

## Required in production

| Variable | What to put |
|---|---|
| `APP_URL` | Public address of the site, no trailing slash (e.g. `https://wrapcraft.buildmas.xyz`). Used in e-mails, the return from payment and the Google redirect. |
| `SESSION_SECRET` | At least 32 random characters (`openssl rand -base64 32`). Signs the sign-in cookie. |
| `DATABASE_URL` | Neon Postgres connection string. |
| `CHARIOW_API_KEY` | Chariow API key. |
| `CHARIOW_PULSE_SECRET` | Secret of the Chariow Pulse that calls `/api/chariow/pulse` (events `successful.sale`, `failed.sale`, `abandoned.sale`). |
| `CHARIOW_PRODUCT_CREDITS_5` | Id of the Chariow product for 5 credits, priced **600 FCFA**. |
| `CHARIOW_PRODUCT_CREDITS_15` | Id of the Chariow product for 15 credits, priced **1,000 FCFA**. |
| `CHARIOW_PRODUCT_BUSINESS` | Id of the Chariow product for the Pro subscription (30 days, 300 wraps to offer), priced **5,000 FCFA**. |
| `RESEND_API_KEY` | Resend API key. Without it, no sign-in codes or other e-mails go out. |
| `EMAIL_FROM` | Sender on a domain verified in Resend, e.g. `WrapCraft <bonjour@yourdomain>`. |
| `ADMIN_EMAILS` | The team's e-mails, separated by commas. They can open the admin pages at `/admin`: overview, accounts (create, change e-mail, add or remove credits, delete), the credit ledger, payments, shared wraps, Pro organisers (give 30 days, stop a pass, links, « À l'affiche ») and custom wrap requests. If empty in production, nobody can open them. |
| `CRON_SECRET` | Any long random string. The daily job (`/api/cron/pass-reminders`) uses it. It stops passes whose Chariow sale had its access revoked after a refund, then e-mails organisers whose pass ends within 5 days. |

## Optional

| Variable | What it enables |
|---|---|
| `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` | "Continuer avec Google". Create an OAuth client of type "Web application" in Google Cloud Console, with the redirect URI `{APP_URL}/api/auth/google/callback` (and `http://localhost:3000/api/auth/google/callback` for development). |
| `NEXT_PUBLIC_SITE_HOST` | Host printed in the small "Fait avec WrapCraft" credit on slides (e.g. `wrapcraft.buildmas.xyz`). Empty: no address is printed. |
| `CLOUDINARY_URL` | Photo uploads (`cloudinary://API_KEY:API_SECRET@CLOUD_NAME`). Empty: photos stay inside the wrap itself. |
| `GITHUB_TOKEN` | A token with no scopes, for GitHub wraps: contribution data comes from GitHub's API, more reliably. |
| `CHARIOW_API_URL` | Leave empty. Default: `https://api.chariow.com/v1`. |

## Also needed in production

These are not variables, but the features above don't work without them.

1. **Migrations.** Run `npm run db:migrate` against the production database. It adds:
   - 0005: WrapCraft Pro;
   - 0006: sign-in codes;
   - 0007: « À l'affiche » and the record of every pass;
   - 0008: the question bank (`/admin/questions`), filled with the five « Mon DevFest » questions;
   - 0009: wraps that organisers create themselves (`/pro/creer`).
   - 0010: `business_accounts.reserved_wraps`, the prepared wraps made for one organiser only. « Mon DevFest » is offered only to the Pro accounts whose list holds `devfest`. To give it to an account: `update business_accounts set reserved_wraps = array_append(reserved_wraps, 'devfest') where user_id = (select id from users where email = '…');`
2. **Chariow prices.** Set each product's price in Chariow to match the tables above. The site shows the prices from `src/lib/pricing.ts`, but Chariow charges whatever is set on the product.
3. **Daily cron.** Keep it enabled on Vercel (`vercel.json` already declares it), with `CRON_SECRET` set.
4. **Chariow refunds.** After refunding a Pro subscription, revoke the buyer's access on that sale in Chariow. The daily job then stops the pass. To stop it at once, use "Arrêter le pass maintenant" on `/admin/organisateurs`.
