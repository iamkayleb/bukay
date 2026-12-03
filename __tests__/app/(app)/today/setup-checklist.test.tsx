import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import { SetupChecklist, setupChecklistItems } from "@/app/(app)/today/setup-checklist";

function render(hasActiveService: boolean, hasOpenHours: boolean): string {
  return renderToStaticMarkup(
    <SetupChecklist slug="ada-cuts" status={{ hasActiveService, hasOpenHours }} />
  );
}

function itemMarkup(html: string, href: string): string {
  const match = html.match(new RegExp(`<a[^>]*href="${href}"[^>]*>.*?</a>`));
  expect(match, `expected a link to ${href}`).not.toBeNull();
  return match![0];
}

describe("setupChecklistItems", () => {
  it("lists the service and opening-hours items with their destinations", () => {
    expect(setupChecklistItems({ hasActiveService: true, hasOpenHours: false })).toEqual([
      { label: "Add your first service", href: "/services", done: true },
      { label: "Set your opening hours", href: "/settings", done: false },
    ]);
  });
});

describe("SetupChecklist", () => {
  it("shows both items outstanding, each linking to the screen that fixes it", () => {
    const html = render(false, false);

    const service = itemMarkup(html, "/services");
    expect(service).toContain("Add your first service");
    expect(service).toContain('data-done="false"');
    expect(service).toContain("To do");

    const hours = itemMarkup(html, "/settings");
    expect(hours).toContain("Set your opening hours");
    expect(hours).toContain('data-done="false"');
    expect(hours).toContain("To do");

    expect(html).toContain("0 of 2 done");
  });

  it("marks only the completed item done", () => {
    const html = render(true, false);

    const service = itemMarkup(html, "/services");
    expect(service).toContain('data-done="true"');
    expect(service).toContain("Done");

    const hours = itemMarkup(html, "/settings");
    expect(hours).toContain('data-done="false"');
    expect(hours).toContain("To do");

    expect(html).toContain("1 of 2 done");
  });

  it("does not show the public booking link while an item is outstanding", () => {
    expect(render(false, false)).not.toContain('href="/ada-cuts"');
    expect(render(true, false)).not.toContain('href="/ada-cuts"');
    expect(render(false, true)).not.toContain('href="/ada-cuts"');
  });

  it("shows the tenant's public booking link once both items are done", () => {
    const html = render(true, true);

    expect(itemMarkup(html, "/services")).toContain('data-done="true"');
    expect(itemMarkup(html, "/settings")).toContain('data-done="true"');
    expect(html).toContain("2 of 2 done");
    expect(itemMarkup(html, "/ada-cuts")).toContain("/ada-cuts");
  });
});
