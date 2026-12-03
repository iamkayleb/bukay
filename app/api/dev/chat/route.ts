import { NextResponse } from "next/server";

import { prisma } from "@/app/db/prisma";
import type { AgentRuntime } from "@/app/lib/agent/runtime";
import { createBookingAgent } from "@/app/lib/agent/runtime";
import { createClaudePlanner } from "@/app/lib/agent/planner-claude";
import { runWithTenantContext } from "@/app/tenancy/tenant-context";

/**
 * Development-only endpoint for driving the booking agent from a browser.
 *
 * This is the same agent that will sit behind WhatsApp: the same system
 * prompt, the same `lookup_availability` and `create_booking` tools against the
 * same database, the same two-phase hold-then-confirm, the same handoff. The
 * only thing missing is the Meta transport, which is weeks of approval and
 * nothing to do with whether the product works.
 *
 * It is off unless `ENABLE_DEV_CHAT=true`, and off in production regardless.
 * The agent carries no authentication of its own — it books as the tenant the
 * request names — so this must never be reachable from a deployed site.
 *
 * Sessions are held in memory, one `AgentRuntime` per conversation. The
 * runtime keeps the transcript, so the browser sends only the new message.
 * Replaying history through `send()` instead would re-run the model AND the
 * tools for every earlier turn — duplicate holds, duplicate bookings, and a
 * bill that grows quadratically. In-memory is wrong for production and exactly
 * right for a single-process demo.
 */

export const dynamic = "force-dynamic";

function enabled(): boolean {
  return process.env.NODE_ENV !== "production" && process.env.ENABLE_DEV_CHAT === "true";
}

type Session = { agent: AgentRuntime; tenantId: string; startedAt: number };

/** Survives module reload in dev, where Next re-evaluates route modules. */
const sessions: Map<string, Session> =
  (globalThis as { __bukayDevChat?: Map<string, Session> }).__bukayDevChat ??
  ((globalThis as { __bukayDevChat?: Map<string, Session> }).__bukayDevChat = new Map());

const SESSION_TTL_MS = 60 * 60 * 1000;

function reap(now: number) {
  for (const [id, session] of sessions) {
    if (now - session.startedAt > SESSION_TTL_MS) sessions.delete(id);
  }
}

export async function POST(request: Request) {
  if (!enabled()) {
    // 404, not 403: a disabled dev surface should not advertise that it exists.
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let body: { slug?: string; sessionId?: string; message?: string; reset?: boolean };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Expected a JSON body" }, { status: 400 });
  }

  const slug = String(body.slug ?? "demo").trim();
  const sessionId = String(body.sessionId ?? "").trim();
  if (!sessionId) {
    return NextResponse.json({ error: "sessionId is required" }, { status: 400 });
  }

  if (body.reset) {
    sessions.delete(sessionId);
    return NextResponse.json({ ok: true, reset: true });
  }

  const message = String(body.message ?? "").trim();
  if (!message) {
    return NextResponse.json({ error: "message is required" }, { status: 400 });
  }

  const tenant = await prisma.tenant.findUnique({ where: { slug } });
  if (!tenant) {
    return NextResponse.json({ error: `No tenant with slug '${slug}'` }, { status: 404 });
  }

  reap(Date.now());

  let session = sessions.get(sessionId);
  if (!session || session.tenantId !== tenant.id) {
    let planner;
    try {
      planner = createClaudePlanner();
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "planner unavailable" },
        { status: 503 }
      );
    }
    session = {
      agent: createBookingAgent({
        tenantId: tenant.id,
        conversationId: `dev-chat-${sessionId}`,
        planner,
      }),
      tenantId: tenant.id,
      startedAt: Date.now(),
    };
    sessions.set(sessionId, session);
  }

  try {
    const reply = await runWithTenantContext({ tenantId: tenant.id }, () =>
      session.agent.send(message)
    );
    return NextResponse.json({
      reply,
      halted: session.agent.halted,
      // The tool trail is the point of the demo: it shows the agent checking
      // real availability rather than inventing a time.
      tools: session.agent.transcript
        .filter((entry) => entry.role === "tool")
        .map((entry) => ({ name: entry.name ?? "tool", result: entry.content })),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "agent failed" },
      { status: 500 }
    );
  }
}
