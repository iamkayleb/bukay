import { PrismaClient } from "@prisma/client";
import { expect, test, type Locator, type Page } from "@playwright/test";

import { SESSION_COOKIE_NAME, SESSION_TTL_MS, signSession } from "../app/lib/auth/session";

/**
 * Merchant screens at phone width — issue #555.
 *
 * Signs in as the seeded `demo` owner in a 390px-wide viewport. Adds its own
 * booking (and payment) with deliberately long client and service names on a
 * date no other spec uses, so the calendar and payments rows are as wide as a
 * real merchant's would get, and a spec that cancels the seeded booking first
 * can't hide the controls this one looks for.
 *
 * Signs in by setting a session cookie signed with the server's SESSION_SECRET
 * rather than through OTP: OTP sends are rate-limited per phone in server
 * memory (30s cooldown, 5 per 15 minutes), and the other specs already spend
 * most of that budget on the demo owner. Login itself is covered elsewhere.
 */

const db = new PrismaClient();
const DEMO_TENANT_SLUG = "demo";
const DEMO_OWNER_PHONE = "+2348061778668";
// Must match the start command's SESSION_SECRET (see .github/workflows/ui-acceptance.yml).
const SESSION_SECRET = process.env.SESSION_SECRET ?? "ui-acceptance-session-secret";
const PHONE_WIDTH = 390;

const CALENDAR_DATE = "2026-06-17";
const LONG_CLIENT = "Oluwaseun Adebayo-Okonkwo Chukwuemeka";
const LONG_CLIENT_PHONE = "+2348000555390";
const LONG_SERVICE = "Knotless braids with curly ends and scalp treatment";

const MERCHANT_PAGES = ["/today", "/calendar", "/clients", "/services", "/settings", "/payments"];

/** The control each page exists for; pages that only report rely on the shell's controls. */
const PRIMARY_ACTIONS: Record<string, string | null> = {
  "/today": null,
  "/calendar": "Create booking",
  "/clients": "Add client",
  "/services": "Create service",
  "/settings": "Save business hours",
  "/payments": null,
};

test.use({ viewport: { width: PHONE_WIDTH, height: 844 } });

test.beforeAll(async () => {
  const tenant = await db.tenant.findUniqueOrThrow({ where: { slug: DEMO_TENANT_SLUG } });
  await removeFixture(tenant.id);

  const client = await db.client.create({
    data: { tenantId: tenant.id, name: LONG_CLIENT, phone: LONG_CLIENT_PHONE },
  });
  const service = await db.service.create({
    data: {
      tenantId: tenant.id,
      name: LONG_SERVICE,
      description: "Includes wash, blow-dry and a take-home edge control.",
      durationMinutes: 240,
      bufferMinutes: 15,
      priceCents: 4_500_000,
      currency: "NGN",
    },
  });
  const startsAt = new Date(`${CALENDAR_DATE}T09:00:00.000Z`); // 10:00 in Lagos
  const booking = await db.booking.create({
    data: {
      tenantId: tenant.id,
      clientId: client.id,
      serviceId: service.id,
      startsAt,
      endsAt: new Date(startsAt.getTime() + 240 * 60 * 1000),
      status: "confirmed",
      slotLock: `${service.id}|${startsAt.toISOString()}`,
    },
  });
  await db.payment.create({
    data: {
      tenantId: tenant.id,
      bookingId: booking.id,
      amountCents: 4_500_000,
      currency: "NGN",
      status: "paid",
      paidAt: startsAt,
    },
  });
});

test.afterAll(async () => {
  const tenant = await db.tenant.findUnique({ where: { slug: DEMO_TENANT_SLUG } });
  if (tenant) await removeFixture(tenant.id);
  await db.$disconnect();
});

async function removeFixture(tenantId: string) {
  const client = await db.client.findUnique({
    where: { tenantId_phone: { tenantId, phone: LONG_CLIENT_PHONE } },
  });
  if (client) {
    await db.booking.deleteMany({ where: { tenantId, clientId: client.id } });
    await db.client.delete({ where: { id: client.id } });
  }
  await db.service.deleteMany({ where: { tenantId, name: LONG_SERVICE } });
}

