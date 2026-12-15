import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 } });

// `prisma/seed.ts` creates only `demo`, so this slug names no business.
const UNKNOWN_SLUG = "/no-such-business";

test("[AC-1] a mistyped booking link returns 404 and tells the client what to do, without scrolling", async ({
  page,
}) => {
  const response = await page.goto(UNKNOWN_SLUG);
  expect(response?.status()).toBe(404);

  await expect(page.getByRole("heading", { name: /link was not recognised/i })).toBeInViewport();
  await expect(page.getByText(/ask the business .* booking link again/i)).toBeInViewport();
});

test("[AC-2] exactly one accent-styled primary action, linking home", async ({ page }) => {
  await page.goto(UNKNOWN_SLUG);

  const primary = page.getByTestId("not-found-primary-action");
  await expect(primary).toHaveCount(1);
  await expect(primary).toHaveAttribute("href", "/");

  const className = (await primary.getAttribute("class")) ?? "";
  expect(className).toContain("bg-accent");
  expect(className).toContain("text-accent-contrast");
  expect(className).toContain("rounded-btn");

  await expect(page.locator('[class~="bg-accent"]')).toHaveCount(1);
});
