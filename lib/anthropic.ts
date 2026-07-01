// Server-side Claude client. This module must only ever be imported by server
// code (the API route) — it reads the secret key from the environment.

import Anthropic from "@anthropic-ai/sdk";
import type {
  CompanionContext,
  CompanionEvent,
  CompanionResponse,
} from "@/types";
import {
  EXPRESSIONS,
  SYSTEM_PROMPT,
  buildUserPrompt,
  defaultExpression,
} from "@/lib/companionPrompts";

// The model is pinned here — one line to change if you ever want wittier
// (e.g. "claude-sonnet-4-6") or different dialogue.
export const COMPANION_MODEL = "claude-haiku-4-5";

let client: Anthropic | null = null;

function getClient(): Anthropic | null {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  if (!client) client = new Anthropic(); // reads ANTHROPIC_API_KEY from env
  return client;
}

/**
 * Generate the Shiba's line for an event. Returns null if no API key is set;
 * throws if the API call itself fails (the route handles both by falling back
 * to a canned line).
 */
export async function generateCompanionLine(
  event: CompanionEvent,
  context: CompanionContext = {},
): Promise<CompanionResponse | null> {
  const anthropic = getClient();
  if (!anthropic) return null;

  const res = await anthropic.messages.create({
    model: COMPANION_MODEL,
    max_tokens: 200,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: buildUserPrompt(event, context) }],
  });

  const textBlock = res.content.find((b) => b.type === "text");
  const text = textBlock && textBlock.type === "text" ? textBlock.text : "";
  return parseLine(text, event);
}

/** Parse the model's JSON line defensively, with sensible fallbacks. */
function parseLine(text: string, event: CompanionEvent): CompanionResponse {
  try {
    const match = text.match(/\{[\s\S]*\}/);
    const obj = JSON.parse(match ? match[0] : text) as {
      message?: unknown;
      expression?: unknown;
    };
    const message =
      typeof obj.message === "string" ? obj.message.trim() : "";
    const expression =
      typeof obj.expression === "string" &&
      (EXPRESSIONS as string[]).includes(obj.expression)
        ? (obj.expression as CompanionResponse["expression"])
        : defaultExpression(event);
    if (message) return { message, expression };
  } catch {
    // fall through to using raw text
  }

  const clean = text.trim();
  return { message: clean, expression: defaultExpression(event) };
}