async function signInAsDemoOwner(page: Page) {
  const tenant = await db.tenant.findUniqueOrThrow({ where: { slug: DEMO_TENANT_SLUG } });
  const owner = await db.user.findFirstOrThrow({
    where: { tenantId: tenant.id, phone: DEMO_OWNER_PHONE },
  });
  const now = Date.now();
  const token = signSession(
    {
      sub: owner.id,
      phone: DEMO_OWNER_PHONE,
      tenantId: tenant.id,
      iat: now,
      exp: now + SESSION_TTL_MS,
    },
    SESSION_SECRET
  );
  const baseURL = test.info().project.use.baseURL ?? "http://localhost:3000";
  await page
    .context()
    .addCookies([
      { name: SESSION_COOKIE_NAME, value: token, url: baseURL, httpOnly: true, sameSite: "Lax" },
    ]);

  await page.goto("/today");
  await expect(page).not.toHaveURL(/\/login/);
}

async function pageWidths(page: Page) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    innerWidth: window.innerWidth,
  }));
}

/** Fails if any part of the element sits left of 0 or right of the viewport's edge. */
async function expectWithinPhoneWidth(locator: Locator, what: string) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  expect(box, `${what} is rendered`).not.toBeNull();
  expect(box!.x, `${what} starts on-screen`).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width, `${what} ends on-screen`).toBeLessThanOrEqual(PHONE_WIDTH);
  // scrollIntoView must not have had to scroll sideways to reach it.
  expect(
    await locator.page().evaluate(() => window.scrollX),
    `${what} needs no sideways scroll`
  ).toBe(0);
}

test("[AC-2] every merchant page is exactly as wide as a 390px viewport", async ({ page }) => {
  await signInAsDemoOwner(page);

  for (const path of MERCHANT_PAGES) {
    await page.goto(path === "/calendar" ? `${path}?date=${CALENDAR_DATE}` : path);
    await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
    if (path === "/calendar") {
      await expect(page.getByTestId("booking-row").filter({ hasText: LONG_CLIENT })).toBeVisible();
    }
    if (path === "/payments") {
      await expect(page.getByText(LONG_CLIENT).first()).toBeVisible();
    }

    const widths = await pageWidths(page);
    expect(widths.innerWidth, `${path} viewport`).toBe(PHONE_WIDTH);
    expect(widths.scrollWidth, `${path} document.scrollWidth`).toBe(widths.innerWidth);
    expect(widths.bodyScrollWidth, `${path} body.scrollWidth`).toBe(widths.innerWidth);
  }
});

test("[AC-3] on /calendar at 390px a merchant reads a booking and reaches its controls without scrolling sideways", async ({
  page,
}) => {
  await signInAsDemoOwner(page);
  await page.goto(`/calendar?date=${CALENDAR_DATE}`);

  const dayBookings = page.getByRole("list", { name: "Day bookings" });
  const row = dayBookings.getByTestId("booking-row").filter({ hasText: LONG_CLIENT });
  await expect(row).toBeVisible();

  await expectWithinPhoneWidth(row.getByText(LONG_CLIENT), "client name");
  await expectWithinPhoneWidth(row.getByText(LONG_SERVICE), "service");
  const time = row.locator("time");
  await expect(time).toHaveText(/10:00/);
  await expectWithinPhoneWidth(time, "time");
  for (const control of ["Cancel", "Reschedule", "No-show"]) {
    await expectWithinPhoneWidth(row.getByRole("button", { name: control }), `${control} button`);
  }

  expect((await pageWidths(page)).scrollWidth).toBe(PHONE_WIDTH);
});

test("[AC-4] no merchant page hides its primary action off-screen at 390px", async ({ page }) => {
  await signInAsDemoOwner(page);

  for (const path of MERCHANT_PAGES) {
    await page.goto(path === "/calendar" ? `${path}?date=${CALENDAR_DATE}` : path);
    await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();

    // The shell's controls are how a phone reaches every other screen and signs out.
    await expectWithinPhoneWidth(
      page.getByRole("button", { name: "Open navigation menu" }),
      `${path} menu button`
    );
    await expectWithinPhoneWidth(
      page.getByRole("button", { name: "Sign out" }),
      `${path} sign out`
    );

    const primary = PRIMARY_ACTIONS[path];
    if (primary) {
      await expectWithinPhoneWidth(
        page.getByRole("button", { name: primary }),
        `${path} "${primary}"`
      );
    }
  }
});
