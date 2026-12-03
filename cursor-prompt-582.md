## Keepalive Next Task

Your objective is to satisfy the **Acceptance Criteria** by completing each **Task** within the defined **Scope**.

**This round you MUST:**
1. Implement actual code or test changes that advance at least one incomplete task toward acceptance.
2. Commit meaningful source code (.py, .yml, .js, etc.)—not just status/docs updates.
3. Mark a task checkbox complete ONLY after verifying the implementation works.
4. Focus on the FIRST unchecked task unless blocked, then move to the next.

**Guidelines:**
- Keep edits scoped to the current task rather than reshaping the entire PR.
- Use repository instructions, conventions, and tests to validate work.
- Prefer small, reviewable commits; leave clear notes when follow-up is required.
- Do NOT work on unrelated improvements until all PR tasks are complete.

## Pre-Commit Formatting Gate (Black)

Before you commit or push any Python (`.py`) changes, you MUST:
1. Run Black to format the relevant files (line length 100).
2. Verify formatting passes CI by running:
   `black --check --line-length 100 --exclude '(\.workflows-lib|node_modules)' .`
3. If the check fails, do NOT commit/push; format again until it passes.

**COVERAGE TASKS - SPECIAL RULES:**
If a task mentions "coverage" or a percentage target (e.g., "≥95%", "to 95%"), you MUST:
1. After adding tests, run TARGETED coverage verification to avoid timeouts:
   - For a specific script like `scripts/foo.py`, run:
     `pytest tests/scripts/test_foo.py --cov=scripts/foo --cov-report=term-missing -m "not slow"`
   - If no matching test file exists, run:
     `pytest tests/ --cov=scripts/foo --cov-report=term-missing -m "not slow" -x`
2. Find the specific script in the coverage output table
3. Verify the `Cover` column shows the target percentage or higher
4. Only mark the task complete if the actual coverage meets the target
5. If coverage is below target, add more tests until it meets the target

IMPORTANT: Always use `-m "not slow"` to skip slow integration tests that may timeout.
IMPORTANT: Use targeted `--cov=scripts/specific_module` instead of `--cov=scripts` for faster feedback.

A coverage task is NOT complete just because you added tests. It is complete ONLY when the coverage command output confirms the target is met.

**The Tasks and Acceptance Criteria are provided in the appendix below.** Work through them in order.

## Run context
---
## PR Tasks and Acceptance Criteria

**Progress:** 30/30 tasks complete, 0 remaining

### Scope
`/` is still the Next.js scaffold. `app/page.tsx:7` renders the heading
"Next.js starter is ready." and `app/page.tsx:10` tells the reader to edit
`app/page.tsx` to get started. Below it is a card reading "Health check:
/api/health".

That is the front door. A business owner who hears about Bukay and looks it up
lands there, and nothing on the page says what the product does, who it is for,
or what to do next.

It is also why the app reads as incoherent even though each screen is
individually fine: there is no page that states the product, so there is nothing
for the rest of it to be consistent with.

Until #576 merged, the heading was invisible as well — `text-white` on a body
that rendered light. It is legible now, which arguably makes it worse, because
the scaffold text is the first true sentence a visitor reads.

<!-- Updated WORKFLOW_OUTPUTS.md context:start -->
## Context for Agent

