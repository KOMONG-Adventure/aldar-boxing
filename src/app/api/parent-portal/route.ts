import { NextResponse } from "next/server";
import { authorizeTeacher } from "@/lib/teacher-auth";
import { getSupabaseAdmin, STUDENT_PHOTOS_BUCKET } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const actor = await authorizeTeacher(request, false, true);
  if (actor instanceof NextResponse) return actor;
  if (actor.role !== "parent")
    return NextResponse.json(
      { error: "Эцэг эхийн эрх шаардлагатай." },
      { status: 403 },
    );
  try {
    const db = getSupabaseAdmin();
    const links = await db
      .from("student_parent_links")
      .select("student_id")
      .eq("parent_id", actor.user_id);
    if (links.error) throw links.error;
    const ids = links.data.map((r) => r.student_id);
    const children = ids.length
      ? await db
          .from("students")
          .select(
            "id,name,last_name,phone,birth_date,blood_type,gender,weight,height,district,address_detail,guardians,avatar_path,level",
          )
          .in("id", ids)
      : { data: [], error: null };
    if (children.error) throw children.error;
    const photos = await Promise.all(
      children.data.map(async (child) => {
        const signed = child.avatar_path
          ? await db.storage
              .from(STUDENT_PHOTOS_BUCKET)
              .createSignedUrl(child.avatar_path, 3600)
          : null;
        const { avatar_path, ...safe } = child;
        void avatar_path;
        return { ...safe, avatarUrl: signed?.data?.signedUrl || "" };
      }),
    );
    const attendance = ids.length
      ? await db
          .from("attendance_records")
          .select(
            "id,student_id,date,status,check_in_time,check_out_time,sessions(title)",
          )
          .in("student_id", ids)
          .order("date", { ascending: false })
          .limit(300)
      : { data: [], error: null };
    if (attendance.error) throw attendance.error;
    const payments = ids.length
      ? await db
          .from("payments")
          .select("id,student_id,amount,start_date,expire_date,period_months")
          .in("student_id", ids)
          .order("start_date", { ascending: false })
          .limit(300)
      : { data: [], error: null };
    if (payments.error) throw payments.error;
    const classes = ids.length
      ? await db
          .from("session_enrollments")
          .select(
            "student_id,sessions(id,title,coach,session_time_slots(day_of_week,start_time,end_time))",
          )
          .in("student_id", ids)
      : { data: [], error: null };
    if (classes.error) throw classes.error;
    const settings=await db.from("app_settings").select("value").eq("id",true).maybeSingle();
    if(settings.error)throw settings.error;
    const v=settings.data?.value||{};
    return NextResponse.json(
      {
        paymentInstructions:{bank:v.paymentBank||"",account:v.paymentAccount||"",recipient:v.paymentRecipient||"",dueDay:v.paymentDueDay||20},
        profile: actor,
        children: photos,
        attendance: attendance.data,
        payments: payments.data,
        classes: classes.data,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Мэдээлэл татаж чадсангүй." },
      { status: 503 },
    );
  }
}
export async function PATCH(request: Request) {
  const actor = await authorizeTeacher(request, false, true);
  if (actor instanceof NextResponse) return actor;
  if (actor.role !== "parent")
    return NextResponse.json(
      { error: "Эцэг эхийн эрх шаардлагатай." },
      { status: 403 },
    );
  try {
    const body = await request.json();
    const db = getSupabaseAdmin();
    if (typeof body.id !== "string")
      return NextResponse.json(
        { error: "Хүүхдээ сонгоно уу." },
        { status: 400 },
      );
    const link = await db
      .from("student_parent_links")
      .select("student_id")
      .eq("parent_id", actor.user_id)
      .eq("student_id", body.id)
      .maybeSingle();
    if (link.error) throw link.error;
    if (!link.data)
      return NextResponse.json(
        { error: "Энэ хүүхдийн мэдээлэлд хандах эрхгүй." },
        { status: 403 },
      );
    const fields = [
      "name",
      "last_name",
      "phone",
      "birth_date",
      "blood_type",
      "gender",
      "weight",
      "height",
      "district",
      "address_detail",
    ];
    const changes: Record<string, string> = {};
    for (const field of fields)
      if (body[field] !== undefined) {
        if (typeof body[field] !== "string" || body[field].length > 250)
          return NextResponse.json(
            { error: "Талбарын утгыг шалгана уу." },
            { status: 400 },
          );
        changes[field] = body[field].trim();
      }
    if (changes.name !== undefined && !changes.name)
      return NextResponse.json(
        { error: "Нэр хоосон байж болохгүй." },
        { status: 400 },
      );
    if (
      changes.phone !== undefined &&
      !/^\+?[\d ()-]{8,25}$/.test(changes.phone)
    )
      return NextResponse.json(
        { error: "Утасны дугаараа шалгана уу." },
        { status: 400 },
      );
    const result = await db
      .from("students")
      .update({ ...changes, updated_at: new Date().toISOString() })
      .eq("id", body.id)
      .select("id")
      .single();
    if (result.error) throw result.error;
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Мэдээлэл хадгалж чадсангүй." },
      { status: 400 },
    );
  }
}
