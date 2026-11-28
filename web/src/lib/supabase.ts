import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Readings } from "./control/model";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabaseConfigured = Boolean(url && key);

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!url || !key) throw new Error("Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and the publishable key in .env.local.");
  client ??= createClient(url, key, { realtime: { params: { eventsPerSecond: 20 } } });
  return client;
}

// Helmets publish sensor readings here every couple of seconds; they are not stored in the database.
export const LIVE_CHANNEL = "site-live";
export const READINGS_EVENT = "readings";
export const LINK_TIMEOUT_MS = 10_000;

export interface LivePacket {
  helmetId: string;
  readings: Readings;
  moving: boolean;
  at: number;
}

// Next readable ID in a numbered series: R-201, R-202… (IDs that aren't plain numbers are ignored).
export function nextId(prefix: string, ids: string[], start = 1) {
  const max = ids.reduce((m, id) => {
    const n = id.startsWith(prefix) && /^\d+$/.test(id.slice(prefix.length)) ? Number(id.slice(prefix.length)) : 0;
    return Math.max(m, n);
  }, start - 1);
  return `${prefix}${max + 1}`;
}

export function newId(prefix: string) {
  return `${prefix}${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}
