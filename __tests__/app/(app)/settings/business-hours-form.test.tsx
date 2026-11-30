import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import { BusinessHoursForm } from "@/app/(app)/settings/business-hours-form";

function classesOf(tag: string): string[] {
  return tag.match(/class="([^"]*)"/)?.[1].split(/\s+/) ?? [];
}

describe("BusinessHoursForm at phone width", () => {
  const html = renderToStaticMarkup(
    <BusinessHoursForm
      initialHours={[{ dayOfWeek: 1, opensAt: "09:00", closesAt: "18:00", isClosed: false }]}
    />
  );

  it("stacks each day's times and closed toggle below 640px and lays them in a row from sm", () => {
    const rows = html.match(/<div[^>]*data-testid="business-hours-day"[^>]*>/g) ?? [];
    expect(rows).toHaveLength(7);
    for (const row of rows) {
      const classes = classesOf(row);
      expect(classes).toContain("flex-col");
      expect(classes).toContain("sm:flex-row");
      expect(classes).not.toContain("flex-row");
      expect(classes).not.toContain("flex-wrap");
    }
  });

  it("only fixes the day label's width from sm up, and lets the time inputs shrink", () => {
    expect(html).not.toMatch(/class="w-24 /);
    expect(html).toContain("sm:w-24");
    const times = html.match(/<div[^>]*data-testid="business-hours-times"[^>]*>/g) ?? [];
    expect(times).toHaveLength(7);
    expect(classesOf(times[0] ?? "")).toContain("min-w-0");
  });

  it("keeps every control for a day on the form", () => {
    expect(html).toContain('aria-label="Monday opens at"');
    expect(html).toContain('aria-label="Monday closes at"');
    expect(html).toContain('aria-label="Monday closed"');
    expect(html).toContain("Save business hours");
  });
});
