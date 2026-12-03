## Progress: 30/30 tasks complete

### Tasks (verified)

- [x] Replace `app/page.tsx` with a landing page built from design-system tokens, no raw palette classes
- [x] Add `app/lib/whatsapp/link.ts` exporting `whatsappStartLink()` returning a `wa.me` URL or null
- [x] Read the number from `NEXT_PUBLIC_WHATSAPP_NUMBER`, returning null when unset or malformed
- [x] Render the primary action as one accent button (`bg-accent text-accent-contrast rounded-btn`)
- [x] Render configured-absent state when `whatsappStartLink()` is null
- [x] Add `NEXT_PUBLIC_WHATSAPP_NUMBER` to `.env.example` with Meta approval comment
- [x] Add `__tests__/app/lib/whatsapp/link.test.ts` (set, unset, malformed)
- [x] Add `e2e/landing.spec.ts` with `[AC-1]` and `[AC-2]` in titles
- [x] Correct `stranger-understands` journey in `design-system/spec.json`

### Acceptance criteria (verified)

- [x] `[AC-1]` — `pnpm exec playwright test e2e/landing.spec.ts` (390×844 viewport)
- [x] `[AC-2]` — landing e2e + `__tests__/app/page.test.tsx` (configured / unconfigured CTA)
- [x] `[AC-3]` — `pnpm exec playwright test e2e/conformance.spec.ts` (6 passed, `/` conforming)
- [x] `[AC-4]` — `grep -ri "next.js starter" app/` — no matches
- [x] `[AC-5]` — `__tests__/app/lib/whatsapp/link.test.ts`
- [x] `[AC-6]` — `pnpm test` (561 tests), `pnpm exec tsc --noEmit`

### This round

- Re-verified landing implementation on `cursor/issue-578`.
- Extended `__tests__/app/page.test.tsx` to assert product copy, design tokens, and both WhatsApp CTA states via SSR markup.