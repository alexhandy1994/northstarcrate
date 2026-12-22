# Northstar Crate

Marketing and preorder site for Northstar Crate LLC in Eden Prairie, Minnesota. It sells a monthly box of Minnesota-made snacks and non-alcoholic drinks, plus gift crates, shipped to the lower 48. The first crates ship in February 2027. Payments are taken on this site with Stripe’s Payment Element and Address Element. Gifts create a PaymentIntent. The monthly box creates a Subscription. The site is a static Astro build with Cloudflare Pages Functions for checkout, email signup, contact messages, and Stripe webhooks.

Until Stripe keys and a KV binding are set, checkout buttons explain that checkout isn’t configured, and form submissions are accepted but not stored.

## Local development

Use Node.js 24 LTS (the archive was validated on 24.22.3).

```bash
npm ci
npm run dev
```

Open http://127.0.0.1:4317.

```bash
npm test          # catalog, demo checkout, webhook signatures, secret scan
npm run build     # static site in dist/
npm run preview   # serve the built site (API routes are not included)
```

`npm run dev` serves the pages and the `/api` routes together. `npm run preview` only serves the static build. To try the Pages Functions build locally:

```bash
npm run build
npx wrangler pages dev dist --kv NORTHSTAR_KV
```

Copy `.dev.vars.example` to `.dev.vars` when you want a real Stripe test checkout on your machine. `.dev.vars` is gitignored. Leave the values blank to stay in demo mode.

## Where to change a price

Edit `src/config/products.ts`. Amounts are US cents (`5500` is $55). Then create a matching Price in Stripe and point the environment variable at that Price ID. People who already subscribed keep the Stripe Price they checked out with until you change their subscription in the Dashboard.

| Product | Amount today | Env var |
| --- | --- | --- |
| Monthly Box (subscription) | $55 / month | `STRIPE_PRICE_MONTHLY` |
| Gift Crate (one-time) | $79 | `STRIPE_PRICE_GIFT` |
| Premium Gift Crate (one-time) | $99 | `STRIPE_PRICE_GIFT_PREMIUM` |
| 3-month prepaid gift | $165 | `STRIPE_PRICE_GIFT_3` |
| 6-month prepaid gift | $330 | `STRIPE_PRICE_GIFT_6` |

The 3-month and 6-month gifts are currently 3× and 6× the monthly price. They are separate numbers, so raising the monthly price does not silently change a gift.

## Maker logos

Logo files live in `public/images/makers/`. Paths and alt text are in `src/data/makers.ts`. Set `placeholder` back to `true` only if you swap in a temporary image that should show the “Replace this photo” badge.

`public/og.svg` is the source for the social image. `public/og.png` is what Open Graph tags use.

## What the API does

| Route | Purpose |
| --- | --- |
| `GET /api/config` | Tells the page whether Stripe is configured and returns the publishable key |
| `POST /api/shipping` | Rejects Alaska, Hawaii, Puerto Rico, territories, and APO, FPO, or DPO addresses |
| `POST /api/checkout/prepare` | Creates a PaymentIntent (gifts) or an incomplete Subscription (monthly box) |
| `POST /api/payment-status` | Verifies the PaymentIntent client secret and returns a minimal status |
| `/api/billing/*` | On-site email sign-in, subscription status, cancellation, and secure card updates |
| `POST /api/webhook` | Verifies Stripe signatures and stores a fulfillment record |
| `POST /api/subscribe` | Saves an email signup |
| `POST /api/contact` | Saves a contact message |

Checkout stays on northstarcrate.com. The Address Element collects the shipping address. The Payment Element collects the card and, when the browser and Stripe allow it, Apple Pay and Google Pay. Card numbers go to Stripe in the browser. They are not posted to the Pages Function.

A gift calls `payment_intents` with the amount from `src/config/products.ts`. The monthly box creates a Customer and a Subscription with `payment_behavior=default_incomplete`, then confirms the invoice’s PaymentIntent in the browser. Dynamic payment methods are left on, so `payment_method_types` is never sent.

Demo mode is any request where the restricted key, publishable key, or that product’s Price ID is missing. The checkout steps still run. The payment step says checkout isn’t configured, and finishing it opens a preview confirmation. No PaymentIntent is created. Signups and contact messages return a clear “not saved” message when `NORTHSTAR_KV` is missing. The webhook returns HTTP 500 in that case so Stripe retries after you bind KV. Don’t ship real orders until the webhook is storing events.

