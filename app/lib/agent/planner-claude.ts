import Anthropic from "@anthropic-ai/sdk";

import type { AgentTool, ChatMessage, PlannerTurn, ToolCall, TurnPlanner } from "./types";

/**
 * A `TurnPlanner` backed by Claude.
 *
 * `AgentRuntime` takes a planner — a function from (transcript, tools) to a
 * turn. The tests inject a scripted one, which is how the booking agent could
 * be fully built and tested with no model bound and no API key anywhere in the
 * repository. This binds a real one.
 *
 * Nothing about the agent changes. The prompt, the tools, the two-phase
 * hold-then-confirm, the tenant isolation and the handoff all live in
 * `runtime.ts` and `tools/`. This file only decides what to say next.
 *
 * Why the transcript is flattened
 * ===============================
 * `AgentRuntime` stores a tool result as `{role: "tool", name, content}` and an
 * assistant turn as plain text — it never keeps the `tool_use` id that the
 * Messages API pairs a `tool_result` against. Those ids cannot be recovered
 * from the transcript, so tool output is passed back as labelled text in a user
 * turn instead of as a `tool_result` block. The model reads it fine; the cost
 * is that the API cannot enforce the pairing for us.
 *
 * Keeping the ids would mean changing the runtime's message shape, which the
 * red-team suite asserts against. Not worth it for a planner swap.
 */

/** Opus 5. Chosen deliberately; see the effort note below. */
export const PLANNER_MODEL = "claude-opus-5";

/**
 * Booking is a narrow, tool-driven task: look up real slots, hold one, confirm.
 * It does not need deep reasoning, and effort is the main lever on what a
 * conversation costs — output tokens dominate, and thinking is billed as
 * output. Opus 5 defaults to `high`; this sets `low` explicitly.
 *
 * Thinking stays on. Disabling it on Opus 5 has a documented failure mode: the
 * model writes a tool call into its visible text instead of emitting a tool-use
 * block, so the call never runs and nothing errors. Lower effort, not no
 * thinking.
 */
const EFFORT = "low" as const;

const MAX_TOKENS = 2048;

function toToolParam(tool: AgentTool) {
  return {
    name: tool.name,
    description: tool.description,
    input_schema: tool.parameters as Anthropic.Tool.InputSchema,
  };
}

/** The transcript, flattened into Messages API turns. See the note above. */
function toMessages(messages: ChatMessage[]): Anthropic.MessageParam[] {
  const out: Anthropic.MessageParam[] = [];

  // Two turns of the same role in a row is rejected by some request shapes,
  // and it is exactly what a user message followed by tool results produces.
  // Merging is closer to what happened than dropping either.
  const push = (role: "user" | "assistant", content: string) => {
    if (!content) return;
    const previous = out[out.length - 1];
    if (previous && previous.role === role && typeof previous.content === "string") {
      previous.content = `${previous.content}\n${content}`;
      return;
    }
    out.push({ role, content });
  };

  for (const message of messages) {
    if (message.role === "system") continue;

    if (message.role === "tool") {
      push("user", `[tool:${message.name ?? "unknown"}] ${message.content}`.trim());
      continue;
    }

    push(message.role === "assistant" ? "assistant" : "user", message.content.trim());
  }

  // A conversation must open with a user turn.
  while (out.length > 0 && out[0].role !== "user") out.shift();
  return out;
}

function systemPromptOf(messages: ChatMessage[]): string {
  return messages
    .filter((message) => message.role === "system")
    .map((message) => message.content)
    .join("\n\n");
}

export type ClaudePlannerOptions = {
  apiKey?: string;
  model?: string;
  client?: Pick<Anthropic, "messages">;
};

/**
 * Build the planner. Throws if no key is configured, rather than returning a
 * planner that fails on the first turn with the user watching.
 */
export function createClaudePlanner(options: ClaudePlannerOptions = {}): TurnPlanner {
  const apiKey = options.apiKey ?? process.env.ANTHROPIC_API_KEY;
  if (!options.client && !apiKey) {
    throw new Error(
      "ANTHROPIC_API_KEY is not set, so the booking agent has no model to plan with."
    );
  }
  const client = options.client ?? new Anthropic({ apiKey });
  const model = options.model ?? PLANNER_MODEL;

  return async function plan({ messages, tools }): Promise<PlannerTurn> {
    const system = systemPromptOf(messages);
    const response = await client.messages.create({
      model,
      max_tokens: MAX_TOKENS,
      // Cache the system prompt and tool definitions: they are identical on
      // every turn of every conversation, and they are most of the input.
      cache_control: { type: "ephemeral" },
      system,
      output_config: { effort: EFFORT },
      tools: tools.map(toToolParam),
      messages: toMessages(messages),
    });

    if (response.stop_reason === "refusal") {
      return {
        content:
          "I can't help with that. If you'd like to book, tell me which service and roughly when.",
      };
    }

    let content = "";
    const toolCalls: ToolCall[] = [];
    for (const block of response.content) {
      if (block.type === "text") {
        content += block.text;
      } else if (block.type === "tool_use") {
        toolCalls.push({
          name: block.name,
          // Always parse tool input rather than string-matching it: escaping
          // differs between models.
          arguments: (block.input ?? {}) as Record<string, unknown>,
        });
      }
    }

    const turn: PlannerTurn = {};
    if (content.trim()) turn.content = content.trim();
    if (toolCalls.length > 0) turn.toolCalls = toolCalls;
    return turn;
  };
}
