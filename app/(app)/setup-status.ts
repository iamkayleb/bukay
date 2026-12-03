import { prisma } from "@/app/db/prisma";
import { runWithTenantContext } from "@/app/tenancy/tenant-context";

export type SetupStatus = {
  /** At least one service with `active: true`. */
  hasActiveService: boolean;
  /** At least one business-hour row with `isClosed: false`. */
  hasOpenHours: boolean;
};

/** True once every first-run item is done. */
export function isSetupComplete(status: SetupStatus): boolean {
  return status.hasActiveService && status.hasOpenHours;
}

/**
 * First-run setup state, derived from the tenant's data rather than a stored flag,
 * so a merchant who deletes every service or closes every day sees the item return.
 */
export async function getSetupStatus(tenantId: string): Promise<SetupStatus> {
  return runWithTenantContext({ tenantId }, async () => {
    const [activeServices, openHours] = await Promise.all([
      prisma.service.count({ where: { tenantId, active: true } }),
      prisma.businessHour.count({ where: { tenantId, isClosed: false } }),
    ]);

    return { hasActiveService: activeServices > 0, hasOpenHours: openHours > 0 };
  });
}
