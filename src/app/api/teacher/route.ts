import { createHash, randomBytes, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import {
  getTeacher,
  saveTeacherSession,
  teacherAccess,
} from "@/lib/teacher-auth";

export async function GET() {
  return NextResponse.json(
    { teacher: await getTeacher(true) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin)
    return NextResponse.json(
      { error: "Хүсэлт зөвшөөрөгдөөгүй." },
      { status: 403 },
    );
  try {
    const body = await request.json();
    const client = getSupabaseAdmin();
    if (body.action === "logout") {
      const actor = await getTeacher(true);
      if (actor && typeof body.pushEndpoint === "string") {
        const {error} = await client.from("chat_push_subscriptions").delete().eq("user_id",actor.user_id).eq("endpoint",body.pushEndpoint);
        if (error) console.error("Chat push logout cleanup failed",error.code);
      }
      const jar = await cookies();
      const token = jar.get("teacher_access")?.value;
      if (token) await client.auth.admin.signOut(token, "local");
      jar.delete("teacher_access");
      jar.delete("teacher_refresh");
      return NextResponse.json({ success: true });
    }
    if (body.action === "invite") {
      const denied = await teacherAccess(request, true);
      if (denied) return denied;
      const token = randomBytes(32).toString("hex");
      const { error } = await client.from("teacher_invitations").insert({
        token_hash: createHash("sha256").update(token).digest("hex"),
      });
      if (error) throw error;
      return NextResponse.json({ path: `/bagsh?invite=${token}` });
    }
    if (body.action === "create") {
      const denied = await teacherAccess(request, true);
      if (denied) return denied;
    }
    const username =
      typeof body.username === "string"
        ? body.username.trim().toLowerCase()
        : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (
      !/^[a-z0-9._-]{3,40}$/.test(username) ||
      password.length <
        (["setup", "create", "request"].includes(body.action) ? 10 : 1) ||
      password.length > 128
    ) {
      return NextResponse.json(
        {
          error: ["setup", "create", "request"].includes(body.action)
            ? "Нэвтрэх нэр 3–40 латин тэмдэгт, нууц үг 10–128 тэмдэгт байна."
            : "Нэвтрэх нэр болон нууц үгээ шалгана уу.",
        },
        { status: 400 },
      );
    }
    if (body.action === "create" || body.action === "request") {
      if (
        body.action === "request" &&
        (body.role !== "parent" || !/^\d{8}$/.test(username))
      )
        return NextResponse.json(
          { error: "Утасны 8 оронтой дугаар оруулна уу." },
          { status: 400 },
        );
      if (
        typeof body.name !== "string" ||
        !body.name.trim() ||
        body.name.length > 100
      )
        return NextResponse.json(
          { error: "Багшийн нэрээ оруулна уу." },
          { status: 400 },
        );
      if (body.action === "request") {
        const fields = [
          "last_name",
          "child_name",
          "birth_date",
          "register_number",
          "gender",
          "blood_type",
          "district",
          "address_detail",
          "guardian_name",
          "guardian_phone",
          "relation",
        ];
        if (
          fields.some(
            (k) =>
              typeof body[k] !== "string" ||
              !body[k].trim() ||
              body[k].length > (k === "child_name" ? 120 : 180),
          ) ||
          !/^\d{8}$/.test(body.guardian_phone) ||
          !/^\d{4}-\d{2}-\d{2}$/.test(body.birth_date) ||
          !Number.isFinite(Date.parse(body.birth_date)) ||
          body.birth_date > new Date().toISOString().slice(0, 10) ||
          !["A", "B", "AB", "O", "unknown"].includes(body.blood_type) ||
          !["male", "female"].includes(body.gender) ||
          ["weight", "height"].some(
            (k) =>
              typeof body[k] !== "string" ||
              !/^\d+(\.\d+)?$/.test(body[k]) ||
              Number(body[k]) <= 0 ||
              Number(body[k]) > 300,
          )
        )
          return NextResponse.json(
            { error: "Хүүхдийн мэдээллийг бүрэн, зөв бөглөнө үү." },
            { status: 400 },
          );
        const check = await client
          .from("teacher_profiles")
          .select("user_id")
          .eq("username", username)
          .maybeSingle();
        if (check.data)
          return NextResponse.json(
            { error: "Энэ дугаараар хүсэлт эсвэл данс бүртгэгдсэн байна." },
            { status: 409 },
          );
      }
      const email = `${randomUUID()}@teachers.aldar.invalid`;
      const { data, error } = await client.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      if (error || !data.user)
        return NextResponse.json(
          { error: "Багшийн аккаунт үүсгэж чадсангүй. Нууц үгээ шалгана уу." },
          { status: 400 },
        );
      const { error: profileError } = await client
        .from("teacher_profiles")
        .insert({
          user_id: data.user.id,
          username,
          name: body.name.trim(),
          login_email: email,
          role: body.action === "create" ? "teacher" : body.role,
          request_data:
            body.action === "request"
              ? Object.fromEntries(
                  [
                    "last_name",
                    "child_name",
                    "birth_date",
                    "register_number",
                    "gender",
                    "blood_type",
                    "weight",
                    "height",
                    "district",
                    "address_detail",
                    "guardian_name",
                    "guardian_phone",
                    "relation",
                  ].map((k) => [k, body[k].trim()]),
                )
              : null,
        });
      if (profileError) {
        await client.auth.admin.deleteUser(data.user.id);
        return NextResponse.json(
          {
            error:
              profileError.code === "23505"
                ? "Энэ нэвтрэх нэр ашиглагдсан байна."
                : "Багшийн бүртгэл хадгалж чадсангүй.",
          },
          { status: 400 },
        );
      }
      return NextResponse.json({ success: true, username }, { status: 201 });
    }
    if (body.action === "setup") {
      if (
        typeof body.invite !== "string" ||
        !/^[a-f0-9]{64}$/.test(body.invite)
      )
        throw new Error("Багшийн урилгын холбоос буруу байна.");
      const hash = createHash("sha256").update(body.invite).digest("hex");
      const { data: invitation } = await client
        .from("teacher_invitations")
        .select("token_hash")
        .eq("token_hash", hash)
        .is("used_at", null)
        .gt("expires_at", new Date().toISOString())
        .maybeSingle();
      if (!invitation)
        throw new Error("Урилга ашиглагдсан эсвэл хугацаа дууссан байна.");
      if (
        typeof body.name !== "string" ||
        !body.name.trim() ||
        body.name.length > 100
      )
        throw new Error("Багшийн нэрээ оруулна уу.");
      const email = `${randomUUID()}@teachers.aldar.invalid`;
      const { data, error } = await client.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      if (error || !data.user)
        throw new Error("Багшийн эрх үүсгэх боломжгүй байна.");
      const { error: profileError } = await client.rpc(
        "accept_teacher_invitation",
        {
          p_hash: hash,
          p_user: data.user.id,
          p_username: username,
          p_name: body.name.trim(),
          p_email: email,
        },
      );
      if (profileError) {
        await client.auth.admin.deleteUser(data.user.id);
        throw new Error("Урилга эсвэл нэвтрэх нэр ашиглагдсан байна.");
      }
      return NextResponse.json({ success: true });
    }
    const { data: profile } = await client
      .from("teacher_profiles")
      .select("login_email")
      .eq("username", username)
      .eq("enabled", true)
      .maybeSingle();
    // Always call Auth so invalid usernames receive the same authentication response.
    const { data, error } = await client.auth.signInWithPassword({
      email: profile?.login_email || "unknown@teachers.aldar.invalid",
      password,
    });
    if (error || !data.session || !profile)
      return NextResponse.json(
        { error: "Нэвтрэх нэр эсвэл нууц үг буруу байна." },
        { status: 401 },
      );
    await saveTeacherSession(data.session);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Teacher sign-in failed", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Нэвтрэхэд алдаа гарлаа.",
      },
      { status: 400 },
    );
  }
}
