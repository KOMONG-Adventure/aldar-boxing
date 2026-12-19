import { NextResponse } from "next/server";
import { authorizeTeacher } from "@/lib/teacher-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { chatPushKeys } from "@/lib/chat-push";

function validEndpoint(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port && !url.hash &&
      ["fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com", "notify.windows.com"]
        .some(host => url.hostname === host || url.hostname.endsWith("." + host));
  } catch { return false; }
}

async function handle(request: Request) {
  const actor = await authorizeTeacher(request, false, true);
  if (actor instanceof NextResponse) return actor;
  try {
    if (request.method === "GET") {
      const keys = await chatPushKeys(true);
      return NextResponse.json({ publicKey: keys?.public_key }, {headers: {"Cache-Control":"private, no-store"}});
    }
    const subscription = await request.json();
    if (!validEndpoint(subscription?.endpoint)) return NextResponse.json({error:"Төхөөрөмжийн бүртгэл буруу байна."},{status:400});
    const db = getSupabaseAdmin();
    if (request.method === "DELETE") {
      const {error} = await db.from("chat_push_subscriptions").delete()
        .eq("endpoint", subscription.endpoint).eq("user_id", actor.user_id);
      if (error) throw error;
    } else {
      const {p256dh, auth} = subscription.keys ?? {};
      if (typeof p256dh !== "string" || typeof auth !== "string" ||
          !/^[\w-]{87}$/.test(p256dh) || !/^[\w-]{22}$/.test(auth)) {
        return NextResponse.json({error:"Төхөөрөмжийн түлхүүр буруу байна."},{status:400});
      }
      const {error} = await db.from("chat_push_subscriptions").upsert({
        endpoint: subscription.endpoint, user_id: actor.user_id,
        subscription: {endpoint:subscription.endpoint, keys:{p256dh,auth}},
      });
      if (error) throw error;
    }
    return NextResponse.json({success:true});
  } catch {
    return NextResponse.json({error:"Push мэдэгдлийн тохиргоог хадгалж чадсангүй."},{status:503});
  }
}
export { handle as GET, handle as POST, handle as DELETE };
