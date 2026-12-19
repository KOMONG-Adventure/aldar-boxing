import { sendChatPush } from "@/lib/chat-push";
import { after, NextResponse } from "next/server";
import { authorizeTeacher } from "@/lib/teacher-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";

async function handle(request: Request) {
  const actor = await authorizeTeacher(request, false, true);
  if (actor instanceof NextResponse) return actor;
  const fail = (status: number) =>
    NextResponse.json(
      { error: "Чат эсвэл ангийн мэдээллийг шалгана уу." },
      { status },
    );
  if (!["teacher", "child", "parent"].includes(actor.role)) return fail(403);
  const db = getSupabaseAdmin();
  const child = actor.role !== "teacher";
  const peer = new URL(request.url).searchParams.get("peer");
  const from = child ? "child_id" : "teacher_id",
    to = child ? "teacher_id" : "child_id";
  const classes = await db
    .from("child_classes")
    .select("*")
    .eq(from, actor.user_id);
  const families = actor.role === "child" ? {data: [],error:null} : await db.from("family_chat_classes").select("*").eq(from,actor.user_id);
  const contacts = [...(classes.data ?? []),...(families.data ?? [])];
  if (classes.error || families.error) {
    console.error("Chat contacts lookup failed", classes.error?.code, families.error?.code);
    return NextResponse.json({error:"Чатын жагсаалт ачаалсангүй. Дахин оролдоно уу."},{status:503});
  }
  if (
    new URL(request.url).searchParams.has("attendance") &&
    child &&
    request.method === "GET"
  ) {
    const profile = await db
      .from("teacher_profiles")
      .select("child_id")
      .eq("user_id", actor.user_id)
      .single();
    const rows = await db
      .from("attendance_records")
      .select("id,date,status,check_in_time,check_out_time,sessions(title)")
      .eq("student_id", profile.data?.child_id || "")
      .order("date", { ascending: false })
      .limit(200);
    return rows.error ? fail(503) : NextResponse.json(rows.data);
  }
  if (!peer)
    return request.method === "GET"
      ? NextResponse.json(contacts)
      : fail(400);
  if (!contacts.some((c) => c[to] === peer)) return fail(403);
  if (request.method === "POST") {
    const { message } = (await request.json().catch(() => null)) ?? {};
    if (typeof message !== "string" || !message.trim() || message.length > 1000)
      return fail(400);
    const sent = await db.from("club_messages").insert({
      [from]: actor.user_id,
      [to]: peer,
      from_child: child,
      message: message.trim(),
    });
    if (sent.error) return fail(503);
    after(() => sendChatPush(peer).catch(() => console.error("Chat push dispatch failed")));
    return NextResponse.json({ success: true });
  }
  const messages = await db
    .from("club_messages")
    .select("id,message,from_child,created_at")
    .eq(from, actor.user_id)
    .eq(to, peer)
    .order("created_at", { ascending: false })
    .limit(100);
  return messages.error
    ? fail(503)
    : NextResponse.json(messages.data.reverse());
}
export { handle as GET, handle as POST };
