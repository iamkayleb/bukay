"use client";

import { FormEvent, useRef, useState } from "react";

type Turn = { role: "user" | "agent"; content: string };
type ToolTrace = { name: string; result: string };

/**
 * Chat surface for the booking agent.
 *
 * Built from the design tokens like every other enforced route — a demo page
 * that broke the design rules while demonstrating that we enforce them would
 * be its own argument against.
 */
export function DevChat({ slug }: { slug: string }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [tools, setTools] = useState<ToolTrace[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sessionId = useRef(
    `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  );

  async function send(event: FormEvent) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || busy) return;

    setDraft("");
    setError(null);
    setTurns((previous) => [...previous, { role: "user", content: message }]);
    setBusy(true);

    try {
      const response = await fetch("/api/dev/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug, sessionId: sessionId.current, message }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(String(data.error ?? "The agent could not reply."));
        return;
      }
      setTurns((previous) => [...previous, { role: "agent", content: String(data.reply ?? "") }]);
      setTools(Array.isArray(data.tools) ? data.tools : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    await fetch("/api/dev/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ slug, sessionId: sessionId.current, reset: true }),
    }).catch(() => {});
    setTurns([]);
    setTools([]);
    setError(null);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col gap-4 px-6 py-8">
      <header className="space-y-2">
        <p className="text-ds-xs uppercase tracking-[0.2em] text-accent">Bukay · booking agent</p>
        <h1 className="font-heading text-2xl text-ink">Book by chat</h1>
        <p className="text-ds-sm text-muted">
          The same agent that will answer on WhatsApp, with the same tools against the same
          database. Try <span className="text-ink">&ldquo;I want a haircut on Saturday&rdquo;</span>
          .
        </p>
      </header>

      <div
        aria-label="Conversation"
        className="flex min-h-[18rem] flex-col gap-3 rounded-card border border-default bg-surface p-4"
      >
        {turns.length === 0 ? (
          <p className="text-ds-sm text-muted">No messages yet.</p>
        ) : (
          turns.map((turn, index) => (
            <div
              key={index}
              className={
                turn.role === "user"
                  ? "self-end rounded-card bg-accent px-3 py-2 text-ds-sm text-accent-contrast"
                  : "self-start rounded-card border border-default bg-panel px-3 py-2 text-ds-sm text-ink"
              }
            >
              {turn.content}
            </div>
          ))
        )}
        {busy ? <p className="text-ds-sm text-muted">Checking availability…</p> : null}
      </div>

      {error ? (
        <p role="alert" className="rounded-card border border-neg px-3 py-2 text-ds-sm text-neg">
          {error}
        </p>
      ) : null}

      <form onSubmit={send} className="flex gap-2">
        <label className="sr-only" htmlFor="message">
          Message
        </label>
        <input
          id="message"
          name="message"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Type a message"
          className="min-h-[44px] w-full rounded-input border border-default bg-input px-3 py-2 text-ds-sm text-ink outline-none focus:border-accent"
        />
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-[44px] items-center justify-center rounded-btn bg-accent px-4 text-ds-sm font-semibold text-accent-contrast disabled:opacity-60"
        >
          Send
        </button>
      </form>

      {tools.length > 0 ? (
        <section className="space-y-2">
          <h2 className="text-ds-xs uppercase tracking-[0.18em] text-muted">
            Tools the agent called
          </h2>
          <ol className="space-y-2">
            {tools.map((tool, index) => (
              <li
                key={index}
                className="rounded-card border border-default bg-panel px-3 py-2 text-ds-xs text-muted"
              >
                <span className="text-ink">{tool.name}</span>
                <pre className="mt-1 overflow-x-auto whitespace-pre-wrap break-all">
                  {tool.result.slice(0, 400)}
                </pre>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <button
        type="button"
        onClick={reset}
        className="inline-flex min-h-[44px] items-center self-start text-ds-sm text-muted underline"
      >
        Start over
      </button>
    </main>
  );
}
