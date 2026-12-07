import "server-only";
import { cookies } from "next/headers";
import type { Session } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "./supabase/server";

export async function saveParentSession(session: Session) {
  const jar = await cookies();
  const options = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/" };
  jar.set("parent_access", session.access_token, { ...options, maxAge: session.expires_in });
  jar.set("parent_refresh", session.refresh_token, { ...options, maxAge: 604800 });
}

export async function getParent() {
  const jar = await cookies();
  const client = getSupabaseAdmin();
  let token = jar.get("parent_access")?.value;
  if (!token && jar.get("parent_refresh")?.value) {
    const { data, error } = await client.auth.refreshSession({ refresh_token: jar.get("parent_refresh")!.value });
    if (error || !data.session) return null;
    await saveParentSession(data.session);
    token = data.session.access_token;
  }
  if (!token) return null;
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return null;
  const profile = await getSupabaseAdmin().from("parent_profiles")
    .select("user_id,name,phone").eq("user_id", data.user.id).maybeSingle();
  if (profile.error) throw profile.error;
  return profile.data;
}
