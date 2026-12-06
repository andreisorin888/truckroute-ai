import { geocode } from "@/lib/providers/geocode";

export async function POST(req: Request) {
  const { query, near } = (await req.json()) as { query?: string; near?: { lat: number; lng: number } };
  if (!query || query.length > 300) return Response.json({ error: "query required" }, { status: 400 });
  try {
    return Response.json(await geocode(query, near));
  } catch (e) {
    return Response.json({ error: `Căutarea locului a eșuat: ${(e as Error).message}` }, { status: 502 });
  }
}
