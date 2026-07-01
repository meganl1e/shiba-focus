// POST /api/companion — the ONLY place the Anthropic key is used. Takes an
// event + light context, returns the Shiba's { message, expression }. Always
// returns a cute line: if the key is missing or the call fails, it falls back
// to a canned response so the app never breaks.

import { NextResponse } from "next/server";
import type { CompanionRequest } from "@/types";
import { generateCompanionLine } from "@/lib/anthropic";
import { cannedResponse } from "@/lib/companionPrompts";

// The Anthropic SDK needs the Node runtime (not edge).
export const runtime = "nodejs";

export async function POST(req: Request) {
  let body: CompanionRequest;
  try {
    body = (await req.json()) as CompanionRequest;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { event, context } = body;
  if (!event) {
    return NextResponse.json({ error: "Missing event" }, { status: 400 });
  }

  try {
    const line = await generateCompanionLine(event, context);
    if (line && line.message) {
      return NextResponse.json(line);
    }
  } catch (err) {
    console.error("Companion generation failed:", err);
  }

  // No key, empty result, or an error → cute canned fallback.
  return NextResponse.json(cannedResponse(event));
}
