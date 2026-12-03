import Link from "next/link";

import { isSetupComplete, type SetupStatus } from "../setup-status";

type ChecklistItem = {
  label: string;
  href: string;
  done: boolean;
};

export function setupChecklistItems(status: SetupStatus): ChecklistItem[] {
  return [
    { label: "Add your first service", href: "/services", done: status.hasActiveService },
    { label: "Set your opening hours", href: "/settings", done: status.hasOpenHours },
  ];
}

export function SetupChecklist({ status, slug }: { status: SetupStatus; slug: string }) {
  const items = setupChecklistItems(status);
  const complete = isSetupComplete(status);
  const doneCount = items.filter((item) => item.done).length;

  return (
    <section
      aria-labelledby="setup-checklist-heading"
      className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-4 py-4 sm:px-5"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-base font-semibold text-white" id="setup-checklist-heading">
          {complete ? "You're ready to take bookings" : "Get ready to take bookings"}
        </h3>
        <p className="text-xs font-medium tabular-nums text-slate-400">
          {doneCount} of {items.length} done
        </p>
      </div>

      <ul aria-label="Setup checklist" className="mt-3 space-y-2">
        {items.map((item) => (
          <li key={item.href}>
            <Link
              className="flex items-center gap-3 rounded-md border border-slate-800 bg-slate-900/60 px-3 py-3 hover:bg-slate-900"
              data-done={item.done ? "true" : "false"}
              href={item.href}
            >
              <span
                aria-hidden="true"
                className={
                  item.done
                    ? "flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-400 text-xs font-bold text-slate-950"
                    : "h-5 w-5 shrink-0 rounded-full border border-slate-500"
                }
              >
                {item.done ? "✓" : null}
              </span>
              <span
                className={item.done ? "text-sm text-slate-400 line-through" : "text-sm text-white"}
              >
                {item.label}
              </span>
              <span className="ml-auto text-xs font-medium text-slate-400">
                {item.done ? "Done" : "To do"}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {complete ? (
        <p className="mt-4 text-sm text-slate-300">
          Your booking page is live. Send customers to{" "}
          <Link className="font-medium text-emerald-300 underline" href={`/${slug}`}>
            /{slug}
          </Link>
          .
        </p>
      ) : null}
    </section>
  );
}
