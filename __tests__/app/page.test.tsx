import { afterEach, describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import Home from "@/app/page";

const ENV_KEY = "NEXT_PUBLIC_WHATSAPP_NUMBER";

function renderHome(): string {
  const Page = Home as () => JSX.Element;
  return renderToStaticMarkup(<Page />);
}

function primaryActionClasses(html: string): string[] {
  const match = html.match(/data-testid="landing-primary-action"[^>]*class="([^"]*)"/);
  expect(match, "landing-primary-action").not.toBeNull();
  return match![1].split(/\s+/);
}

describe("Home page", () => {
  afterEach(() => {
    delete process.env[ENV_KEY];
  });

  it("states the product promise with design-system tokens", () => {
    delete process.env[ENV_KEY];
    const html = renderHome();

    expect(html).toContain("takes bookings over WhatsApp");
    expect(html).toContain("collects payment");
    expect(html).toMatch(/class="[^"]*\bbg-bg\b/);
    expect(html).toMatch(/class="[^"]*\btext-ink\b/);
    expect(html).not.toMatch(/\btext-slate-/);
    expect(html).not.toMatch(/\bbg-slate-/);
  });

  it("renders one accent primary action linking to wa.me when configured", () => {
    process.env[ENV_KEY] = "2348012345678";
    const html = renderHome();

    expect(html).toContain('data-testid="landing-primary-action"');
    expect(html.match(/data-testid="landing-primary-action"/g)).toHaveLength(1);
    expect(html).toContain('href="https://wa.me/2348012345678"');
    const classes = primaryActionClasses(html);
    expect(classes).toEqual(
      expect.arrayContaining(["bg-accent", "text-accent-contrast", "rounded-btn"])
    );
    expect(html).not.toContain('data-testid="whatsapp-unconfigured"');
  });

  it("renders configured-absent state without a wa.me link when unset", () => {
    delete process.env[ENV_KEY];
    const html = renderHome();

    expect(html).toContain('data-testid="whatsapp-unconfigured"');
    expect(html).toContain("Meta approves");
    expect(html).not.toMatch(/href="https:\/\/wa\.me\//);
    const classes = primaryActionClasses(html);
    expect(classes).toEqual(
      expect.arrayContaining(["bg-accent", "text-accent-contrast", "rounded-btn"])
    );
  });
});
