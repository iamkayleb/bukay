import { execFileSync } from "node:child_process";
import path from "node:path";

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { getSetupStatus, isSetupComplete } from "@/app/(app)/setup-status";
import { prisma } from "@/app/db/prisma";
import { runWithTenantContext } from "@/app/tenancy/tenant-context";

const TENANT_SLUG = "setup-status-test";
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

async function addService(options: { name: string; active: boolean }) {
  await runWithTenantContext({ tenantId }, () =>
    prisma.service.create({
      data: {
        tenantId,
        name: options.name,
        durationMinutes: 30,
        priceCents: 5_000_00,
        currency: "NGN",
        active: options.active,
      },
    })
  );
}

async function addHours(options: { dayOfWeek: number; isClosed: boolean }) {
  await runWithTenantContext({ tenantId }, () =>
    prisma.businessHour.create({
      data: {
        tenantId,
        dayOfWeek: options.dayOfWeek,
        opensAt: "09:00",
        closesAt: "18:00",
        isClosed: options.isClosed,
      },
    })
  );
}

beforeAll(async () => {
  prismaCli(["migrate", "deploy"]);
  const demo = await prisma.tenant.findUnique({ where: { slug: DEMO_TENANT_SLUG } });
  if (!demo) {
    prismaCli(["db", "seed"]);
  }

  const tenant = await prisma.tenant.upsert({
    where: { slug: TENANT_SLUG },
    update: {},
    create: { slug: TENANT_SLUG, name: "Setup Status Salon" },
  });
  tenantId = tenant.id;
});

beforeEach(async () => {
  await resetTenantData(tenantId);
});

afterAll(async () => {
  await resetTenantData(tenantId);
  await prisma.$disconnect();
});

describe("getSetupStatus", () => {
  it("reports both items outstanding for a tenant with no services and no open hours", async () => {
    const status = await getSetupStatus(tenantId);

    expect(status).toEqual({ hasActiveService: false, hasOpenHours: false });
    expect(isSetupComplete(status)).toBe(false);
  });

  it("reports only the service done when the tenant has a service but no hours", async () => {
    await addService({ name: "First Cut", active: true });

    const status = await getSetupStatus(tenantId);

    expect(status).toEqual({ hasActiveService: true, hasOpenHours: false });
    expect(isSetupComplete(status)).toBe(false);
  });

  it("reports only the hours done when the tenant has open hours but no service", async () => {
    await addHours({ dayOfWeek: 1, isClosed: false });

    const status = await getSetupStatus(tenantId);

    expect(status).toEqual({ hasActiveService: false, hasOpenHours: true });
    expect(isSetupComplete(status)).toBe(false);
  });

  it("reports both complete once the tenant has an active service and an open day", async () => {
    await addService({ name: "First Cut", active: true });
    await addHours({ dayOfWeek: 1, isClosed: false });

    const status = await getSetupStatus(tenantId);

    expect(status).toEqual({ hasActiveService: true, hasOpenHours: true });
    expect(isSetupComplete(status)).toBe(true);
  });

  it("does not count inactive services or closed days", async () => {
    await addService({ name: "Retired Cut", active: false });
    await addHours({ dayOfWeek: 0, isClosed: true });

    expect(await getSetupStatus(tenantId)).toEqual({
      hasActiveService: false,
      hasOpenHours: false,
    });
  });

  it("returns the service item to outstanding when every service is deleted", async () => {
    await addService({ name: "First Cut", active: true });
    await addHours({ dayOfWeek: 1, isClosed: false });
    expect(isSetupComplete(await getSetupStatus(tenantId))).toBe(true);

    await runWithTenantContext({ tenantId }, () =>
      prisma.service.deleteMany({ where: { tenantId } })
    );

    expect(await getSetupStatus(tenantId)).toEqual({
      hasActiveService: false,
      hasOpenHours: true,
    });
  });

  it("does not see another tenant's services or hours", async () => {
    const demo = await prisma.tenant.findUniqueOrThrow({ where: { slug: DEMO_TENANT_SLUG } });
    expect(isSetupComplete(await getSetupStatus(demo.id))).toBe(true);

    expect(await getSetupStatus(tenantId)).toEqual({
      hasActiveService: false,
      hasOpenHours: false,
    });
  });

  it("reports both complete for the seeded demo tenant (three services, Mon–Sat hours)", async () => {
    const demo = await prisma.tenant.findUniqueOrThrow({ where: { slug: DEMO_TENANT_SLUG } });

    const status = await getSetupStatus(demo.id);

    expect(status).toEqual({ hasActiveService: true, hasOpenHours: true });
    expect(isSetupComplete(status)).toBe(true);
  });
});
