import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/app/db/prisma", () => ({ prisma: {} }));
vi.mock("next/headers", () => ({ headers: () => ({ get: () => null }) }));

import { PaymentsList, type PaymentRow } from "@/app/(app)/payments/payments-list";

function payment(overrides: Partial<PaymentRow> = {}): PaymentRow {
  return {
    id: "pay-1",
    amountCents: 5000,
    currency: "NGN",
    status: "paid",
    createdAt: new Date("2026-11-30T09:30:00Z"),
    clientName: "Ada Obi",
    serviceName: "Classic Haircut",
    ...overrides,
  };
}

function classesOf(tag: string): string[] {
  const cls = tag.match(/class="([^"]*)"/);
  return cls ? cls[1].split(/\s+/) : [];
}

function openingTags(html: string, name: string): string[] {
  return html.match(new RegExp(`<${name}\\b[^>]*>`, "g")) ?? [];
}

describe("PaymentsList at phone width", () => {
  it("stacks each payment's details vertically below 640px", () => {
    const html = renderToStaticMarkup(<PaymentsList payments={[payment()]} />);
    const row = classesOf(openingTags(html, "tr").find((t) => t.includes("payment-row"))!);

    expect(row).toContain("flex");
    expect(row).toContain("flex-col");
    expect(row).toContain("sm:table-row");
    expect(row).not.toContain("flex-row");

    const cells = openingTags(html, "td");
    expect(cells).toHaveLength(5);
    for (const cell of cells) {
      expect(classesOf(cell)).toContain("block");
      expect(classesOf(cell)).toContain("sm:table-cell");
    }
  });

  it("hides the column header row below 640px and shows it from sm", () => {
    const html = renderToStaticMarkup(<PaymentsList payments={[payment()]} />);
    const thead = classesOf(openingTags(html, "thead")[0]);

    expect(thead).toContain("hidden");
    expect(thead).toContain("sm:table-header-group");
  });

  it("collapses the table to block layout below 640px and keeps its table role", () => {
    const html = renderToStaticMarkup(<PaymentsList payments={[payment()]} />);
    const table = openingTags(html, "table")[0];

    expect(classesOf(table)).toContain("block");
    expect(classesOf(table)).toContain("sm:table");
    expect(table).toContain('role="table"');
    expect(table).toContain('aria-label="Payments"');
    expect(openingTags(html, "tbody")[0]).toContain('role="rowgroup"');
    for (const cell of openingTags(html, "td")) expect(cell).toContain('role="cell"');
  });

  it("reads client, service, amount, status and date top-to-bottom", () => {
    const html = renderToStaticMarkup(<PaymentsList payments={[payment()]} />);

    expect(html).toMatch(
      /Ada Obi<\/td><td[^>]*>Classic Haircut<\/td><td[^>]*>[^<]*50\.00<\/td><td[^>]*>paid<\/td><td[^>]*><time dateTime="2026-11-30T09:30:00.000Z">/
    );
  });

  it("lets a long client or service name wrap instead of widening the row", () => {
    const html = renderToStaticMarkup(
      <PaymentsList
        payments={[payment({ clientName: "A".repeat(80), serviceName: "B".repeat(120) })]}
      />
    );

    expect(html).toMatch(/<td[^>]*class="[^"]*\bbreak-words\b[^"]*">A{80}<\/td>/);
    expect(html).toMatch(/<td[^>]*class="[^"]*\bbreak-words\b[^"]*">B{120}<\/td>/);
    expect(html).not.toMatch(/\b(?:min-)?w-\[(?:39[1-9]|[4-9]\d\d|\d{4,})px\]/);
  });

  it("still renders the empty state when there are no payments", () => {
    const html = renderToStaticMarkup(<PaymentsList payments={[]} />);

    expect(html).toContain("No payments yet.");
    expect(html).not.toContain("<table");
  });
});
