import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center gap-6 bg-bg px-6 py-10">
      <header className="space-y-3">
        <p className="text-ds-xs uppercase tracking-[0.2em] text-accent">Bukay</p>
        <h1 className="font-heading text-3xl text-ink">This booking link was not recognised</h1>
        <p className="text-ds-base text-muted">
          Ask the business to send you their booking link again.
        </p>
      </header>

      <Link
        data-testid="not-found-primary-action"
        href="/"
        className="inline-flex min-h-[44px] w-fit items-center justify-center rounded-btn bg-accent px-5 py-control-y text-ds-base font-semibold text-accent-contrast"
      >
        Go to Bukay
      </Link>
    </main>
  );
}