The D1 orders table is the packing source. Gifts use `payment_intent.succeeded`; first monthly boxes and renewals use `invoice.paid` with Northstar subscription metadata. An invoice ID is the order ID, so a webhook retry cannot create a second box. Missing or invalid shipping details or a missing shipping cycle result in an Issue order, not a packing entry. Street addresses stay out of the KV event summaries.

A pre-commit hook in `.githooks/pre-commit` refuses commits that look like Stripe keys. Turn it on once per clone:

```bash
git config core.hooksPath .githooks
```

`npm test` runs the same scan.

## Go live on Cloudflare Pages

Cloudflare’s newer Astro adapter targets Workers. This repo stays on Pages on purpose: the HTML is a static build, and `functions/` is a Pages Function. Connect the git repo in the dashboard.

1. In the Cloudflare dashboard, go to **Workers & Pages → Create → Pages → Connect to Git**.
2. Pick this repository.
3. Set the production branch, then:
   - Framework preset: **Astro**; set build variable `NODE_VERSION=24.22.3` if needed
   - Build command: `npm run build`
   - Build output directory: `dist`
4. Don’t add Stripe secrets in the build command. The functions read them at request time, so a rebuild is not required when you rotate a key. You do need a new deployment after you first attach the KV binding.
5. Save and deploy. The first deploy will be in demo mode, which is what you want until the steps below are done.

### Domain

1. Add `northstarcrate.com` to this Cloudflare account if it isn’t already (domain registration or a nameserver change).
2. Open the Pages project → **Custom domains** → set up `northstarcrate.com`.
3. Add `www.northstarcrate.com`. `public/_redirects` sends it to `https://northstarcrate.com`. Pages will provision the certificate. Billing sign-in accepts both hosts, and the email link always opens the apex.
4. Wait until the domain shows as active before you create the live Stripe webhook. Preview URLs (`*.pages.dev`) are fine for sandbox payments.

### KV for signups, messages, and orders

1. In the dashboard, create a KV namespace. Name it something like `northstar-crate`.
2. Open the Pages project → **Settings → Bindings → Add → KV namespace**.
3. Variable name: `NORTHSTAR_KV`. Bind separate namespaces for Production and Preview. Do the same for D1; never use live storage for sandbox checkout.
4. Redeploy so the binding is attached.

There is no public page that lists signups. Anyone with that URL could download the list, so export from your machine instead:

```bash
npx wrangler kv key list --binding NORTHSTAR_KV --prefix "signup:"
npx wrangler kv key get --binding NORTHSTAR_KV "signup:someone@example.com"
```

Order records use the prefixes `order:`, `invoice:`, `subscription:`, and `event:`.

### Stripe

