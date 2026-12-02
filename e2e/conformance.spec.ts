import { expect, test, type Page } from "@playwright/test";

import spec from "../design-system/spec.json";

/**
 * Design conformance — the design spec, enforced in a real browser.
 *
 * `design-system/spec.json` is the source. `docs/PRODUCT.md` quotes it so an
 * agent reads the rules as prose; this file imports it so a browser checks
 * them. One source, two readers, no drift between what is written and what is
 * enforced.
 *
 * Why this exists
 * ===============
 * Every issue on this repository was specified correctly and built correctly,
 * and the result did not look like one product. `/login` rendered its `<h1>` as
 * `text-white` on a light body — present in the accessibility tree, invisible
 * on screen — and `/[slug]/book`, the page the booking agent sends people to,
 * showed grey slabs on white. Meanwhile `[AC-2] every merchant page is exactly
 * as wide as a 390px viewport` passed, because width was all it asserted.
 *
 * What this cannot do
 * ===================
 * It enforces compliance, not quality. A page can satisfy every rule here and
 * still be ugly or be the wrong layout for the task. A green run means "not
 * broken", never "good".
 *
 * Adding a rule
 * =============
 * Write a deliberate violation first and watch the rule catch it. A conformance
 * suite that cannot fail is worse than none, because it reports that the design
 * is fine.
 */

const BROWSER_DEFAULT_BG = [255, 255, 255];

/** Relative luminance, per WCAG 2.1. */
function luminance([r, g, b]: number[]): number {
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrastRatio(a: number[], b: number[]): number {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
}

/** `null` for a fully transparent colour, so callers can decide what it means. */
function parseRgb(value: string): number[] | null {
  const match = value.match(/rgba?\(([^)]+)\)/);
  if (!match) return null;
  const parts = match[1].split(",").map((p) => parseFloat(p.trim()));
  if (parts.length < 3 || parts.some(Number.isNaN)) return null;
  if (parts.length >= 4 && parts[3] === 0) return null;
  return parts.slice(0, 3);
}

type Audit = {
  bodyBackground: string;
  text: { snippet: string; color: string; background: string; tag: string }[];
  smallTargets: { label: string; width: number; height: number }[];
  scrollWidth: number;
  innerWidth: number;
};

/**
 * Everything the rules need, collected in one pass in the page.
 *
 * `backgroundOf` walks ancestors for the first element that actually paints,
 * because `background-color` on the element itself is usually transparent and
 * tells you nothing about what the text sits on.
 */
async function audit(page: Page, path: string, minTouch: number): Promise<Audit> {
  await page.goto(path, { waitUntil: "networkidle" }).catch(() => {});
  await page.waitForLoadState("domcontentloaded");

  return page.evaluate((minTouchPx) => {
    const backgroundOf = (start: Element): string => {
      let node: Element | null = start;
      while (node) {
        const bg = getComputedStyle(node).backgroundColor;
        if (bg && !/rgba\(0, 0, 0, 0\)|transparent/.test(bg)) return bg;
        node = node.parentElement;
      }
      return getComputedStyle(document.documentElement).backgroundColor;
    };

    const text: Audit["text"] = [];
    const smallTargets: Audit["smallTargets"] = [];

    for (const el of Array.from(document.querySelectorAll("*"))) {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      if (style.opacity === "0") continue;

      // Direct text only, so the colour is attributed to the element that owns
      // it rather than to every ancestor that contains it.
      const own = Array.from(el.childNodes)
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent?.trim() ?? "")
        .join(" ")
        .trim();

      if (own.length > 1) {
        text.push({
          snippet: own.slice(0, 48),
          color: style.color,
          background: backgroundOf(el),
          tag: el.tagName.toLowerCase(),
        });
      }

      const tappable =
        /^(button|a)$/i.test(el.tagName) ||
        el.getAttribute("role") === "button" ||
        (el.tagName === "INPUT" && /^(submit|button)$/i.test(el.getAttribute("type") ?? ""));
      if (tappable) {
        const box = el.getBoundingClientRect();
        if (box.width > 0 && box.height > 0 && box.height < minTouchPx) {
          smallTargets.push({
            label: (el.textContent ?? "").trim().slice(0, 32) || el.tagName.toLowerCase(),
            width: Math.round(box.width),
            height: Math.round(box.height),
          });
        }
      }
    }

    return {
      bodyBackground: getComputedStyle(document.body).backgroundColor,
      text,
      smallTargets,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    };
  }, minTouch);
}

test.use({ viewport: { width: spec.viewport.width, height: spec.viewport.height } });

for (const route of spec.routes.enforced) {
  test(`[AC-DESIGN] ${route.path} (${route.name}) conforms to the design spec`, async ({
    page,
  }) => {
    const result = await audit(page, route.path, spec.rules.minTouchTargetPx.value);
    const violations: string[] = [];

    const bodyRgb = parseRgb(result.bodyBackground);

    if (spec.rules.explicitBackground.value && !bodyRgb) {
      violations.push(
        `body declares no background (${result.bodyBackground}) — it renders on the ` +
          `browser default, which is white`
      );
    }

    if (bodyRgb) {
      const isDark = luminance(bodyRgb) < 0.5;
      if (spec.mode.value === "dark" && !isDark) {
        violations.push(
          `body renders LIGHT (${result.bodyBackground}) but the spec declares mode=dark`
        );
      }
    }

    // Contrast. When nothing in the ancestry paints, the browser paints white —
    // so that is what this measures against. Skipping those cases would make
    // this rule unable to fail on exactly the pages that need it.
    for (const node of result.text) {
      const fg = parseRgb(node.color);
      if (!fg) continue;
      const bg = parseRgb(node.background) ?? BROWSER_DEFAULT_BG;
      const ratio = contrastRatio(fg, bg);
      if (ratio < spec.rules.minContrast.value) {
        violations.push(
          `contrast ${ratio.toFixed(2)}:1 < ${spec.rules.minContrast.value} — ` +
            `<${node.tag}> "${node.snippet}" (${node.color} on ${node.background})`
        );
      }
    }

    for (const target of result.smallTargets) {
      violations.push(
        `tap target ${target.width}×${target.height}px — height below ` +
          `${spec.rules.minTouchTargetPx.value}px — "${target.label}"`
      );
    }

    if (spec.rules.noHorizontalOverflow.value && result.scrollWidth > result.innerWidth) {
      violations.push(`page is ${result.scrollWidth}px wide in a ${result.innerWidth}px viewport`);
    }

    expect(
      violations,
      `${route.path} — ${violations.length} design-spec violation(s):\n` +
        violations.map((v) => `    • ${v}`).join("\n") +
        `\n\n  The spec is design-system/spec.json; the rules are explained in docs/PRODUCT.md.`
    ).toEqual([]);
  });
}

/**
 * The suite must not be able to pass by checking nothing.
 *
 * Every other guard this repository has shipped that could not fail reported
 * health right up until someone looked. This one asserts its own reach.
 */
test("[AC-DESIGN] the conformance suite actually inspects the pages", async ({ page }) => {
  expect(spec.routes.enforced.length, "no routes are enforced").toBeGreaterThan(0);

  const first = spec.routes.enforced[0];
  const result = await audit(page, first.path, spec.rules.minTouchTargetPx.value);

  expect(
    result.text.length,
    `${first.path} yielded no text nodes — the audit is looking at an empty or ` +
      `unreachable page, so every rule above would pass without checking anything`
  ).toBeGreaterThan(0);

  expect(result.innerWidth, "the viewport is not the one the spec declares").toBe(
    spec.viewport.width
  );
});
