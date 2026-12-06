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
        rules.warnings.push("Extragerea cu AI a omis unele locuri; folosesc extragerea cu reguli.");
        return Response.json(rules);
      }
      return Response.json(ai);
    }
  } catch (e) {
    rules.warnings.push(`Extragerea cu AI nu e disponibilă (${(e as Error).message}); folosesc extragerea cu reguli.`);
  }
  return Response.json(rules);
}
