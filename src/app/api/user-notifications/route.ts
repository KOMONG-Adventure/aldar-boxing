import { imageType } from "@/lib/image-type";
import { NextResponse } from "next/server";
import { authorizeTeacher } from "@/lib/teacher-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";
export async function GET(request: Request) {
  const actor = await authorizeTeacher(request, false, true);
  if (actor instanceof NextResponse) return actor;
  const db = getSupabaseAdmin();
  const result = await db
    .from("user_notifications")
    .select("id,title,message,created_at,read_at,image_path")
    .eq("recipient_id", actor.user_id)
    .order("created_at", { ascending: false })
    .limit(100);
  if (result.error)
    return NextResponse.json(
      { error: "Мэдэгдэл татаж чадсангүй." },
      { status: 503 },
    );
  const paths = [
    ...new Set(
      result.data.flatMap((n) => (n.image_path ? [n.image_path] : [])),
    ),
  ];
  const signed = paths.length
    ? await db.storage.from("club-notices").createSignedUrls(paths, 3600)
    : null;
  const urls = new Map(signed?.data?.map((x) => [x.path, x.signedUrl]));
  return NextResponse.json(
    result.data.map(({ image_path, ...n }) => ({
      ...n,
      image: urls.get(image_path),
    })),
    {
      headers: { "Cache-Control": "private, no-store" },
    },
  );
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
    const form = request.headers
      .get("content-type")
      ?.includes("multipart/form-data")
      ? await request.formData()
      : null;
    const body = form ? Object.fromEntries(form) : await request.json();
    if (
      !["teacher", "parent", "child"].includes(body.audience) ||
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
    const file = form?.get("image");
    let path = null;
    if (file instanceof File && file.size) {
      if (file.size > 3145728)
        return NextResponse.json(
          { error: "3 МБ хүртэл зураг сонгоно уу." },
          { status: 400 },
        );
      const bytes = Buffer.from(await file.arrayBuffer());
      const type = imageType(bytes);
      if (!type)
        return NextResponse.json(
          { error: "PNG, JPG, WebP зураг сонгоно уу." },
          { status: 400 },
        );
      path = crypto.randomUUID() + "." + type[1];
      const upload = await db.storage
        .from("club-notices")
        .upload(path, bytes, { contentType: type[0] });
      if (upload.error) throw upload.error;
    }
    const rows = recipients.data.map((p) => ({
      recipient_id: p.user_id,
      image_path: path,
      sender_id: actor.user_id,
      title: body.title.trim(),
      message: body.message.trim(),
    }));
    const sent = await db.from("user_notifications").insert(rows);
    if (sent.error) {
      if (path) await db.storage.from("club-notices").remove([path]);
      throw sent.error;
    }
    return NextResponse.json({ success: true, count: rows.length });
  } catch {
    return NextResponse.json(
      { error: "Мэдэгдэл илгээж чадсангүй." },
      { status: 400 },
    );
  }
}
