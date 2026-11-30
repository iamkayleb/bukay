import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import { BookingRow, type Booking } from "@/app/(app)/calendar/day-view";

function classesOf(html: string, testId: string): string[] {
  const match = html.match(new RegExp(`<[^>]*data-testid="${testId}"[^>]*>`));
  expect(match, `element with data-testid="${testId}"`).not.toBeNull();
  const cls = match![0].match(/class="([^"]*)"/);
  return cls ? cls[1].split(/\s+/) : [];
}

function render(overrides: Partial<Booking> = {}) {
  const booking: Booking = {
    id: "b1",
    startsAt: "2026-06-15T09:30:00.000Z",
    status: "confirmed",
    client: { name: "Chiamaka Okonkwo" },
    service: { name: "Box braids" },
    ...overrides,
  };
  return renderToStaticMarkup(
    <BookingRow
      booking={booking}
      timeZone="Africa/Lagos"
      busy={false}
      onCancel={vi.fn()}
      onReschedule={vi.fn()}
      onNoShow={vi.fn()}
    />
  );
}

describe("BookingRow at phone width", () => {
  it("stacks the booking details vertically below 640px and in a row from sm up", () => {
    const classes = classesOf(render(), "booking-row");
    expect(classes).toContain("flex");
    expect(classes).toContain("flex-col");
    expect(classes).toContain("sm:flex-row");
    expect(classes).not.toContain("flex-row");
    expect(classes).not.toContain("flex-wrap");
  });

  it("shows client name, service and time with the controls", () => {
    const html = render();
    expect(html).toContain("Chiamaka Okonkwo");
    expect(html).toContain("Box braids");
    expect(html).toContain('<time dateTime="2026-06-15T09:30:00.000Z">10:30');
    for (const label of ["Cancel", "Reschedule", "No-show"]) {
      expect(html).toContain(`>${label}</button>`);
    }
    expect(classesOf(html, "booking-actions")).toContain("flex-wrap");
  });

  it("lets a long client or service name wrap instead of widening the row", () => {
    const html = render({ client: { name: "A".repeat(80) }, service: { name: "B".repeat(80) } });
    expect(html).toMatch(/<div class="min-w-0"><p class="[^"]*\bbreak-words\b/);
    expect(html).toMatch(/<p class="break-words">B{80}<\/p>/);
  });

  it("hides the controls for a cancelled booking", () => {
    const html = render({ status: "cancelled" });
    expect(html).not.toContain('data-testid="booking-actions"');
  });

  it("sets no fixed or minimum width wider than a 390px viewport", () => {
    const html = render();
    expect(html).not.toMatch(/\bmin-w-\[(?:39[1-9]|[4-9]\d\d|\d{4,})px\]/);
    expect(html).not.toMatch(/\bw-\[(?:39[1-9]|[4-9]\d\d|\d{4,})px\]/);
  });
});