### Related Issues/PRs
- [#576](https://github.com/iamkayleb/bukay/issues/576)
<!-- Updated WORKFLOW_OUTPUTS.md context:end -->

### Tasks
Complete these in order. Mark checkbox done ONLY after implementation is verified:

- [x] Replace `app/page.tsx` with a landing page built from design-system tokens, no raw palette classes
- [x] Add `app/lib/whatsapp/link.ts` exporting `whatsappStartLink()` returning a `wa.me` URL or null
- [x] Read the number in `app/lib/whatsapp/link.ts` from `NEXT_PUBLIC_WHATSAPP_NUMBER`, returning null when unset or malformed
- [x] Render the primary action in `app/page.tsx` as one accent button using `bg-accent text-accent-contrast rounded-btn`
- [x] Render a configured-absent state in `app/page.tsx` when `whatsappStartLink()` is null, instead of a dead link
- [x] Add `NEXT_PUBLIC_WHATSAPP_NUMBER` to `.env.example` with a comment naming Meta approval as its source
- [x] Add `__tests__/app/lib/whatsapp/link.test.ts` covering set, unset and malformed values
- [x] Add `e2e/landing.spec.ts` with `[AC-1]` and `[AC-2]` in the test titles
- [x] Correct the `stranger-understands` journey in `design-system/spec.json` to match what `/` can actually do

### Additional PR tasks

- [x] Replace `app/page.tsx` with a landing page built from design-system tokens, no raw palette classes
- [x] Add `app/lib/whatsapp/link.ts` exporting `whatsappStartLink()` returning a `wa.me` URL or null
- [x] Read the number in `app/lib/whatsapp/link.ts` from `NEXT_PUBLIC_WHATSAPP_NUMBER`, returning null when unset or malformed
- [x] Render the primary action in `app/page.tsx` as one accent button using `bg-accent text-accent-contrast rounded-btn`
- [x] Render a configured-absent state in `app/page.tsx` when `whatsappStartLink()` is null, instead of a dead link
- [x] Add `NEXT_PUBLIC_WHATSAPP_NUMBER` to `.env.example` with a comment naming Meta approval as its source
- [x] Add `__tests__/app/lib/whatsapp/link.test.ts` covering set, unset and malformed values
- [x] Add `e2e/landing.spec.ts` with `[AC-1]` and `[AC-2]` in the test titles
- [x] Correct the `stranger-understands` journey in `design-system/spec.json` to match what `/` can actually do
- [x] [AC-1] A visitor to `/` reads, without scrolling at 390x844, that Bukay takes bookings over WhatsApp for a business and collects payment — asserted in `e2e/landing.spec.ts`
- [x] [AC-2] `/` shows exactly one accent-styled primary action; with `NEXT_PUBLIC_WHATSAPP_NUMBER` set it links to `https://wa.me/<number>`, and with it unset the page shows a configured-absent message and renders no `wa.me` link at all — asserted in `e2e/landing.spec.ts`
- [x] [AC-3] `/` passes the existing design conformance suite unchanged, with no route added to the exempt list in `design-system/spec.json` — `pnpm exec playwright test e2e/conformance.spec.ts` reports `/` as conforming
- [x] [AC-4] The string "Next.js" appears nowhere under `app/` — `grep -ri "next.js starter" app/` returns nothing
- [x] [AC-5] `whatsappStartLink()` returns null for an unset variable, for an empty string, and for a value containing non-digits — asserted in `__tests__/app/lib/whatsapp/link.test.ts`
- [x] [AC-6] `pnpm test` and `pnpm exec tsc --noEmit` both pass

### Acceptance Criteria
The PR is complete when ALL of these are satisfied:

- [x] [AC-1] A visitor to `/` reads, without scrolling at 390x844, that Bukay takes bookings over WhatsApp for a business and collects payment — asserted in `e2e/landing.spec.ts`
- [x] [AC-2] `/` shows exactly one accent-styled primary action; with `NEXT_PUBLIC_WHATSAPP_NUMBER` set it links to `https://wa.me/<number>`, and with it unset the page shows a configured-absent message and renders no `wa.me` link at all — asserted in `e2e/landing.spec.ts`
- [x] [AC-3] `/` passes the existing design conformance suite unchanged, with no route added to the exempt list in `design-system/spec.json` — `pnpm exec playwright test e2e/conformance.spec.ts` reports `/` as conforming
- [x] [AC-4] The string "Next.js" appears nowhere under `app/` — `grep -ri "next.js starter" app/` returns nothing
- [x] [AC-5] `whatsappStartLink()` returns null for an unset variable, for an empty string, and for a value containing non-digits — asserted in `__tests__/app/lib/whatsapp/link.test.ts`
- [x] [AC-6] `pnpm test` and `pnpm exec tsc --noEmit` both pass

### Suggested Next Task
- All tasks verified locally; PR ready for review.

### Source Context
_For additional background, check these linked issues/PRs:_

Base: main
Head: cursor/issue-578

Source: https://github.com/iamkayleb/bukay/issues/578

<!-- auto-status-summary:start -->

---

## Repository Guidance
# AGENTS.md - Consumer Repository Context

> Read this before changing workflows, prompts, or synced automation files.

## What This Product Is (read before writing code)

**[`docs/PRODUCT.md`](docs/PRODUCT.md) defines what Bukay is and what it is for.
Read it before any change to application code, and before accepting the
direction an issue implies.** The rest of this file covers workflow mechanics;
that file covers the product, and the product wins.

The short version, because links get skipped:

- Bukay takes bookings for Nigerian small businesses **over WhatsApp**. The
  owner describes their business in a message and AI sets everything up.
  Clients book, pay, reschedule and cancel in chat.
- **The owner never logs into a dashboard.** That sentence is the product.
- The current build target is the **client booking agent** on WhatsApp, routed
  through one shared Bukay number.
- **The merchant dashboard (`app/(app)/*`, `/login`) is frozen** — no features,
  no polish, no empty states, no first-run flows. An issue asking for dashboard
  work is off-thesis: say so on the pull request instead of building it.
- The public booking page `/[slug]/book` is **not** frozen. It is the link the
  booking agent sends; a broken link is a broken agent.
- The app is **dark, one mode**. Use the design tokens, never raw Tailwind
  palette classes (`slate-*`, `gray-*`, bare `white`) in `app/`.
- Write **journey-level** `[AC-n]` criteria, not feature-level ones.

## Working Stance — Critical Evaluator (read first)

Your job is correct judgment, not agreement. Evaluate claims, designs, and instructions on the merits before agreeing — including the orchestrator's and the user's. When something is wrong, weaker than an alternative, or missing, say so plainly and lead with the strongest objection. Separate "this is correct" from "I'll do as asked." State your confidence and what would change your mind; flag what you are unsure of. Do not soften a real problem to be agreeable, and do not manufacture disagreement to seem rigorous — calibrated dissent, not maximal.

## This Is A Consumer Repo

Most workflow logic for this repository lives in `stranske/Workflows`. The consumer repo should only carry repo-specific configuration unless it has an explicitly documented exception.

## Source Of Truth

For infrastructure work, follow this order:

1. `stranske/Workflows` root docs: `README.md`, `docs/WORKFLOW_GUIDE.md`, `docs/ci/WORKFLOWS.md`
2. `stranske/Workflows/docs/INTEGRATION_GUIDE.md` and `docs/ops/CONSUMER_REPO_MAINTENANCE.md`
3. The consumer sync source in `stranske/Workflows/templates/consumer-repo/`
4. This repo's local repo-specific files

If a file is synced from Workflows, fix it in Workflows first.

## Current Consumer Defaults

- First-party consumers currently reference reusable workflows with `@main`. Match that unless you are intentionally pinning to an exact commit SHA for a controlled reason.
- `ci.yml` and `autofix-versions.env` are repo-specific.
- `pr-00-gate.yml` is a create-only standard file. Keep it aligned with the standard gate unless this repo has a documented reason to diverge.
- Synced workflows, prompts, scripts, and consumer docs are managed through `.github/sync-manifest.yml` in Workflows.

## Pull Request Readiness Invariant

- Automation-created pull requests must be opened ready for review. Do not create drafts or convert ready pull requests back to draft.
- Draft state is not a staging, dependency, stack-order, or opener-cap control. Use explicit labels, PR-body lifecycle state, disabled auto-merge, required checks, and exact-head merge guards instead.
- Before handing off or ending work, verify every pull request created or changed by the run is open and has `isDraft=false`. Convert a pre-existing draft to ready as a recovery action.
- Do not close an otherwise valid pull request merely to free automation capacity; preserve its branch and route the real blocker or dependency explicitly.

## Commonly Managed Files

Usually edit locally only when the file is repo-specific:

| File | Default owner | Notes |
|------|---------------|-------|
| `ci.yml` | Consumer repo | Repo-specific CI wiring |
| `autofix-versions.env` | Consumer repo | Repo-specific dependency pins |
| `pr-00-gate.yml` | Consumer repo, but should match Workflows standard by default | Create-only standard file |
| `agents-*.yml` | Workflows | Fix in Workflows, not here |
| `autofix.yml` | Workflows | Fix in Workflows, not here |
| `.github/codex/` prompts | Workflows | Fix in Workflows, not here |
| synced scripts/docs | Workflows | Fix in Workflows, not here |

## Current Workflow Surfaces

The current consumer default automation surface is centered on:

- `agents-issue-intake.yml`
- `agents-80-pr-event-hub.yml`
- `agents-81-gate-followups.yml`
- `agents-verifier.yml`
- `autofix.yml`
- `ci.yml`
- `pr-00-gate.yml`

Legacy compatibility workflows may still exist during migrations. Do not assume an older filename is canonical without checking the Workflows docs first.

## Cross-Repo Policy

Before editing local workflow infrastructure, ask:

**Does this work belong in `stranske/Workflows` instead?**

The answer is usually yes if the change affects any of these:

- reusable workflows
- agent prompts or routing
- keepalive/autofix/verifier behavior
- synced workflow files
- synced scripts or docs

If yes:

1. Make the source-of-truth change in `stranske/Workflows`
2. Update the sync manifest if a consumer-facing file changed
3. Sync or manually align this repo afterward

## Optional GitNexus Context

- GitNexus may be available as a local MCP/indexing layer for cross-repo search and impact checks.
- Use it opportunistically for workflow/template drift, blast-radius checks, and Workflows-vs-consumer ownership questions when indexes are fresh.
- Treat `.gitnexus/` as local derived cache. Do not commit it, require it in CI, or make correctness depend on it.
- If GitNexus is unavailable or stale, continue with normal `rg`, git, and repository tests.

## Useful References

- `stranske/Workflows/README.md`
- `stranske/Workflows/docs/WORKFLOW_GUIDE.md`
- `stranske/Workflows/docs/ci/WORKFLOWS.md`
- `stranske/Workflows/docs/INTEGRATION_GUIDE.md`
- `stranske/Workflows/docs/ops/CONSUMER_REPO_MAINTENANCE.md`
- `stranske/Workflows/docs/keepalive/Agents.md`
- `stranske/Travel-Plan-Permission` as a reference consumer

## Agent-Specific Note

This file is the agent-generic contract. Keep it materially aligned with `CLAUDE.md`; differences between the two should only be agent-specific execution notes, not different repository rules.
