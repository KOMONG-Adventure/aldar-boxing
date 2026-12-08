import { NextResponse } from "next/server";
import { authorizeTeacher } from "@/lib/teacher-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";
export async function GET(request: Request) {
  const actor = await authorizeTeacher(request, false, true);
  if (actor instanceof NextResponse) return actor;
  const db = getSupabaseAdmin();
  const result = await db
    .from("user_notifications")
    .select("id,title,message,created_at,read_at")
    .eq("recipient_id", actor.user_id)
    .order("created_at", { ascending: false })
    .limit(100);
  if (result.error)
    return NextResponse.json(
      { error: "Мэдэгдэл татаж чадсангүй." },
      { status: 503 },
    );
  return NextResponse.json(result.data, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
export async function PATCH(request: Request) {
  const actor = await authorizeTeacher(request, false, true);
  if (actor instanceof NextResponse) return actor;
  const result = await getSupabaseAdmin()
    .from("user_notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("recipient_id", actor.user_id)
    .is("read_at", null);
  if (result.error)
    return NextResponse.json({ error: "Хадгалж чадсангүй." }, { status: 503 });
  return NextResponse.json({ success: true });
}
export async function POST(request: Request) {
  const actor = await authorizeTeacher(request, true);
  if (actor instanceof NextResponse) return actor;
  try {
    const body = await request.json();
    if (
      !["teacher", "parent"].includes(body.audience) ||
      typeof body.title !== "string" ||
      !body.title.trim() ||
      body.title.length > 120 ||
      typeof body.message !== "string" ||
      !body.message.trim() ||
      body.message.length > 2000
    )
      return NextResponse.json(
        { error: "Хүлээн авагч, гарчиг, мэдэгдлээ оруулна уу." },
        { status: 400 },
      );
    const db = getSupabaseAdmin();
    let query = db
      .from("teacher_profiles")
      .select("user_id")
      .eq("role", body.audience)
      .eq("enabled", true);
    if (body.recipientId) query = query.eq("user_id", body.recipientId);
    const recipients = await query;
    if (recipients.error) throw recipients.error;
    if (!recipients.data.length)
      return NextResponse.json(
        { error: "Хүлээн авагч олдсонгүй." },
        { status: 400 },
      );
    const rows = recipients.data.map((p) => ({
      recipient_id: p.user_id,
      sender_id: actor.user_id,
      title: body.title.trim(),
      message: body.message.trim(),
    }));
    const sent = await db.from("user_notifications").insert(rows);
    if (sent.error) throw sent.error;
    return NextResponse.json({ success: true, count: rows.length });
  } catch {
    return NextResponse.json(
      { error: "Мэдэгдэл илгээж чадсангүй." },
      { status: 400 },
    );
  }
}
