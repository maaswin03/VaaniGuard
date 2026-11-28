import { connection } from "next/server";
import { supabaseConfigured } from "@/lib/supabase";

// Liveness and what this server has connected. Used by the Docker health check, and by the helmet to decide
// between Sarvam voice and its on-device fallback. Reports only true/false, never a key.
export async function GET() {
  await connection();
  return Response.json(
    {
      status: "ok",
      database: supabaseConfigured,
      voice: Boolean(process.env.SARVAM_API_KEY),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