Use a [Stripe sandbox](https://docs.stripe.com/sandboxes) for development, not the account’s shared test mode, so test data stays separate from live mode. You can create one in the Dashboard, or with the Stripe CLI (`stripe sandbox create`). Use a different restricted key for production.

Create **one Product per offering**. Don’t put the gifts and the subscription on a single Product. Name them so the Checkout line is obvious:

1. **Northstar Crate Monthly Box** — recurring Price, $55 USD, billed every month.
2. **Northstar Crate Gift Crate** — one-time Price, $79 USD.
3. **Northstar Crate Premium Gift Crate** — one-time Price, $99 USD. The gift crate, plus tea, two meat sticks, and marshmallows to go with the cocoa.
4. **Northstar Crate 3-Month Gift** — one-time Price, $165 USD.
5. **Northstar Crate 6-Month Gift** — one-time Price, $330 USD.

Copy each Price ID (`price_...`). If you later raise the monthly box to $65 or $79, add a new recurring Price and update `STRIPE_PRICE_MONTHLY` and `amountCents`. Leave the old Price in place so current subscribers are not moved by accident.

Create a restricted key (it starts with `rk_`) instead of a secret key (`sk_`). Give it only:

- PaymentIntents: Write
- Customers: Write
- Subscriptions: Write
- SetupIntents: Write
- Prices: Read
- Products: Read

If a call returns 403, add only the permission named in that error. Use a sandbox key on Preview and a live key on Production. Store it as an encrypted environment variable, not in git. In the Pages project go to **Settings → Environment variables** and add:

| Name | Value |
| --- | --- |
| `STRIPE_SECRET_KEY` | The restricted key. The variable name is historical; put the `rk_` key here. |
| `STRIPE_PUBLISHABLE_KEY` | The publishable key (`pk_`). The checkout page receives it from `/api/config`. It is safe in the browser. Do not put the restricted key in this variable. |
| `STRIPE_PRICE_MONTHLY` | Monthly Price ID |
| `STRIPE_PRICE_GIFT` | Gift crate Price ID (configuration gate; embedded charge amount comes from the catalog) |
| `STRIPE_PRICE_GIFT_PREMIUM` | Premium gift crate Price ID (configuration gate; amount comes from the catalog) |
| `STRIPE_PRICE_GIFT_3` | 3-month Price ID (configuration gate; amount comes from the catalog) |
| `STRIPE_PRICE_GIFT_6` | 6-month Price ID (configuration gate; amount comes from the catalog) |
| `BILLING_ORIGIN` | This environment’s exact HTTPS origin, without a trailing slash (e.g. `https://northstarcrate.com`). |
| `BILLING_EMAIL_FROM` | Sign-in email sender on a domain verified with Resend. |
| `BILLING_EMAIL_API_KEY` | Resend sending-only key, encrypted in Pages settings. |
| `STRIPE_WEBHOOK_SECRET` | Signing secret from the webhook endpoint (`whsec_...`) |
| `STRIPE_API_VERSION` | Optional. Defaults to `2026-11-18.endive`. Set this only if Stripe rejects that version. |

Set them for Production and, with sandbox values, for Preview. Never put a live key on Preview.

Checkout collects the address with the Address Element and rejects it on our server before a PaymentIntent or Subscription is created. Declined places: Alaska, Hawaii, Puerto Rico, U.S. territories, military mail states (AA, AE, AP), and any city or street that starts with APO, FPO, or DPO. A matching ZIP code is declined even if the state looks fine. The buyer is charged today. The first crate ships in February 2027.

Apple Pay and Google Pay appear inside the Payment Element when Stripe has the domain registered and the browser supports the wallet. In the Stripe Dashboard, open **Settings → Payment methods → Payment method domains** and add `northstarcrate.com` (and any `pages.dev` preview host you use). Localhost usually will not show the wallet buttons. Register the live domain before you expect them.

The embedded checkout does not currently accept promotion codes.

### Customer billing on Northstar Crate

1. Run `migrations/0002_customer_billing.sql` after `0001_admin.sql` in both isolated D1 databases.
2. Verify the sender domain in [Resend](https://resend.com/docs/dashboard/domains/introduction) and configure the three billing variables above. Use a sending-only key, and leave email link tracking disabled for sign-in links. Use a stable HTTPS preview URL for sandbox testing and set its exact origin in Preview. Do not commit any key.
3. After completing a sandbox subscription and receiving its invoice and subscription webhooks, open `/billing` using that checkout email. Confirm the on-site one-time link, update the card, schedule cancellation at period end, then sign out. Customers stay on Northstar Crate; only the embedded card component and any bank-required verification go to the payment processor. Card details do not reach the site’s server.

Refunds and billing history are not part of this page. Existing charges are not automatically refunded when canceling a future renewal.

### Webhook

Fulfillment does not happen on the success page. A customer can pay and never land there. In the sandbox, then again in live mode:

1. Developers → Webhooks → Add endpoint.
2. For sandbox testing, use the Cloudflare preview URL ending in `/api/webhook`. Use `https://northstarcrate.com/api/webhook` only when deliberately going live. Use the same Stripe API version as the app.
3. Select these events:
   - `payment_intent.succeeded`
   - `payment_intent.payment_failed`
   - `checkout.session.completed`
   - `checkout.session.async_payment_succeeded`
   - `checkout.session.async_payment_failed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.paid`
   - `invoice.payment_failed`
   - `charge.dispute.created`
   - `charge.refunded`
   - `radar.early_fraud_warning.created`
4. Copy the signing secret into `STRIPE_WEBHOOK_SECRET`.

The function checks the `Stripe-Signature` header before it writes anything. A paid checkout is marked fulfilled. An unpaid `checkout.session.completed` (some bank payments) is stored as not fulfilled until the async success event. Renewals are stored from `invoice.paid`. Disputes, refunds, and early fraud warnings are stored and not auto-resolved; handle those in the Dashboard.

For a preview URL, add a second endpoint in the sandbox that points at `https://<your-project>.pages.dev/api/webhook` if you want to test the webhook before the domain is cut over.

### Sales tax

This project does not turn on Stripe Tax. Food and drink tax rules vary, and Stripe collects nothing until you have an active registration, even if `automatic_tax` is enabled. If you need to charge sales tax, set it up before you create the catalog you actually sell: pick a food or beverage tax code per Product, set tax behavior on each Price, add your registrations, and only then enable automatic tax on Checkout. Read [Collect taxes for recurring payments](https://docs.stripe.com/billing/taxes/collect-taxes.md) and have an accountant confirm which states need a registration. Don’t flip the switch in the Dashboard and assume tax is being collected.

### Cards to try in a sandbox

Use Stripe’s test card `4242 4242 4242 4242`, any future expiry, and any CVC. Walk a gift and the monthly box through summary, contact, a Minneapolis address, and the Payment Element. The success page should name the product. A declined Alaska address should stop on the shipping step and must not create a PaymentIntent. Verify the gift appears once in D1 and in /admin, then verify a first subscription invoice and a renewal in D1 and the correct packing cycles. Test webhook redelivery, a missing address, and on-site email verification and card update. Do not make a live-mode test charge.

### Launch checklist

- Prices in `src/config/products.ts` match the Stripe Prices.
- Only after sandbox sign-off, configure Production with matching live Stripe keys, all four prices, webhook secret, on-site billing email settings, restricted Cloudflare Access, and both storage bindings. The site will not start live payments without these prerequisites. Preview uses sandbox keys and isolated storage.
- `NORTHSTAR_KV` is bound in Production, and a test signup shows up in KV.
- Signed sandbox events return 200, D1 contains the expected orders, and private admin access works. Confirm the charge and shipment calendar, prepaid gift tracking, and the refund-to-packing procedure before accepting orders.
- On-site email sign-in, cancellation, and card updates have been verified in the sandbox.
- Maker logos in `public/images/makers/` are the ones you want to launch with.
- A lawyer has replaced the privacy and terms placeholders.
- `northstarcrate.com` is the Pages custom domain and `www` redirects to it.
- A test Alaska address is declined on the shipping step and does not create a PaymentIntent.
- `northstarcrate.com` is registered as a Stripe payment-method domain if you want Apple Pay.
- Stripe Tax is either fully registered or left off.

## Admin

`/admin` is the operating desk: orders, a monthly packing list, customers, subscriptions, gifts, and email signups. It is not a public page. **Edit site** (`/admin/studio`) opens the homepage and lets you change the outlined words. Save stores them in `NORTHSTAR_KV` on Cloudflare, or in `.cms-content.json` on your computer. The prices charged at checkout stay in `src/config/products.ts`.

Open it only after one of these locks is in place. If neither is set, `/admin` returns a lock page and no order data.

**Password.** Set `ADMIN_PASSWORD` to a long random string (20+ characters) in the Pages environment variables, encrypted. Optionally set `ADMIN_SESSION_SECRET` to a second random string used to sign the session cookie. The cookie is `HttpOnly`, `SameSite=Strict`, and `Secure` on HTTPS. It lasts 12 hours. Login attempts are limited to 8 failures per IP per 15 minutes. Log out from the header when you are done.

**Cloudflare Access (preferred in production).** In Zero Trust, create a self-hosted Access application for `northstarcrate.com` with the path `/admin`. Require your team identity. Then set `CF_ACCESS_TEAM_DOMAIN` (the host, like `your-team.cloudflareaccess.com`) and `CF_ACCESS_AUD` (the application audience tag). The function checks the Access JWT and refuses the request when it is missing or invalid. You can require the password as well by setting `ADMIN_PASSWORD`.

Without D1, the desk shows a labeled demo dataset so you can click through filters, tracking, notes, and CSV export. Those rows are not real customers. With D1 bound as `DB`, the Stripe webhook writes paid gift PaymentIntents, paid monthly invoices, and subscription updates into the database, and the demo banner goes away.

```bash
npx wrangler d1 create northstar-crate
npx wrangler d1 execute northstar-crate --remote --file=migrations/0001_admin.sql
npx wrangler d1 execute northstar-crate --remote --file=migrations/0002_customer_billing.sql
```

In the Pages project, add a D1 binding named `DB`. Redeploy after the binding exists.

The packing CSV uses Pirate Ship’s spreadsheet columns (name, address, city, state, ZIP, country, email, phone, weight, dimensions, reference). Weight and box size are placeholders (48 oz, 14×10×8 in). Change them in `src/server/admin/csv.ts` if your mailer box is different. Only active subscribers with a new or packed box for the cycle are included. The first cycle is February 2027.

## Project map

```
src/config/products.ts     prices
src/pages/                 the site
functions/api/[[path]].ts  Cloudflare Pages Function entry
src/server/                checkout, webhook, signup
public/                    favicon, social image, maker logos
```

Company email: hello@northstarcrate.com.
