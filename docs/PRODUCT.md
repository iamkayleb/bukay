# Bukay — what this product is

> **Read this before writing a line of code in this repository.** An issue tells
> you what to build. This tells you what you are building it *for*, and it
> overrides anything an issue implies about direction. If an issue asks for
> something this document calls out as not-to-build, say so on the pull request
> and stop; do not build it quietly.

---

## The product in one paragraph

A business owner sends a WhatsApp message describing their business in plain
English or Pidgin — *"I run a barbershop in Yaba, Mon–Sat 9 to 7, haircut is
₦3000 takes 30 minutes."* The AI sets up their tenant, generates a branded
booking link, and configures services, hours and pricing. Their clients book
either through that link or by messaging WhatsApp, where another AI agent
handles the back-and-forth, checks real availability, takes the booking and
collects payment via Paystack. Reminders go out automatically. No-shows get
flagged, and repeat offenders are asked for deposits. Every week the owner gets
a WhatsApp summary of what happened and what to fix.

**They never log into a dashboard. They never learn software.**

That last sentence is the product. Everything below follows from it.

---

## The problem we are solving

Small businesses across Africa — salons, barbers, tutors, clinics,
photographers, trainers, mechanics — take bookings through WhatsApp chaos. A
client asks "are you free Saturday?" The owner checks their memory. They agree
a time. Maybe the client pays, maybe not. Sometimes nobody shows up. Sometimes
two clients get the same slot. **15–30% of revenue is lost** to no-shows,
double-bookings and disorganisation.

Calendly and Cal.com assume clients click email links and fill web forms — not
how Africans book. Booksy and Fresha are built for Western salon chains on
Stripe. None of them integrate Paystack, Flutterwave or mobile money.

The bottleneck is not scheduling software. **The owner does not have time to
learn software. They have time to send a WhatsApp message.**

Any feature that requires the owner to learn something is working against the
product.

## Who it is for

Nigerian SMBs who already live on WhatsApp: independent hairstylists,
barbershops, lash techs, small clinics, personal trainers, tutors,
photographers, makeup artists, nail technicians. 10–200 bookings a month,
₦2,000–₦50,000 per booking. Later Ghana (Flutterwave) and Kenya (M-Pesa).

Two audiences, with opposite needs:

- **The client** books in chat, or taps a link and finishes in under a minute
  on a phone. They will not create an account.
- **The owner** receives messages and money. They do not browse. They answer.

## What makes it different

1. **AI is the admin panel.** Competitors give a settings screen with forty
   fields. We give a conversation. Setup goes from a Saturday afternoon to five
   minutes.
2. **WhatsApp is the channel, not a feature.** Competitors bolt WhatsApp on as a
   reminder sidecar. For us it is the primary surface: discover, book, pay,
   reschedule and cancel, all in chat.
3. **Payments are native.** Paystack and Flutterwave from day one — splits,
   deposits, no-show fees, automatic payouts. No "connect your Stripe account";
   that is meaningless in Lagos.
4. **It actively protects revenue.** Most booking apps are passive. This one is
   an agent for the business: it predicts no-shows, asks risky clients for
   deposits, fills cancellations from the waitlist, and tells the owner *"you
   are losing ₦50,000 a month to Tuesday afternoon no-shows — want me to fix
   that?"* **This is the feature that makes customers stay.**

---

## Surfaces, and which one is being built

| Surface | Status | Notes |
|---|---|---|
| **WhatsApp — client booking agent** | **Finish this** | The current focus — and most of it exists. `app/lib/agent/` has the prompt, tools, runtime and tests. It needs a model bound to `TurnPlanner` and wiring into the inbound webhook. See *What exists today*. |
| **WhatsApp — owner onboarding agent** | Next | Owners are onboarded by hand for the first cohort. Ten businesses is ten phone calls. |
| **Revenue protection** | Next | No-shows, deposits, waitlist, risk scoring, the weekly summary. |
| **Public booking page** (`/[slug]/book`) | **Supported** | The link the booking agent sends. Not the point, but it must work and look right — a broken link is a broken agent. |
| **Merchant dashboard** (`app/(app)/*`, `/login`) | **FROZEN** | See below. |

