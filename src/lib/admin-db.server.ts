import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const OLD_HOSTS = ["lovable.cloud", "uyzbldpwfzikftyrajjc"];

function isNewSupabaseApiKey(value: string): boolean {
  return value.startsWith("sb_publishable_") || value.startsWith("sb_secret_");
}

function createSupabaseFetch(supabaseKey: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
    );
    if (init?.headers) new Headers(init.headers).forEach((value, key) => headers.set(key, value));
    if (isNewSupabaseApiKey(supabaseKey) && headers.get("Authorization") === `Bearer ${supabaseKey}`) {
      headers.delete("Authorization");
    }
    headers.set("apikey", supabaseKey);
    return fetch(input, { ...init, headers });
  };
}

function adminUrl(): string {
  const candidates = [import.meta.env.VITE_SUPABASE_URL, process.env["VITE_SUPABASE_URL"], process.env["SUPABASE_URL"]];
  for (const candidate of candidates) {
    if (typeof candidate !== "string" || !candidate.startsWith("https://")) continue;
    if (OLD_HOSTS.some((host) => candidate.includes(host))) continue;
    return candidate.replace(/\/+$/, "");
  }
  throw new Error("Catalog URL is not configured");
}

function adminKey(): string {
  const secret = process.env["COMPARA_DB_SECRET"];
  if (typeof secret === "string" && secret.trim().length > 20) return secret.trim();
  throw new Error("COMPARA_DB_SECRET is not configured");
}

function createAdmin(): SupabaseClient<Database> {
  const key = adminKey();
  return createClient<Database>(adminUrl(), key, {
    global: { fetch: createSupabaseFetch(key) },
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
}

let client: SupabaseClient<Database> | undefined;

// Lovable injects SUPABASE_SERVICE_ROLE_KEY for its own database and will not replace it.
// Server jobs read COMPARA_DB_SECRET instead, which is set in the host secret store.
export const supabaseAdmin = new Proxy({} as SupabaseClient<Database>, {
  get(_target, prop, receiver) {
    if (!client) client = createAdmin();
    return Reflect.get(client, prop, receiver);
  },
});
