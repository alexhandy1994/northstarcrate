# Northstar Crate

Marketing and preorder site for Northstar Crate LLC in Eden Prairie, Minnesota. It sells a monthly box of Minnesota-made snacks and non-alcoholic drinks, plus gift crates, shipped to the lower 48. The first crates ship in January 2027. Payments go through Stripe Checkout. The site is a static Astro build with Cloudflare Pages Functions for checkout, email signup, contact messages, and Stripe webhooks.

Until Stripe keys and a KV binding are set, checkout buttons explain that checkout isn’t configured, and form submissions are accepted but not stored.

## Local development

Requires Node.js 20 or newer.

```bash
npm install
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
| 3-month prepaid gift | $165 | `STRIPE_PRICE_GIFT_3` |
| 6-month prepaid gift | $330 | `STRIPE_PRICE_GIFT_6` |

The 3-month and 6-month gifts are currently 3× and 6× the monthly price. They are separate numbers, so raising the monthly price does not silently change a gift.

## Replace the placeholder photos

Maker art lives in `public/images/makers/`. Each file says `PLACEHOLDER — REPLACE`, and the pages show a “Replace this photo” badge while `placeholder: true` in `src/data/makers.ts`. Swap in a photo, update `image` and `imageAlt`, and set `placeholder` to `false`. The marquee uses the maker names as stand-in wordmarks, not their logos. Drop logo files in later if the makers send them.

`public/og.svg` is the source for the social image. `public/og.png` is what Open Graph tags use.

## What the API does

| Route | Purpose |
| --- | --- |
| `POST /api/checkout` | Creates a Stripe Checkout Session |
| `GET /api/session` | Reads a finished session for the success page |
| `POST /api/portal` | Opens the Stripe Customer Portal for a monthly subscription |
| `POST /api/webhook` | Verifies Stripe signatures and stores a fulfillment record |
| `POST /api/subscribe` | Saves an email signup |
| `POST /api/contact` | Saves a contact message |

Monthly checkout uses `mode=subscription`. Gifts use `mode=payment`. The browser never sees the API key. Card numbers stay on Stripe’s hosted page.

Demo mode is any request where `STRIPE_SECRET_KEY` or that product’s Price ID is missing. The button shows a notice and no session is created. Signups and contact messages return a clear “not saved” message when `NORTHSTAR_KV` is missing. The webhook returns HTTP 500 in that case so Stripe retries after you bind KV. Don’t ship real orders until the webhook is storing events.

Fulfillment is recorded only when `payment_status` is not `unpaid`. `checkout.session.completed` can arrive before a delayed payment method actually pays; those stay unfulfilled until `checkout.session.async_payment_succeeded`. The street address is left in Stripe. KV stores city, state, postal code, and name.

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
   - Framework preset: **Astro**
   - Build command: `npm run build`
   - Build output directory: `dist`
4. Don’t add Stripe secrets in the build command. The functions read them at request time, so a rebuild is not required when you rotate a key. You do need a new deployment after you first attach the KV binding.
5. Save and deploy. The first deploy will be in demo mode, which is what you want until the steps below are done.

### Domain

1. Add `northstarcrate.com` to this Cloudflare account if it isn’t already (domain registration or a nameserver change).
2. Open the Pages project → **Custom domains** → set up `northstarcrate.com`.
3. Add `www.northstarcrate.com` and redirect it to the apex. Pages will provision the certificate.
4. Wait until the domain shows as active before you create the live Stripe webhook. Preview URLs (`*.pages.dev`) are fine for sandbox payments.

### KV for signups, messages, and orders

1. In the dashboard, create a KV namespace. Name it something like `northstar-crate`.
2. Open the Pages project → **Settings → Bindings → Add → KV namespace**.
3. Variable name: `NORTHSTAR_KV`. Bind the namespace for both Production and Preview.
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
3. **Northstar Crate 3-Month Gift** — one-time Price, $165 USD.
4. **Northstar Crate 6-Month Gift** — one-time Price, $330 USD.

Copy each Price ID (`price_...`). If you later raise the monthly box to $65 or $79, add a new recurring Price and update `STRIPE_PRICE_MONTHLY` and `amountCents`. Leave the old Price in place so current subscribers are not moved by accident.

Create a restricted key (it starts with `rk_`) instead of a secret key (`sk_`). Give it only:

- Checkout Sessions: Write
- Customers: Write
- Prices: Read
- Products: Read
- Subscriptions: Write
- Billing portal sessions: Write

If a call returns 403, add only the permission named in that error. Use a sandbox key on Preview and a live key on Production. Store it as an encrypted environment variable, not in git. In the Pages project go to **Settings → Environment variables** and add:

| Name | Value |
| --- | --- |
| `STRIPE_SECRET_KEY` | The restricted key. The variable name is historical; put the `rk_` key here. |
| `STRIPE_PRICE_MONTHLY` | Monthly Price ID |
| `STRIPE_PRICE_GIFT` | Gift crate Price ID |
| `STRIPE_PRICE_GIFT_3` | 3-month Price ID |
| `STRIPE_PRICE_GIFT_6` | 6-month Price ID |
| `STRIPE_WEBHOOK_SECRET` | Signing secret from the webhook endpoint (`whsec_...`) |
| `STRIPE_API_VERSION` | Optional. Defaults to `2026-11-18.endive`. Set this only if Stripe rejects that version. |

Set them for Production and, with sandbox values, for Preview. Never put a live key on Preview.

Checkout collects a U.S. shipping address, a billing address, and a phone number. Stripe Checkout can’t limit the address to the lower 48, only to the country. Alaska and Hawaii can still be entered. Don’t ship those, and write the customer. The submit button tells them the card is charged today and the first crate ships in January 2027.

Promotion codes are enabled. Create codes in the Dashboard when you want them; no code change is required.

### Customer portal

Monthly subscribers need a way to cancel. In Stripe, open **Settings → Billing → Customer portal** and allow customers to cancel subscriptions and update their payment method. Pausing a subscription is the closest Dashboard switch to “skip a month.” Until that’s on, skipping is the email to hello@northstarcrate.com described on the shipping page. The success page shows **Manage billing** after a paid subscription checkout. The portal link is also in Stripe’s receipt once the portal is configured.

### Webhook

Fulfillment does not happen on the success page. A customer can pay and never land there. In the sandbox, then again in live mode:

1. Developers → Webhooks → Add endpoint.
2. Endpoint URL: `https://northstarcrate.com/api/webhook`
3. Select these events:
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

Use Stripe’s test card `4242 4242 4242 4242`, any future expiry, and any CVC. Confirm a monthly session says “Subscribe,” a gift says “Pay,” the success page shows the product, and a KV `order:` key appears after the webhook. Then repeat once with the live restricted key and a real card you can refund.

### Launch checklist

- Prices in `src/config/products.ts` match the Stripe Prices.
- Production uses a live restricted key. Preview uses a sandbox key.
- `NORTHSTAR_KV` is bound in Production, and a test signup shows up in KV.
- The live webhook secret is set, a test event returns 200, and an `order:` record exists.
- Customer portal cancellation is on.
- Placeholder maker photos are replaced, or you’re comfortable launching with the badges.
- A lawyer has replaced the privacy and terms placeholders.
- `northstarcrate.com` is the Pages custom domain and `www` redirects to it.
- You know Alaska and Hawaii orders have to be caught by hand.
- Stripe Tax is either fully registered or left off.

## Project map

```
src/config/products.ts     prices
src/pages/                 the site
functions/api/[[path]].ts  Cloudflare Pages Function entry
src/server/                checkout, webhook, signup
public/                    favicon, social image, maker placeholders
```

Company email: hello@northstarcrate.com.
