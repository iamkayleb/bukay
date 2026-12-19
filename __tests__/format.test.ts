import { describe, expect, it } from "vitest";

import { formatDuration, formatPrice } from "@/app/lib/format";

describe("formatPrice", () => {
  it("formats NGN amounts in kobo without unnecessary decimals", () => {
    expect(formatPrice(500000, "NGN")).toBe("₦5,000");
    expect(formatPrice(0, "NGN")).toBe("₦0");
  });

  it("falls back to fixed decimal plus currency code when Intl rejects the currency", () => {
    expect(formatPrice(500000, "naira")).toBe("5000.00 naira");
  });
});

describe("formatDuration", () => {
  it("formats minutes under an hour", () => {
    expect(formatDuration(45)).toBe("45 min");
  });

  it("formats whole hours and hours with remaining minutes", () => {
    expect(formatDuration(60)).toBe("1 hr");
    expect(formatDuration(90)).toBe("1 hr 30 min");
    expect(formatDuration(120)).toBe("2 hr");
  });
});
