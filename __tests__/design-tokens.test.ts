import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/**
 * The design system must be enforceable, not advisory.
 *
 * `docs/PRODUCT.md` says the app is dark, one mode, built from design tokens.
 * The repository said otherwise: 6 token usages against 424 hard-coded Tailwind
 * palette classes. Pages written dark sat inside a body declared light, so
 * `/login` rendered its `<h1>` as `text-white` on white -- present in the
 * accessibility tree, invisible on screen -- and `/[slug]/book`, the page the
 * booking agent sends people to, showed grey slabs on a white background.
 *
 * A rule with no check that can fail is not a rule. This is the check.
 *
 * It is a RATCHET, not a cliff. Converting every existing file at once is a
 * separate piece of work, and the merchant dashboard is frozen besides
 * (`app/(app)/*`, `app/login`), so its violations can never be paid down. Each
 * surface below carries the count it had when this guard was written. New code
 * may not raise a count. Converting a file lowers one, and the budget should be
 * lowered with it -- that is the ratchet turning.
 */

/** Raw Tailwind palette classes. Use the design tokens instead. */
const RAW_PALETTE =
  /\b(?:text|bg|border|ring|divide|from|via|to|outline|shadow|accent|caret|decoration|fill|stroke)-(?:slate|gray|zinc|neutral|stone|emerald|white|black)(?:-\d{2,3})?\b/g;

/**
 * Violations allowed per surface, as counted on 2 December 2026.
 *
 * `app/(app)` and `app/login` are the frozen merchant dashboard. Their budgets
 * are permanent: the freeze means nobody will convert them, and that is fine.
 * The others are debt to pay down.
 */
const BUDGET: Record<string, number> = {
  "app/(app)": 294, // frozen dashboard -- permanent
  "app/login": 0, // converted -- the one frozen page on the demo path
  "app/[slug]": 109, // public booking page -- the agent's link; convert this
  "app/page.tsx": 0, // landing -- design tokens only
  "app/globals.css": 0, // converted -- the theme is set from tokens here now
};

function filesUnder(target: string): string[] {
  const abs = path.resolve(process.cwd(), target);
  let stat;
  try {
    stat = statSync(abs);
  } catch {
    return [];
  }
  if (stat.isFile()) return [abs];

  const out: string[] = [];
  for (const entry of readdirSync(abs, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const child = path.join(abs, entry.name);
    if (entry.isDirectory()) out.push(...filesUnder(path.relative(process.cwd(), child)));
    else if (/\.(tsx?|jsx?|css)$/.test(entry.name)) out.push(child);
  }
  return out;
}

/**
 * Strip block comments before matching.
 *
 * Without this the guard fires on prose. `app/globals.css` explains the
 * light/dark collision by naming the class that caused it, and that mention
 * counted as a usage. A rule that punishes documenting the rule teaches people
 * to write worse comments.
 *
 * Block comments only. Stripping `//` to end-of-line would eat the rest of any
 * line holding a URL, since `"https://..."` is not a comment.
 */
function stripBlockComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "");
}

function countViolations(target: string): { total: number; byFile: Map<string, number> } {
  const byFile = new Map<string, number>();
  let total = 0;
  for (const file of filesUnder(target)) {
    const matches = stripBlockComments(readFileSync(file, "utf8")).match(RAW_PALETTE);
    if (!matches?.length) continue;
    byFile.set(path.relative(process.cwd(), file), matches.length);
    total += matches.length;
  }
  return { total, byFile };
}

describe("design tokens", () => {
  for (const [surface, budget] of Object.entries(BUDGET)) {
    it(`${surface} introduces no new raw palette classes`, () => {
      const { total, byFile } = countViolations(surface);
      const worst = [...byFile.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([f, n]) => `    ${n.toString().padStart(4)}  ${f}`)
        .join("\n");

      expect(
        total,
        `${surface} has ${total} raw Tailwind palette classes, budget ${budget}.\n` +
          `Use the design tokens (bg-surface, text-ink, border-default, rounded-card,\n` +
          `text-ds-*) instead of slate-*/gray-*/white. See docs/PRODUCT.md.\n` +
          `Worst files:\n${worst}`
      ).toBeLessThanOrEqual(budget);
    });
  }

  it("a surface that is not listed starts at zero", () => {
    // New top-level route groups inherit no debt. This is what stops the
    // budget table being a loophole for the next directory someone adds.
    const known = new Set(["(app)", "login", "[slug]", "page.tsx", "globals.css"]);
    const unlisted = readdirSync(path.resolve(process.cwd(), "app"), {
      withFileTypes: true,
    })
      .filter((e) => !known.has(e.name) && !e.name.startsWith("."))
      .map((e) => `app/${e.name}`);

    for (const surface of unlisted) {
      const { total, byFile } = countViolations(surface);
      expect(
        total,
        `${surface} is not in the budget table, so it must use design tokens only. ` +
          `Found ${total} raw palette classes in ${byFile.size} file(s). See docs/PRODUCT.md.`
      ).toBe(0);
    }
  });

  it("the budgets are not stale by more than they need to be", () => {
    // If a surface comes in well under budget, the budget should be lowered so
    // the ratchet keeps its grip. Slack of 10 is tolerance for churn.
    for (const [surface, budget] of Object.entries(BUDGET)) {
      const { total } = countViolations(surface);
      expect(
        total,
        `${surface} is at ${total} against a budget of ${budget}. Lower the budget ` +
          `in this file to ${total} so the ratchet keeps its grip.`
      ).toBeGreaterThan(budget - 10);
    }
  });
});
