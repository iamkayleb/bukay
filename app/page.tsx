import { whatsappStartLink } from "@/app/lib/whatsapp/link";

export default function HomePage() {
  const whatsappUrl = whatsappStartLink();

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center gap-6 bg-bg px-6 py-10">
      <header className="space-y-3">
        <p className="text-ds-xs uppercase tracking-[0.2em] text-accent">Bukay</p>
        <h1 className="font-heading text-3xl font-heading text-ink md:text-4xl">
          Bookings on WhatsApp
        </h1>
        <p className="text-ds-base text-muted">
          Bukay takes bookings over WhatsApp for your business and collects payment when clients
          book — no dashboard, no new app to learn.
        </p>
      </header>

      {whatsappUrl ? (
        <a
          data-testid="landing-primary-action"
          href={whatsappUrl}
          className="inline-flex min-h-[44px] w-fit items-center justify-center rounded-btn bg-accent px-5 py-control-y text-ds-base font-semibold text-accent-contrast"
        >
          Start on WhatsApp
        </a>
      ) : (
        <div className="space-y-3" data-testid="whatsapp-unconfigured">
          <p className="text-ds-sm text-muted">
            WhatsApp is not configured yet. The shared Bukay number will appear here once Meta
            approves it.
          </p>
          <span
            data-testid="landing-primary-action"
            className="inline-flex min-h-[44px] w-fit cursor-not-allowed items-center justify-center rounded-btn bg-accent px-5 py-control-y text-ds-base font-semibold text-accent-contrast opacity-80"
            aria-disabled="true"
          >
            Start on WhatsApp
          </span>
        </div>
      )}
    </main>
  );
}
