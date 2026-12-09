import { connection } from "next/server";

/** The server's clock, so the browser can measure how far its own clock is off. */
export async function GET() {
  await connection(); // never cached: every call reads the clock now
  return Response.json({ now: Date.now() }, { headers: { "Cache-Control": "no-store" } });
}
