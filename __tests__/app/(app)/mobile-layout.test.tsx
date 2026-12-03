import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

/**
 * Issue #555: every merchant page has to fit a 390px phone. This renders each page
 * inside the app shell with seeded-looking data and fails if any element carries a
 * fixed width wider than the phone -- the thing that forces sideways scrolling.
 *
 * Breakpoint-prefixed classes (sm:, md:, ...) are ignored: they only apply at 640px
 * and up, so they cannot widen the page at 390px.
 */

const PHONE_WIDTH_PX = 390;

// Long names on purpose: they are what pushes a row past a phone's width.
const { TENANT_ID, LONG_CLIENT, LONG_SERVICE } = vi.hoisted(() => ({
  TENANT_ID: "tenant-1",
  LONG_CLIENT: "Oluwaseun Adebayo-Okonkwo Chukwuemeka",
  LONG_SERVICE: "Knotless braids with curly ends and scalp treatment",
}));

const state = vi.hoisted(() => ({
  headers: new Map<string, string>(),
  pathname: "/today",
}));

vi.mock("next/headers", () => ({
  headers: () => ({
    get: (name: string) => state.headers.get(name.toLowerCase()) ?? null,
  }),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => state.pathname,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  notFound: () => {
    throw new Error("notFound");
  },
}));

vi.mock("@/app/db/prisma", () => {
  const startsAt = new Date();
  const booking = {
    id: "booking-1",
    startsAt,
    endsAt: new Date(startsAt.getTime() + 60 * 60 * 1000),
    status: "confirmed",
    client: { name: LONG_CLIENT },
    service: { name: LONG_SERVICE },
    payments: [{ status: "pending" }],
  };
  return {
    prisma: {
      tenant: {
        findUnique: async () => ({
          id: TENANT_ID,
          name: "Ada's Salon",
          slug: "ada-salon",
          timezone: "Africa/Lagos",
          currency: "NGN",
          remindersEnabled: true,
        }),
      },
      booking: { findMany: async () => [booking] },
      payment: {
        aggregate: async () => ({ _sum: { amountCents: 1_500_000 } }),
        findMany: async () => [
          {
            id: "payment-1",
            amountCents: 1_500_000,
            currency: "NGN",
            status: "paid",
            createdAt: startsAt,
            booking: { client: { name: LONG_CLIENT }, service: { name: LONG_SERVICE } },
          },
        ],
      },
      service: {
        findMany: async () => [
          {
            id: "service-1",
            name: LONG_SERVICE,
            description: "Includes wash, blow-dry and a take-home edge control.",
            durationMinutes: 240,
            bufferMinutes: 15,
            priceCents: 4_500_000,
            currency: "NGN",
            active: true,
          },
        ],
        count: async () => 1,
      },
      client: {
        findMany: async () => [{ id: "client-1", name: LONG_CLIENT, phone: "+2348000000001" }],
      },
      businessHour: {
        findMany: async () => [
          { dayOfWeek: 1, opensAt: "09:00", closesAt: "18:00", isClosed: false },
          { dayOfWeek: 2, opensAt: "09:00", closesAt: "18:00", isClosed: false },
        ],
        count: async () => 2,
      },
    },
  };
});

import { AppShell } from "@/app/(app)/components/app-shell";
import { BookingRow } from "@/app/(app)/calendar/day-view";
import CalendarPage from "@/app/(app)/calendar/page";
import ClientsPage from "@/app/(app)/clients/page";
import PaymentsPage from "@/app/(app)/payments/page";
import ServicesPage from "@/app/(app)/services/page";
import SettingsPage from "@/app/(app)/settings/page";
import TodayPage from "@/app/(app)/today/page";
import { SetupChecklist } from "@/app/(app)/today/setup-checklist";
import { TEST_SESSION_SECRET, tenantSessionCookie } from "@/__tests__/helpers/tenant-auth";

const RESPONSIVE_PREFIX = /^(sm|md|lg|xl|2xl):/;

function lengthToPx(value: string): number | null {
  const match = value.trim().match(/^(-?\d*\.?\d+)(px|rem|em)?$/);
  if (!match) return null;
  const amount = Number(match[1]);
  return match[2] === "rem" || match[2] === "em" ? amount * 16 : amount;
}

/** Fixed width, in px, a Tailwind class sets at phone width -- or null if it sets none. */
function classWidthPx(cls: string): number | null {
  if (RESPONSIVE_PREFIX.test(cls)) return null;
  const base = cls.split(":").pop()!;
  const arbitrary = base.match(/^(?:min-)?w-\[([^\]]+)\]$/);
  if (arbitrary) return lengthToPx(arbitrary[1]);
  const scale = base.match(/^(?:min-)?w-(\d+(?:\.\d+)?)$/);
  if (scale) return Number(scale[1]) * 4;
  return null;
}

