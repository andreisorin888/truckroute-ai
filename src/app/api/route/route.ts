import { routingProvider } from "@/lib/providers/routing";

export async function POST(req: Request) {
  const { points, roadsPerLeg } = (await req.json()) as {
    points?: { lat: number; lng: number }[];
    roadsPerLeg?: string[][];
  };
  if (!points || points.length < 2 || points.length > 100) return Response.json({ error: "2 to 100 points required" }, { status: 400 });
  try {
    return Response.json(await routingProvider().route(points, roadsPerLeg ?? []));
  } catch (e) {
    return Response.json({ error: `Calculul rutei a eșuat: ${(e as Error).message}` }, { status: 502 });
  }
}
