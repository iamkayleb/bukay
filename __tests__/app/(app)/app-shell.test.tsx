import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  usePathname: () => "/today",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import { AppShell } from "@/app/(app)/components/app-shell";

function classesOf(html: string, testId: string): string[] {
  const match = html.match(new RegExp(`<[^>]*data-testid="${testId}"[^>]*>`));
  expect(match, `element with data-testid="${testId}"`).not.toBeNull();
  const cls = match![0].match(/class="([^"]*)"/);
  return cls ? cls[1].split(/\s+/) : [];
}

function render(tenantName = "Ada's Salon") {
  return renderToStaticMarkup(
    <AppShell tenantName={tenantName} userPhone="+2348000000000">
      <p>content</p>
    </AppShell>
  );
}

describe("AppShell at phone width", () => {
  it("hides the sidebar below md so it does not reserve width on a phone", () => {
    const classes = classesOf(render(), "app-shell-sidebar");
    expect(classes).toContain("hidden");
    expect(classes).toContain("md:block");
  });

  it("lets the content column shrink below its children's min-content width", () => {
    const classes = classesOf(render(), "app-shell-content");
    expect(classes).toContain("flex-1");
    expect(classes).toContain("min-w-0");
    expect(render()).toMatch(/<main class="[^"]*\bmin-w-0\b[^"]*"/);
  });

  it("offers the drawer toggle and keeps sign out reachable with a long tenant name", () => {
    const html = render("A".repeat(120));
    expect(html).toContain('aria-label="Open navigation menu"');
    expect(classesOf(html, "tenant-name")).toContain("truncate");
    expect(html).toMatch(/<div class="flex shrink-0 items-center gap-3">/);
    expect(html).toContain("Sign out");
  });

  it("sets no fixed or minimum width wider than a 390px viewport", () => {
    const html = render();
    expect(html).not.toMatch(/\bmin-w-\[(?:39[1-9]|[4-9]\d\d|\d{4,})px\]/);
    expect(html).not.toMatch(/\bw-\[(?:39[1-9]|[4-9]\d\d|\d{4,})px\]/);
    expect(html).not.toMatch(/(?:^|[\s"])min-w-(?:screen-|xl|2xl|3xl|4xl|5xl|6xl|7xl)/);
  });
});