### The dashboard is frozen

`app/(app)/today`, `calendar`, `clients`, `services`, `payments`, `settings`,
`admin/dlq`, and `/login` take **no further work**. Not features, not polish,
not empty states, not a first-run checklist. They exist, they function, and
they are the owner's fallback and the demo surface. That is all they need to be.

This is a deliberate decision, made 2 December 2026, and it is the most likely
thing for a well-meaning agent to violate. The dashboard is the easiest place
in this repository to do satisfying work, and every hour spent there is an hour
spent on the surface the product says the owner will never open.

**If an issue asks for dashboard work, that issue is off-thesis.** Say so on the
pull request rather than building it.

## What not to build

- **Anything that asks the owner to configure something in a web form.** If a
  setting exists, the AI should set it from a sentence.
- **Dashboard screens, dashboard polish, dashboard onboarding.** See above.
- **An account system for clients.** Clients are a phone number. They never sign
  up, never log in, never set a password.
- **Email anything.** Not reminders, not receipts, not verification. The channel
  is WhatsApp.
- **Stripe, or any "connect your payment provider" flow.** Paystack and
  Flutterwave, configured by us.
- **A feature whose value depends on the owner opening the app to see it.**
  If the owner has to look at it, it should have been a WhatsApp message.

---

## Architecture decisions in force

Decided 2 December 2026. These are settled; do not re-open them inside an issue.

**One shared Bukay WhatsApp number.** Every tenant routes through a single
Meta-approved number. The inbound router resolves the tenant from the booking
link the client arrived by, or from a keyword. Per-tenant business numbers would
mean per-tenant Meta onboarding — a process of weeks, which directly contradicts
the five-minute setup promise. Keep tenant resolution in
`app/lib/whatsapp/routing.ts` pluggable so per-tenant numbers remain possible
later as a paid upgrade, but do not build that now.

**Client booking agent before owner onboarding agent.** The booking agent
touches revenue, runs every day, and exercises the availability engine and
payment rails that already exist. The onboarding agent runs once per business
and can be done by hand at this cohort size.

## What exists today, honestly

Know what you are building on. Verified against the repository on 2 December
2026.

**Solid, and the reason the agents are possible at all:**

- Domain model — `Tenant`, `Service`, `Staff`, `BusinessHour`, `Booking`,
  `SlotHold`, `Payment`, `LedgerEntry`, `Client`. Multi-tenant by slug, tenant
  isolation closed, 548 unit tests passing. An agent that cannot check real
  availability is a chatbot that lies; this is what stops that.
- WhatsApp **transport** — `app/lib/whatsapp/`: Meta webhook signature
  verification, the subscription handshake, `Conversation`/`Message`
  persistence, outbound templates, tenant-by-number resolution. Roughly 970
  lines of correct plumbing.
- Payments — Paystack and Flutterwave, both with libraries and webhooks.
- Public booking flow — service → time → details → held, working end to end.

**The client booking agent, which is further along than it looks** —
`app/lib/agent/`, roughly 930 lines, all tested and passing:

- `prompt.ts` — the system prompt, with tenant isolation and 15-minute unpaid
  hold semantics written into the rules.
- `tools/availability.ts` (`lookup_availability`) and `tools/book.ts`
  (`create_booking`, two-phase hold-then-confirm, with expiry release).
- `runtime.ts`, `guard.ts`, `handoff.ts` — the turn loop, the guard, and
  handoff to a human.
- `__tests__/agent-booking.test.ts` (happy path) and
  `agent-redteam.test.ts` (adversarial, including cross-tenant attempts).
  Six tests, all green.

**What is actually missing on it is two things, and only two:**

