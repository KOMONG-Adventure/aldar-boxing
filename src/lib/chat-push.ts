import "server-only";
import { generateVAPIDKeys, sendNotification } from "web-push";
import { getSupabaseAdmin } from "./supabase/server";

export async function chatPushKeys(create = false) {
  const db = getSupabaseAdmin();
  let result = await db.from("chat_push_keys").select("public_key,private_key").maybeSingle();
  if (result.error) throw result.error;
  if (!result.data && create) {
    const keys = generateVAPIDKeys();
    const saved = await db.from("chat_push_keys").upsert({
      id: true, public_key: keys.publicKey, private_key: keys.privateKey,
    }, { onConflict: "id", ignoreDuplicates: true });
    if (saved.error) throw saved.error;
    result = await db.from("chat_push_keys").select("public_key,private_key").single();
    if (result.error) throw result.error;
  }
  return result.data;
}

export async function sendChatPush(userId: string) {
  const db = getSupabaseAdmin();
  const { data, error } = await db.from("chat_push_subscriptions")
    .select("endpoint,subscription").eq("user_id", userId);
  if (error) throw error;
  if (!data.length) return;
  const keys = await chatPushKeys();
  if (!keys) return;
  await Promise.all(data.map(async ({endpoint, subscription}) => {
    try {
      await sendNotification(subscription, JSON.stringify({ title: "Шинэ зурвас" }), {
        TTL: 3600,
        timeout: 5000,
        vapidDetails: { subject: "https://boxing-club-app-delta.vercel.app", publicKey: keys.public_key, privateKey: keys.private_key },
      });
    } catch (error) {
      const status = (error as {statusCode?: number}).statusCode;
      if (status === 404 || status === 410) {
        await db.from("chat_push_subscriptions").delete().eq("endpoint", endpoint).eq("user_id", userId);
      } else console.error("Chat push delivery failed", status);
    }
  }));
}

