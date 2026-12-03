import { createHash, randomInt } from "node:crypto";

import { PrismaClient } from "@prisma/client";
import { expect, test, type Page } from "@playwright/test";

import { SESSION_COOKIE_NAME, SESSION_TTL_MS, signSession } from "../app/lib/auth/session";

/**
 * First-run setup checklist on /today — issue #554.
 *
 * The journey signs in with a phone no tenant has seen, so the real signup path
 * provisions an empty tenant (no services, no business hours). Each run uses a
 * fresh number, which also gives it its own OTP send budget, and deletes the
 * tenant it created afterwards.
 *
 * The demo check signs in with a session cookie, like mobile-layout.spec.ts, so
 * it spends none of the demo owner's OTP budget that the other specs share.
 */

const db = new PrismaClient();
const KNOWN_CODE = "135790";
const DEMO_TENANT_SLUG = "demo";
const DEMO_OWNER_PHONE = "+2348061778668";
// Must match the start command's SESSION_SECRET (see .github/workflows/ui-acceptance.yml).
const SESSION_SECRET = process.env.SESSION_SECRET ?? "ui-acceptance-session-secret";

// +234 809 plus seven random digits: a valid Nigerian mobile no seed or other spec uses.
const NEW_MERCHANT_PHONE = `+234809${String(randomInt(0, 10_000_000)).padStart(7, "0")}`;
const SERVICE_NAME = "Silk press";

test.afterAll(async () => {
  const owner = await db.user.findUnique({ where: { phone: NEW_MERCHANT_PHONE } });
  if (owner) await db.tenant.delete({ where: { id: owner.tenantId } });
  await db.otpCode.deleteMany({ where: { phone: NEW_MERCHANT_PHONE } });
  await db.$disconnect();
});

async function signInWithOtp(page: Page, phone: string) {
  await db.otpCode.deleteMany({ where: { phone } });
  await page.goto("/login");
  await page.locator('input[name="phone"]').fill(phone);
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.locator('input[name="code"]')).toBeVisible();

  await db.otpCode.update({
    where: { phone },
    data: {
      hash: createHash("sha256").update(`${phone}:${KNOWN_CODE}`).digest("hex"),
      attempts: 0,
    },
  });

  await page.locator('input[name="code"]').fill(KNOWN_CODE);
  await page.getByRole("button", { name: "Verify code" }).click();
  await expect(page).not.toHaveURL(/\/login/, { timeout: 15_000 });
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
}

function checklistItem(page: Page, label: string) {
  return page
    .getByRole("list", { name: "Setup checklist" })
    .getByRole("link")
    .filter({ hasText: label });
}

test("[AC-4] a new merchant follows 'Add your first service' from /today, creates one, and sees it done", async ({
  page,
}) => {
  await signInWithOtp(page, NEW_MERCHANT_PHONE);

  // Signing in with an unrecognised number made a tenant with nothing in it.
  const owner = await db.user.findUniqueOrThrow({ where: { phone: NEW_MERCHANT_PHONE } });
  expect(await db.service.count({ where: { tenantId: owner.tenantId } })).toBe(0);

  await page.goto("/today");
  const addService = checklistItem(page, "Add your first service");
  await expect(addService).toBeVisible();
  await expect(addService).toHaveAttribute("data-done", "false");
  await expect(addService).toContainText("To do");
  await expect(checklistItem(page, "Set your opening hours")).toHaveAttribute("data-done", "false");

  await addService.click();
  await expect(page).toHaveURL(/\/services$/);

  await page.locator("#service-name").fill(SERVICE_NAME);
  await page.locator("#service-duration").fill("90");
  await page.locator("#service-price").fill("15000");
  await page.getByRole("button", { name: "Create service" }).click();
  await expect(page.getByText("Service created.")).toBeVisible();

  await page.goto("/today");
  const doneItem = checklistItem(page, "Add your first service");
  await expect(doneItem).toHaveAttribute("data-done", "true");
  await expect(doneItem).toContainText("Done");
  // Opening hours are still unset, so the checklist stays and that item is still to do.
  await expect(checklistItem(page, "Set your opening hours")).toHaveAttribute("data-done", "false");
  await expect(page.getByText("1 of 2 done")).toBeVisible();
});

test("[AC-5] the seeded demo tenant sees no setup checklist on /today", async ({ page }) => {
  await signInAsDemoOwner(page);
  await page.goto("/today");
  await expect(page).not.toHaveURL(/\/login/);

  // Wait for the page itself, so the absence check isn't passing on a blank screen.
  await expect(page.getByText("Bookings today")).toBeVisible();
  await expect(page.getByRole("list", { name: "Setup checklist" })).toHaveCount(0);
  await expect(page.getByText("Get ready to take bookings")).toHaveCount(0);
});