/** Every fixed width wider than a phone, described as `<tag> <how>`. */
function widthsWiderThanPhone(html: string): string[] {
  const offenders: string[] = [];
  for (const [tag, tagName] of html.matchAll(/<([a-zA-Z][\w-]*)\b[^>]*>/g)) {
    const classAttr = tag.match(/\bclass="([^"]*)"/)?.[1] ?? "";
    for (const cls of classAttr.split(/\s+/).filter(Boolean)) {
      const px = classWidthPx(cls);
      if (px !== null && px > PHONE_WIDTH_PX) offenders.push(`<${tagName}> class ${cls}`);
    }

    const style = tag.match(/\bstyle="([^"]*)"/)?.[1] ?? "";
    for (const [, prop, value] of style.matchAll(/(?:^|;)\s*((?:min-)?width)\s*:\s*([^;]+)/g)) {
      const px = lengthToPx(value);
      if (px !== null && px > PHONE_WIDTH_PX) offenders.push(`<${tagName}> style ${prop}:${value}`);
    }

    const widthAttr = tag.match(/\swidth="([^"]*)"/)?.[1];
    const attrPx = widthAttr ? lengthToPx(widthAttr) : null;
    if (attrPx !== null && attrPx > PHONE_WIDTH_PX) {
      offenders.push(`<${tagName}> width="${widthAttr}"`);
    }
  }
  return offenders;
}

function inShell(pathname: string, page: ReactElement): string {
  state.pathname = pathname;
  return renderToStaticMarkup(
    <AppShell tenantName="Ada's Salon" userPhone="+2348000000000">
      {page}
    </AppShell>
  );
}

beforeEach(() => {
  vi.stubEnv("SESSION_SECRET", TEST_SESSION_SECRET);
  state.headers.clear();
  state.headers.set("cookie", tenantSessionCookie(TENANT_ID));
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("width detector", () => {
  it("flags fixed widths wider than a phone and ignores ones that fit or only apply at sm+", () => {
    expect(
      widthsWiderThanPhone(
        '<table class="min-w-[640px]"></table><div class="w-[30rem]"></div>' +
          '<div style="width: 420px"></div><img width="800">'
      )
    ).toHaveLength(4);
    expect(widthsWiderThanPhone('<div class="w-[400px]"></div>')).toHaveLength(1);
    expect(
      widthsWiderThanPhone(
        '<div class="w-60 w-96 max-w-3xl min-w-0 sm:w-[640px] md:min-w-[800px]"></div>' +
          '<div style="width: 100%"></div>'
      )
    ).toEqual([]);
  });
});

describe("merchant pages at 390px", () => {
  const pages: Array<[string, () => Promise<ReactElement>]> = [
    ["/today", () => TodayPage()],
    ["/calendar", () => CalendarPage()],
    ["/clients", () => ClientsPage()],
    ["/services", () => ServicesPage()],
    ["/settings", () => SettingsPage({})],
    ["/payments", () => PaymentsPage()],
  ];

  it.each(pages)("%s has no element with a fixed width over 390px", async (pathname, load) => {
    const html = inShell(pathname, await load());

    // Guard against a vacuous pass: the seeded content must actually have rendered.
    expect(html).toContain("<main");
    expect(html.length).toBeGreaterThan(1000);

    expect(widthsWiderThanPhone(html)).toEqual([]);
  });

  it("renders seeded rows, not empty states, on the list pages", async () => {
    expect(inShell("/today", await TodayPage())).toContain(LONG_CLIENT);
    expect(inShell("/clients", await ClientsPage())).toContain(LONG_CLIENT);
    expect(inShell("/services", await ServicesPage())).toContain(LONG_SERVICE);
    expect(inShell("/payments", await PaymentsPage())).toContain(LONG_CLIENT);
    expect(inShell("/settings", await SettingsPage({}))).toContain('data-day-of-week="1"');
  });

  it.each([
    ["outstanding", { hasActiveService: false, hasOpenHours: false }],
    ["complete", { hasActiveService: true, hasOpenHours: true }],
  ])("the %s first-run checklist carries no fixed width over 390px", (_, status) => {
    const html = inShell("/today", <SetupChecklist slug="ada-salon" status={status} />);

    expect(html).toContain("Add your first service");
    expect(widthsWiderThanPhone(html)).toEqual([]);
  });

  it("the calendar's booking rows (loaded client-side) carry no fixed width over 390px", () => {
    const html = inShell(
      "/calendar",
      <ul>
        <BookingRow
          booking={{
            id: "booking-1",
            startsAt: new Date().toISOString(),
            status: "confirmed",
            client: { name: LONG_CLIENT },
            service: { name: LONG_SERVICE },
          }}
          busy={false}
          onCancel={() => {}}
          onNoShow={() => {}}
          onReschedule={() => {}}
          timeZone="Africa/Lagos"
        />
      </ul>
    );

    expect(html).toContain(LONG_CLIENT);
    expect(widthsWiderThanPhone(html)).toEqual([]);
  });
});
