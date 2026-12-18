import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { authorizeTeacher } from "@/lib/teacher-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";
export async function GET(request: Request) {
  const actor = await authorizeTeacher(request, true);
  if (actor instanceof NextResponse) return actor;
  const db = getSupabaseAdmin();
  const [accounts, students, links, classes] = await Promise.all([
    db
      .from("teacher_profiles")
      .select(
        "user_id,username,name,role,enabled,pending,child_id,request_data",
      )
      .order("name"),
    db.from("students").select("id,name,last_name").order("name"),
    db.from("student_parent_links").select("parent_id,student_id"),
    db.from("sessions").select("id,title,coach,teacher_id"),
  ]);
  if (accounts.error || students.error || links.error || classes.error)
    return NextResponse.json(
      { error: "Мэдээлэл татаж чадсангүй." },
      { status: 503 },
    );
  return NextResponse.json(
    {
      accounts: accounts.data,
      classes: classes.data,
      currentUserId: actor.user_id,
      parents: accounts.data.filter((a) => a.role === "parent"),
      students: students.data,
      links: links.data,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function DELETE(request: Request) {
  const actor = await authorizeTeacher(request, true);
  if (actor instanceof NextResponse) return actor;
  try {
    const id = new URL(request.url).searchParams.get("id");
    const body = await request.json();
    if (
      !id ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(
        id,
      ) ||
      typeof body.confirmation !== "string"
    )
      return NextResponse.json(
        { error: "Устгах аккаунтаа сонгож баталгаажуулна уу." },
        { status: 400 },
      );
    const db = getSupabaseAdmin();
    const prepared = await db.rpc("prepare_account_deletion", {
      p_actor: actor.user_id,
      p_target: id,
      p_confirmation: body.confirmation,
    });
    if (prepared.error)
      return NextResponse.json(
        {
          error:
            prepared.error.code === "P0001"
              ? prepared.error.message
              : "Аккаунтыг устгахад бэлдэж чадсангүй.",
        },
        { status: 409 },
      );
    if (!prepared.data) return NextResponse.json({ success: true });
    // Disable application access first, since deleting Auth alone does not revoke an existing JWT.
    const deleted = await db.auth.admin.deleteUser(id);
    if (deleted.error && deleted.error.status !== 404)
      return NextResponse.json(
        {
          error:
            "Нэвтрэх эрх хаагдсан боловч аккаунтыг бүрэн устгаж чадсангүй. Дахин оролдоно уу.",
          disabled: true,
        },
        { status: 503 },
      );
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Аккаунт устгаж чадсангүй." },
      { status: 400 },
    );
  }
}
export async function POST(request: Request) {
  const actor = await authorizeTeacher(request, true);
  if (actor instanceof NextResponse) return actor;
  try {
    const body = await request.json();
    const role = body.role === "child" ? "child" : "parent";
    if (
      role === "child" &&
      (!Array.isArray(body.studentIds) || body.studentIds.length !== 1)
    )
      return NextResponse.json(
        { error: "Нэг сурагч сонгоно уу." },
        { status: 400 },
      );
    if (body.studentIds === undefined) body.studentIds = [];
    const username =
      typeof body.username === "string"
        ? body.username.trim().toLowerCase()
        : "";
    if (
      !/^[a-z0-9._-]{3,40}$/.test(username) ||
      typeof body.password !== "string" ||
      body.password.length < 10 ||
      body.password.length > 128 ||
      typeof body.name !== "string" ||
      !body.name.trim() ||
      body.name.length > 100 ||
      !Array.isArray(body.studentIds) ||
      body.studentIds.length > 20 ||
      body.studentIds.some((s: unknown) => typeof s !== "string")
    )
      return NextResponse.json(
        {
          error:
            "Нэр, нэвтрэх нэр, 10-аас доошгүй тэмдэгттэй нууц үг оруулна уу.",
        },
        { status: 400 },
      );
    const db = getSupabaseAdmin();
    const ids = [...new Set<string>(body.studentIds)];
    const students = ids.length
      ? await db.from("students").select("id").in("id", ids)
      : { data: [], error: null };
    if (students.error) throw students.error;
    if (students.data.length !== ids.length)
      return NextResponse.json(
        { error: "Сонгосон хүүхэд олдсонгүй." },
        { status: 400 },
      );
    const email = `${randomUUID()}@parents.aldar.invalid`;
    const created = await db.auth.admin.createUser({
      email,
      password: body.password,
      email_confirm: true,
    });
    if (created.error || !created.data.user)
      return NextResponse.json(
        { error: "Аккаунт үүсгэж чадсангүй. Нууц үгээ шалгана уу." },
        { status: 400 },
      );
    const user = created.data.user.id;
    const profile = await db.from("teacher_profiles").insert({
      user_id: user,
      username,
      name: body.name.trim(),
      login_email: email,
      role,
      child_id: role === "child" ? ids[0] : null,
    });
    if (profile.error) {
      await db.auth.admin.deleteUser(user);
      return NextResponse.json(
        { error: "Нэвтрэх нэр ашиглагдсан эсвэл бүртгэл хадгалагдсангүй." },
        { status: 400 },
      );
    }
    const links =
      role === "parent" && ids.length
        ? await db
            .from("student_parent_links")
            .insert(ids.map((student_id) => ({ parent_id: user, student_id })))
        : { error: null };
    if (links.error) {
      await db.auth.admin.deleteUser(user);
      throw links.error;
    }
    return NextResponse.json({ success: true }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Аккаунт үүсгэж чадсангүй." },
      { status: 400 },
    );
  }
}

export async function PATCH(request: Request) {
  const actor = await authorizeTeacher(request, true);
  if (actor instanceof NextResponse) return actor;
  const db = getSupabaseAdmin();
  const fail = (error: string) => NextResponse.json({ error }, { status: 409 });
  const { id, action, studentId, teacherId } = await request.json();
  if (typeof id !== "string") return fail("Сонголтоо шалгана уу.");
  if (action === "assign") {
    if (teacherId) {
      const teacher = await db
        .from("teacher_profiles")
        .select("name")
        .eq("role", "teacher")
        .eq("enabled", true)
        .eq("user_id", teacherId)
        .single();
      if (!teacher.data) return fail("Багш олдсонгүй.");
    }
    const saved = await db
      .from("sessions")
      .update({ teacher_id: teacherId || null })
      .eq("id", id)
      .select("id")
      .single();
    return saved.error
      ? fail("Холбож чадсангүй.")
      : NextResponse.json({ success: true });
  }
  if (action === "approve") {
    const result = await db.rpc("approve_registration", {
      p_actor: actor.user_id,
      p_user: id,
      p_student: studentId || null,
    });
    return result.error
      ? fail(
          result.error.code === "23505"
            ? "Энэ сурагч эрхтэй байна."
            : result.error.message,
        )
      : NextResponse.json({ success: true });
  }
  const profile = await db
    .from("teacher_profiles")
    .select("role")
    .eq("user_id", id)
    .eq("pending", true)
    .single();
  if (!profile.data || !["approve", "reject"].includes(action))
    return fail("Хүсэлт шийдэгдсэн байна.");
  const child = profile.data.role === "child" && action === "approve";
  if (child && !studentId) return fail("Сурагчаа сонгоно уу.");
  const saved = await db
    .from("teacher_profiles")
    .update({
      pending: false,
      enabled: action === "approve",
      child_id: child ? studentId : null,
    })
    .eq("pending", true)
    .eq("user_id", id)
    .select("user_id")
    .single();
  if (saved.error)
    return fail(
      saved.error.code === "23505"
        ? "Энэ сурагч эрхтэй байна."
        : "Хүсэлт шинэчлэгдсэн байна.",
    );
  if (action === "reject") {
    const removed = await db.auth.admin.deleteUser(id);
    if (removed.error) return fail("Эрх идэвхгүй. Хүмүүс хэсгээс устгана уу.");
  }
  await db
    .from("user_notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("event_key", "request:" + id);
  return NextResponse.json({ success: true });
}
