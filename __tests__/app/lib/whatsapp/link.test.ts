import { afterEach, describe, expect, it } from "vitest";

import { whatsappStartLink } from "@/app/lib/whatsapp/link";

const ENV_KEY = "NEXT_PUBLIC_WHATSAPP_NUMBER";

describe("whatsappStartLink", () => {
  afterEach(() => {
    delete process.env[ENV_KEY];
  });

  it("[AC-5] returns null when the variable is unset", () => {
    delete process.env[ENV_KEY];
    expect(whatsappStartLink()).toBeNull();
  });

  it("[AC-5] returns null for an empty string", () => {
    process.env[ENV_KEY] = "";
    expect(whatsappStartLink()).toBeNull();
  });

  it("[AC-5] returns null when the value contains non-digits", () => {
    process.env[ENV_KEY] = "+2348012345678";
    expect(whatsappStartLink()).toBeNull();

    process.env[ENV_KEY] = "234 8012345678";
    expect(whatsappStartLink()).toBeNull();

    process.env[ENV_KEY] = "2348012345678a";
    expect(whatsappStartLink()).toBeNull();
  });

  it("returns a wa.me URL when the number is digits only", () => {
    process.env[ENV_KEY] = "2348012345678";
    expect(whatsappStartLink()).toBe("https://wa.me/2348012345678");
  });
});
