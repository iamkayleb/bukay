import { describe, expect, it, vi } from "vitest";

import { createClaudePlanner, PLANNER_MODEL } from "@/app/lib/agent/planner-claude";
import type { AgentTool, ChatMessage } from "@/app/lib/agent/types";

/**
 * The planner's job is translation: `AgentRuntime`'s transcript in, a Messages
 * API request out, and a `PlannerTurn` back. The translation is the part that
 * can be wrong without anything crashing, so it is the part under test.
 *
 * The network call is not tested here and cannot be: a credential for
 * Anthropic's own host cannot be provisioned into this environment. Run the
 * dev chat page once against a real key before relying on it.
 */

const TOOLS: AgentTool[] = [
  {
    name: "lookup_availability",
    description: "Find open slots",
    parameters: { type: "object", properties: { serviceName: { type: "string" } } },
    execute: async () => ({ status: 200, ok: true }),
  },
];

/** Captures the request and returns a scripted response. */
function stubClient(response: Record<string, unknown>) {
  const create = vi.fn().mockResolvedValue({
    stop_reason: "end_turn",
    content: [],
    ...response,
  });
  return { client: { messages: { create } } as never, create };
}

describe("claude planner", () => {
  it("sends the system prompt separately, not as a message", async () => {
    const { client, create } = stubClient({ content: [{ type: "text", text: "hello" }] });
    const plan = createClaudePlanner({ client });

    const messages: ChatMessage[] = [
      { role: "system", content: "You are the booking assistant." },
      { role: "user", content: "hi" },
    ];
    await plan({ messages, tools: TOOLS });

    const request = create.mock.calls[0][0];
    expect(request.system).toContain("booking assistant");
    expect(request.messages.some((m: { role: string }) => m.role === "system")).toBe(false);
    expect(request.model).toBe(PLANNER_MODEL);
  });

  it("passes tool schemas through as input_schema", async () => {
    const { client, create } = stubClient({ content: [{ type: "text", text: "ok" }] });
    await createClaudePlanner({ client })({
      messages: [{ role: "user", content: "hi" }],
      tools: TOOLS,
    });

    const [tool] = create.mock.calls[0][0].tools;
    expect(tool.name).toBe("lookup_availability");
    expect(tool.input_schema).toEqual(TOOLS[0].parameters);
  });

  it("gives tool output back as a labelled user turn", async () => {
    // AgentRuntime never stores the tool_use id the API pairs a tool_result
    // against, so tool output travels as text. If that stopped happening the
    // model would lose every lookup result and start inventing times.
    const { client, create } = stubClient({ content: [{ type: "text", text: "ok" }] });
    await createClaudePlanner({ client })({
      messages: [
        { role: "user", content: "haircut saturday" },
        { role: "tool", name: "lookup_availability", content: '{"slots":["10:00"]}' },
      ],
      tools: TOOLS,
    });

    const { messages } = create.mock.calls[0][0];
    const last = messages[messages.length - 1];
    expect(last.role).toBe("user");
    expect(last.content).toContain("[tool:lookup_availability]");
    expect(last.content).toContain("10:00");
  });

  it("merges consecutive same-role turns instead of sending them raw", async () => {
    // Two user turns in a row is what a user message followed by a tool result
    // produces, and some request shapes reject it.
    const { client, create } = stubClient({ content: [{ type: "text", text: "ok" }] });
    await createClaudePlanner({ client })({
      messages: [
        { role: "user", content: "haircut" },
        { role: "tool", name: "lookup_availability", content: "{}" },
        { role: "tool", name: "lookup_availability", content: "{}" },
      ],
      tools: TOOLS,
    });

    const { messages } = create.mock.calls[0][0];
    for (let i = 1; i < messages.length; i += 1) {
      expect(messages[i].role).not.toBe(messages[i - 1].role);
    }
  });

  it("starts the conversation on a user turn", async () => {
    const { client, create } = stubClient({ content: [{ type: "text", text: "ok" }] });
    await createClaudePlanner({ client })({
      messages: [
        { role: "assistant", content: "stray opener" },
        { role: "user", content: "hi" },
      ],
      tools: TOOLS,
    });
    expect(create.mock.calls[0][0].messages[0].role).toBe("user");
  });

  it("turns tool_use blocks into tool calls with parsed arguments", async () => {
    const { client } = stubClient({
      stop_reason: "tool_use",
      content: [
        { type: "text", text: "Let me check." },
        {
          type: "tool_use",
          name: "lookup_availability",
          input: { serviceName: "Classic Haircut" },
        },
      ],
    });
    const turn = await createClaudePlanner({ client })({
      messages: [{ role: "user", content: "haircut" }],
      tools: TOOLS,
    });

    expect(turn.content).toBe("Let me check.");
    expect(turn.toolCalls).toEqual([
      { name: "lookup_availability", arguments: { serviceName: "Classic Haircut" } },
    ]);
  });

  it("asks for thinking at low effort rather than turning it off", async () => {
    // Disabling thinking on Opus 5 makes it write tool calls into visible text,
    // where they never run and nothing errors. Effort is the cost lever.
    const { client, create } = stubClient({ content: [{ type: "text", text: "ok" }] });
    await createClaudePlanner({ client })({
      messages: [{ role: "user", content: "hi" }],
      tools: TOOLS,
    });
    const request = create.mock.calls[0][0];
    expect(request.output_config?.effort).toBe("low");
    expect(request.thinking).toBeUndefined();
  });

  it("answers a refusal instead of returning an empty turn", async () => {
    const { client } = stubClient({ stop_reason: "refusal", content: [] });
    const turn = await createClaudePlanner({ client })({
      messages: [{ role: "user", content: "..." }],
      tools: TOOLS,
    });
    expect(turn.content).toBeTruthy();
    expect(turn.toolCalls).toBeUndefined();
  });

  it("refuses to build without a key rather than failing mid-conversation", async () => {
    const saved = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    try {
      expect(() => createClaudePlanner()).toThrow(/ANTHROPIC_API_KEY/);
    } finally {
      if (saved !== undefined) process.env.ANTHROPIC_API_KEY = saved;
    }
  });
});
