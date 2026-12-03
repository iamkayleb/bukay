import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 } });

test("[AC-1] a visitor reads the product promise without scrolling", async ({ page }) => {
  await page.goto("/");

  const main = page.locator("main");
  await expect(main).toBeVisible();

  await expect(page.getByText(/takes bookings over WhatsApp/i)).toBeInViewport();
  await expect(page.getByText(/collects payment/i)).toBeInViewport();
  await expect(main).toBeInViewport();
});

test("[AC-2] exactly one accent-styled primary action reflects WhatsApp configuration", async ({
  page,
}) => {
  await page.goto("/");

  const primary = page.getByTestId("landing-primary-action");
  await expect(primary).toHaveCount(1);

  const className = (await primary.getAttribute("class")) ?? "";
  expect(className).toContain("bg-accent");
  expect(className).toContain("text-accent-contrast");
  expect(className).toContain("rounded-btn");

  const waLinks = page.locator('a[href^="https://wa.me/"]');
  const waCount = await waLinks.count();

  if (waCount > 0) {
    await expect(waLinks).toHaveCount(1);
    const href = await waLinks.first().getAttribute("href");
    expect(href).toMatch(/^https:\/\/wa\.me\/\d+$/);
    await expect(page.getByTestId("whatsapp-unconfigured")).toHaveCount(0);
  } else {
    await expect(page.getByTestId("whatsapp-unconfigured")).toBeVisible();
    await expect(page.getByText(/Meta approves/i)).toBeVisible();
    await expect(waLinks).toHaveCount(0);
  }
});
