import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

type ServiceRow = {
  id: string;
  tenantId: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  priceCents: number;
  bufferMinutes?: number;
  currency: string;
  active: boolean;
};

const state = vi.hoisted(() => ({
  headers: new Map<string, string>(),
  services: [] as ServiceRow[],
  findMany: vi.fn(),
  tenantFindUnique: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: () => ({
    get: (name: string) => state.headers.get(name.toLowerCase()) ?? null,
  }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock("@/app/db/prisma", () => ({
  prisma: {
    service: {
      findMany: (...args: unknown[]) => state.findMany(...args),
    },
    tenant: {
      findUnique: (...args: unknown[]) => state.tenantFindUnique(...args),
    },
  },
}));

import ServicesPage from "@/app/(app)/services/page";
import { submitCreateServiceForm } from "@/app/(app)/services/service-form";
import { ServicesList } from "@/app/(app)/services/services-list";
import { TEST_SESSION_SECRET, tenantSessionCookie } from "@/__tests__/helpers/tenant-auth";

function service(overrides: Partial<ServiceRow> = {}): ServiceRow {
  return {
    id: "svc-1",
    tenantId: "tenant-1",
    name: "Classic Haircut",
    description: "Traditional cut and style.",
    durationMinutes: 30,
    priceCents: 5000,
    currency: "NGN",
    active: true,
    ...overrides,
  };
}

function signInAs(tenantId: string) {
  vi.stubEnv("SESSION_SECRET", TEST_SESSION_SECRET);
  state.headers.set("cookie", tenantSessionCookie(tenantId));
}

beforeEach(() => {
  vi.stubEnv("SESSION_SECRET", TEST_SESSION_SECRET);
  state.headers.clear();
  state.services = [];
  state.findMany.mockReset();
  state.tenantFindUnique.mockReset();
  state.findMany.mockImplementation(async (args: { where?: { tenantId?: string } }) => {
    const tenantId = args?.where?.tenantId;
    if (!tenantId) {
      throw new Error("Service.findMany requires a top-level tenantId in where");
    }

    return state.services
      .filter((row) => row.tenantId === tenantId)
      .sort((a, b) => a.name.localeCompare(b.name));
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ServicesList", () => {
  it("covers a tenant with two services", async () => {
    signInAs("tenant-1");
    state.services = [
      service({
        id: "svc-2",
        name: "Beard Trim",
        durationMinutes: 20,
        priceCents: 3000,
        active: false,
      }),
      service(),
      service({ id: "svc-other", tenantId: "tenant-2", name: "Other Tenant Facial" }),
    ];

    const html = renderToStaticMarkup(await ServicesList());

    expect(html).toContain("Beard Trim");
    expect(html).toContain("Classic Haircut");
    expect(html).toContain("20 min");
    expect(html).toContain("30 min");
    expect(html).toContain("Inactive");
    expect(html).toContain("Active");
    expect(html.indexOf("Beard Trim")).toBeLessThan(html.indexOf("Classic Haircut"));
    expect(html).not.toContain("Other Tenant Facial");
    expect(state.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenantId: "tenant-1" } })
    );
  });

  it("covers a tenant with none", async () => {
    signInAs("tenant-empty");
    state.services = [
      service(),
      service({ id: "svc-other", tenantId: "tenant-2", name: "Other Tenant Facial" }),
    ];

    const html = renderToStaticMarkup(await ServicesList());

    expect(html).toContain("No services yet.");
    expect(html).not.toContain("Classic Haircut");
    expect(html).not.toContain("Other Tenant Facial");
  });

  it("never renders a service belonging to another tenant", async () => {
    signInAs("tenant-1");
    state.services = [
      service({ name: "Classic Haircut" }),
      service({ id: "svc-other", tenantId: "tenant-2", name: "Other Tenant Facial" }),
    ];

    const html = renderToStaticMarkup(await ServicesList());

    expect(html).toContain("Classic Haircut");
    expect(html).not.toContain("Other Tenant Facial");
    expect(state.services.filter((row) => row.tenantId === "tenant-2")).toHaveLength(1);
  });
});

function classesOf(html: string, testId: string): string[] {
  const match = html.match(new RegExp(`<[^>]*data-testid="${testId}"[^>]*>`));
  expect(match, `element with data-testid="${testId}"`).not.toBeNull();
  const cls = match![0].match(/class="([^"]*)"/);
  return cls ? cls[1].split(/\s+/) : [];
}

describe("ServicesList at phone width", () => {
  it("stacks duration, buffer, price and status vertically below 640px", async () => {
    signInAs("tenant-1");
    state.services = [service({ bufferMinutes: 10 })];

    const html = renderToStaticMarkup(await ServicesList());
    const details = classesOf(html, "service-details");

    expect(details).toContain("flex");
    expect(details).toContain("flex-col");
    expect(details).toContain("sm:flex-row");
    expect(details).not.toContain("flex-row");
    expect(details).not.toContain("flex-wrap");
    expect(html).toMatch(
      /data-testid="service-details"[^>]*><span>30 min<\/span><span>10 min buffer<\/span><span>[^<]*50\.00<\/span><span>Active<\/span>/
    );
  });

  it("stacks the name block above the details below 640px", async () => {
    signInAs("tenant-1");
    state.services = [service()];

    const row = classesOf(renderToStaticMarkup(await ServicesList()), "service-row");

    expect(row).toContain("flex-col");
    expect(row).toContain("sm:flex-row");
    expect(row).not.toContain("flex-row");
  });

  it("lets a long name or description wrap instead of widening the row", async () => {
    signInAs("tenant-1");
    state.services = [service({ name: "A".repeat(80), description: "B".repeat(120) })];

    const html = renderToStaticMarkup(await ServicesList());

    expect(html).toMatch(/<div class="min-w-0"><p class="[^"]*\bbreak-words\b[^"]*">A{80}<\/p>/);
    expect(html).toMatch(/<p class="[^"]*\bbreak-words\b[^"]*">B{120}<\/p>/);
    expect(html).not.toMatch(/\b(?:min-)?w-\[(?:39[1-9]|[4-9]\d\d|\d{4,})px\]/);
  });
});

describe("Services page", () => {
  it("lists every service belonging to the signed-in tenant above the create form", async () => {
    signInAs("tenant-1");
    state.services = [
      service({ id: "svc-2", name: "Beard Trim" }),
      service(),
      service({ id: "svc-other", tenantId: "tenant-2", name: "Other Tenant Facial" }),
    ];

    const html = renderToStaticMarkup(await ServicesPage());

    expect(html).toContain("Classic Haircut");
    expect(html).toContain("Beard Trim");
    expect(html).not.toContain("Other Tenant Facial");
    expect(html.indexOf("Classic Haircut")).toBeLessThan(html.indexOf("Create service"));
    expect(html.indexOf("Beard Trim")).toBeLessThan(html.indexOf("Create service"));
  });
});

describe("create service form", () => {
  it("submitting the create form adds a service and it appears in the list", async () => {
    signInAs("tenant-1");
    state.services = [
      service(),
      service({ id: "svc-other", tenantId: "tenant-2", name: "Other Tenant Facial" }),
    ];

    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as {
        name: string;
        durationMinutes: number;
        priceKobo: number;
        bufferMinutes: number;
        active: boolean;
      };
      state.services.push(
        service({
          id: "svc-new",
          tenantId: "tenant-1",
          name: body.name,
          description: null,
          durationMinutes: body.durationMinutes,
          priceCents: body.priceKobo,
          active: body.active,
        })
      );
      return new Response(
        JSON.stringify({ ok: true, service: { id: "svc-new", name: body.name } }),
        {
          status: 201,
          headers: { "content-type": "application/json" },
        }
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await submitCreateServiceForm({
      name: "Beard Trim",
      durationMinutes: "20",
      priceNaira: "30",
      bufferMinutes: "5",
      active: true,
    });

    expect(result).toEqual({ ok: true, service: { id: "svc-new", name: "Beard Trim" } });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/services",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          name: "Beard Trim",
          durationMinutes: 20,
          priceKobo: 3000,
          bufferMinutes: 5,
          active: true,
        }),
      })
    );

    const html = renderToStaticMarkup(await ServicesList());
    expect(html).toContain("Classic Haircut");
    expect(html).toContain("Beard Trim");
    expect(html).not.toContain("Other Tenant Facial");
  });

  it("does not post when the form is invalid", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await submitCreateServiceForm({
      name: " ",
      durationMinutes: "0",
      priceNaira: "-1",
      bufferMinutes: "-1",
      active: true,
    });

    expect(result.ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
