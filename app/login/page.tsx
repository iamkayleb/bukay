import { LoginForm } from "./login-form";

export const metadata = {
  title: "Sign in to Bukay",
};

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-6 py-12 text-ink">
      <header className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Bukay</p>
        <h1 className="text-2xl font-semibold text-ink">Sign in</h1>
        <p className="text-sm text-muted">
          Enter your phone number to receive a one-time verification code.
        </p>
      </header>
      <LoginForm />
    </main>
  );
}
