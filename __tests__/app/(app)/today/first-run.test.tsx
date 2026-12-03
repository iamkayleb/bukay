import { execFileSync } from "node:child_process";
import path from "node:path";

import { NextRequest } from "next/server";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { TEST_SESSION_SECRET, tenantSessionCookie } from "@/__tests__/helpers/tenant-auth";

// Real SQLite and the application's guarded Prisma client; only the request headers are faked.
const requestHeaders = vi.hoisted(() => ({ cookie: "" }));

vi.mock("next/headers", () => ({
  headers: () => new Headers(requestHeaders.cookie ? { cookie: requestHeaders.cookie } : {}),
}));

import { TodaySchedule } from "@/app/(app)/today/data";
import { POST as createService } from "@/app/api/services/route";
import { prisma } from "@/app/db/prisma";
import { runWithTenantContext } from "@/app/tenancy/tenant-context";

const TENANT_SLUG = "first-run-checklist-test";
const DEMO_TENANT_SLUG = "demo";

let tenantId: string;

function prismaCli(args: string[]) {
  const prismaBin = path.join(process.cwd(), "node_modules", ".bin", "prisma");
  execFileSync(prismaBin, args, { cwd: process.cwd(), env: process.env, stdio: "pipe" });
}

async function resetTenantData(id: string) {
  await runWithTenantContext({ tenantId: id }, async () => {
    await prisma.service.deleteMany({ where: { tenantId: id } });
    await prisma.businessHour.deleteMany({ where: { tenantId: id } });
  });
}

async function renderTodayAs(id: string): Promise<string> {
  requestHeaders.cookie = tenantSessionCookie(id);
  return renderToStaticMarkup(await TodaySchedule());
}

function checklistItem(html: string, href: string): string {
  const match = html.match(new RegExp(`<a[^>]*href="${href}"[^>]*>.*?</a>`));
  expect(match, `expected a checklist link to ${href}`).not.toBeNull();
  return match![0];
}

beforeAll(async () => {
  vi.stubEnv("SESSION_SECRET", TEST_SESSION_SECRET);
  prismaCli(["migrate", "deploy"]);
  const demo = await prisma.tenant.findUnique({ where: { slug: DEMO_TENANT_SLUG } });
  if (!demo) {
    prismaCli(["db", "seed"]);
  }

  const tenant = await prisma.tenant.upsert({
    where: { slug: TENANT_SLUG },
    update: {},
    create: { slug: TENANT_SLUG, name: "First Run Salon" },
  });
  tenantId = tenant.id;
});

beforeEach(async () => {
  await resetTenantData(tenantId);
});

afterAll(async () => {
  await resetTenantData(tenantId);
  await prisma.$disconnect();
  vi.unstubAllEnvs();
});

describe("first-run checklist on /today", () => {
  it("marks the service item done after the merchant creates a service", async () => {
    const before = await renderTodayAs(tenantId);
    expect(before).toContain('aria-label="Setup checklist"');
    const outstanding = checklistItem(before, "/services");
    expect(outstanding).toContain("Add your first service");
    expect(outstanding).toContain('data-done="false"');

    const response = await createService(
      new NextRequest("http://localhost/api/services", {
        method: "POST",
        headers: { cookie: tenantSessionCookie(tenantId), "content-type": "application/json" },
        body: JSON.stringify({ name: "First Cut", durationMinutes: 30, priceKobo: 500000 }),
      })
    );
    expect(response.status).toBe(201);

    const after = await renderTodayAs(tenantId);
    expect(checklistItem(after, "/services")).toContain('data-done="true"');
    // Hours are still missing, so the checklist stays and the hours item is still to do.
    expect(checklistItem(after, "/settings")).toContain('data-done="false"');
  });

  it("is absent entirely for the seeded demo tenant", async () => {
    const demo = await prisma.tenant.findUniqueOrThrow({ where: { slug: DEMO_TENANT_SLUG } });

    const html = await renderTodayAs(demo.id);

    expect(html).toContain('aria-label="Today summary"');
    expect(html).not.toContain('aria-label="Setup checklist"');
    expect(html).not.toContain("Add your first service");
    expect(html).not.toContain("Set your opening hours");
  });
});
