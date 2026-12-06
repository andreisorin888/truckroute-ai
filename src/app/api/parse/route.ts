import { parseMessage } from "@/lib/parser";
import { aiParse } from "@/lib/providers/ai";

export async function POST(req: Request) {
  const { message } = (await req.json()) as { message?: string };
  if (!message || message.length > 20000) return Response.json({ error: "message required" }, { status: 400 });
  const rules = parseMessage(message);
  try {
    const ai = await aiParse(message);
    if (ai && ai.stops.length) {
      // Cross-check: if the AI lost checkpoints the rule parser found, prefer the rules result.
      if (ai.stops.length < rules.stops.length) {
        rules.warnings.push("AI extraction missed some places; using the rule-based extraction.");
        return Response.json(rules);
      }
      return Response.json(ai);
    }
  } catch (e) {
    rules.warnings.push(`AI extraction unavailable (${(e as Error).message}); using rule-based extraction.`);
  }
  return Response.json(rules);
}