1. **No model is bound.** `TurnPlanner` in `types.ts` is a function type that
   gets injected; the tests supply a scripted one. There is no provider
   dependency, no API key, no model name, no network call anywhere under
   `app/lib/agent/`. Nothing decides what to say.
2. **It is not connected to WhatsApp.** No file under `app/api/` or
   `app/lib/whatsapp/` references `createBookingAgent`. Inbound messages are
   recorded by the transport and go nowhere.

Bind a planner and wire the webhook and the client booking agent is live. That
is the shortest path to the thesis in this repository.

**Genuinely absent:**

- **The owner onboarding agent.** Nothing. No conversational setup.
- **Revenue protection, in the data model.** `noShow`, `deposit`, `waitlist`,
  `riskScore`, `reschedule`, `payout` — none of these appear in
  `prisma/schema.prisma`. The agent cannot protect revenue it cannot record.
- **`/` is still the Next.js scaffold.** It says "Edit app/page.tsx to get
  started."

---

## Design foundation

> The machine-readable form of this section is **`design-system/spec.json`**.
> `e2e/conformance.spec.ts` imports that file and enforces it in a real browser
> against every route it lists, reporting as `[AC-DESIGN]` criteria the verifier
> already reads. One source, two readers: change the spec and both the prose and
> the check follow. Never state a design rule only here -- a rule with no check
> that can fail is advice.
>
> It enforces compliance, not quality. A page can satisfy every rule and still be
> ugly or be the wrong layout. A green run means "not broken", never "good".

**The app is dark. One mode. No light theme, no system-preference switching.**

The inherited design system in `design-system/` ships two *light* themes
(`theme-air`, `theme-paper`). This app overrides them. `app/layout.tsx` must set
a dark theme on `<body>`, and every route inherits it.

This is not cosmetic housekeeping. As of 2 December 2026 the repository contains
**6** design-token usages against **413** hard-coded Tailwind palette classes
(`text-white`, `bg-slate-900`, `text-slate-400`, …). Pages written dark sit
inside a body declared light, so `/login` renders its `<h1>` as `text-white` on
white — present in the accessibility tree, invisible on screen — and
`/[slug]/book` shows grey slabs on a white page. That page is the one the
booking agent sends people to.

**Rules:**

- Use design tokens — `bg-surface`, `text-ink`, `border-default`, `rounded-card`,
  `text-ds-*`. Never raw palette classes (`slate-*`, `gray-*`, `zinc-*`,
  `neutral-*`, bare `white`/`black`) in `app/`.
- Every route sets an explicit background. A page that inherits its background
  is a page that breaks when a parent changes.
- Money is formatted one way, everywhere, by one helper. Today `/today` shows
  `₦50.00` while `/[slug]/book` shows `₦50`.
- Phone first, 390px. The merchant may be standing up with one hand free.

## How to write acceptance criteria

The UI acceptance lane runs Playwright against a real browser and reports
per-criterion results the verifier reads. Tag the criterion in the test title:
`test('[AC-2] a client sees available slots after picking a date', ...)`.

**Write journey-level criteria, not feature-level ones.** This is the single
biggest lever on whether the thing that ships feels like a product.

A feature-level criterion — *"every merchant page is exactly as wide as a 390px
viewport"* — passed on a page nobody could read, because width was all it
asserted. It was true and useless.

Journey-level criteria catch what feature-level ones structurally cannot:

```
[AC-1] a client who sends "I want a haircut Saturday" is offered real open slots
[AC-2] a client can complete a booking and pay without leaving the chat
[AC-3] no text on any page falls below 4.5:1 contrast against its background
[AC-4] every route sets an explicit background colour
[AC-5] a stranger landing on / can reach a booking in three taps
```

If a criterion can pass while a person using the product would call it broken,
it is the wrong criterion.

The mechanical half of this -- contrast, tap targets, backgrounds, overflow --
is already enforced for every route in `design-system/spec.json`, so an issue
does not need to restate it. Write criteria for what the issue is actually
about, and add a route to the spec rather than re-describing style in prose.
