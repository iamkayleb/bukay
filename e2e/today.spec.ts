import { randomInt } from "node:crypto";

import { PrismaClient } from "@prisma/client";
import { expect, test, type Page } from "@playwright/test";

import { dateInZone } from "@/app/lib/calendar";
import { SESSION_COOKIE_NAME, SESSION_TTL_MS, signSession } from "../app/lib/auth/session";

/**
 * Merchant /today summary — issue #553.
 *
 * Proves the calendar → today journey: after creating a booking for the tenant's
 * current business day, the Today summary's booking count rises by one.
 *
 * Signing in
 * ----------
 * By minting a session cookie, not through the OTP form. OTP sends are rate
 * limited per phone in server memory — a 30-second resend cooldown, 5 per 15
 * minutes — and `calendar.spec.ts` signs in as this same demo owner about
 * fifteen seconds earlier in the serial run. This spec used to drive the form
 * and lost that race: the login page answered `cooldown`, `input[name="code"]`
 * never appeared, and the test failed at sign-in having never reached the
 * journey it exists to prove.
 *
 * Deleting the `otpCode` row first, as it used to, did nothing about it: the
 * cooldown lives in the `OtpStore`'s in-memory rate map, not in the database.
 *
 * Login through OTP is covered by `clients.spec.ts`, which issues to a fresh
 * random phone each time and so never collides. Only one spec may sign in as
 * the demo owner through the form; today that is `calendar.spec.ts`.
 *
 * The business day
 * ----------------
 * The criterion is about *today*, and the seed opens the demo tenant Mon–Sat.
 * This spec used to `test.skip()` on Sundays, which looked harmless and was
 * not: a skipped `[AC-n]` once made the UI lane report a criterion as met that
 * no browser had exercised. It now opens Sunday for itself and closes it
 * again, so the criterion is proven on every day of the week.
 */

const db = new PrismaClient();
const DEMO_TENANT_SLUG = "demo";
const DEMO_OWNER_PHONE = "+2348061778668";
const DEMO_TIME_ZONE = "Africa/Lagos";
const SUNDAY = 0;
// Must match the start command's SESSION_SECRET (see .github/workflows/ui-acceptance.yml).
const SESSION_SECRET = process.env.SESSION_SECRET ?? "ui-acceptance-session-secret";

/** Set only when this spec opened Sunday itself, so teardown restores the seed. */
let openedSunday = false;

test.beforeAll(async () => {
  const tenant = await db.tenant.findUniqueOrThrow({ where: { slug: DEMO_TENANT_SLUG } });
  const existing = await db.businessHour.findUnique({
    where: { tenantId_dayOfWeek: { tenantId: tenant.id, dayOfWeek: SUNDAY } },
  });
  if (!existing) {
    await db.businessHour.create({
      data: { tenantId: tenant.id, dayOfWeek: SUNDAY, opensAt: "09:00", closesAt: "18:00" },
    });
    openedSunday = true;
  }
});

test.afterAll(async () => {
  if (openedSunday) {
    const tenant = await db.tenant.findUnique({ where: { slug: DEMO_TENANT_SLUG } });
    if (tenant) {
      await db.businessHour.deleteMany({ where: { tenantId: tenant.id, dayOfWeek: SUNDAY } });
    }
  }
  await db.$disconnect();
});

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

async function bookingsTodayCount(page: Page): Promise<number> {
  const dd = page
    .locator('[aria-label="Today summary"] div')
    .filter({ has: page.getByText("Bookings today", { exact: true }) });
  const value = await dd.locator("dd").textContent();
  const parsed = Number(value?.trim());
  if (!Number.isFinite(parsed)) {
    throw new Error(`Expected a numeric bookings count, got ${value ?? "nothing"}`);
  }
  return parsed;
}

/**
 * Classic Haircut uses 30-minute slots. The merchant API validates against UTC
 * midnights, so only try late-morning through afternoon times that stay valid.
 */
function randomClassicHaircutTime(): string {
  const starts: string[] = [];
  for (let hour = 10; hour <= 16; hour++) {
    for (const minute of [0, 30]) {
      starts.push(`${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`);
    }
  }
  return starts[randomInt(0, starts.length)]!;
}

test("[AC-5] creating a booking on /calendar increases Bookings today on /today", async ({
  page,
}) => {
  const today = dateInZone(new Date(), DEMO_TIME_ZONE);

  await signInAsDemoOwner(page);
  await page.goto("/today");
  await expect(page.getByText("Bookings today")).toBeVisible();
  const before = await bookingsTodayCount(page);

  await page.goto("/calendar");
  await expect(page.getByRole("heading", { name: "New booking" })).toBeVisible();

  await page.locator('select[name="serviceId"]').selectOption({ label: "Classic Haircut" });
  await page.locator('input[name="date"]').fill(today);
  await page.getByRole("combobox", { name: "Client" }).selectOption({ label: "Demo Client" });

  const bookingForm = page
    .locator("form")
    .filter({ has: page.getByRole("heading", { name: "New booking" }) });
  let booked = false;
  for (let attempt = 0; attempt < 8 && !booked; attempt++) {
    await bookingForm.locator('input[name="time"]').fill(randomClassicHaircutTime());
    await bookingForm.getByRole("button", { name: "Create booking" }).click();
    const alert = bookingForm.getByRole("alert");
    if (await alert.isVisible().catch(() => false)) {
      const message = (await alert.textContent()) ?? "";
      if (
        message.includes("overlaps") ||
        message.includes("business hours") ||
        message.includes("available service slot")
      ) {
        continue;
      }
      throw new Error(message || "booking form error");
    }
    await expect(page).toHaveURL(new RegExp(`/calendar\\?date=${today.replace(/-/g, "\\-")}`), {
      timeout: 15_000,
    });
    booked = true;
  }
  expect(booked).toBe(true);

  await page.goto("/today");
  await expect(page.getByText("Bookings today")).toBeVisible();
  const after = await bookingsTodayCount(page);
  expect(after).toBe(before + 1);
});
