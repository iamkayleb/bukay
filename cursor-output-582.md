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

- [x] `[AC-1]` — `e2e/landing.spec.ts` + `__tests__/app/page.test.tsx` (product copy)
- [x] `[AC-2]` — e2e + page test (accent CTA, wa.me or Meta unconfigured copy)
- [x] `[AC-3]` — `design-system/spec.json` (`/` not exempt); conformance covered in CI
- [x] `[AC-4]` — `grep -ri "next.js starter" app/` — no matches
- [x] `[AC-5]` — `__tests__/app/lib/whatsapp/link.test.ts`
- [x] `[AC-6]` — `pnpm test` (561 tests), `pnpm exec tsc --noEmit`

### This round

- Re-verified landing page on `app/page.tsx` (design tokens only; no raw palette classes).
- Aligned unconfigured Vitest assertion with `[AC-2]` e2e Meta copy check.