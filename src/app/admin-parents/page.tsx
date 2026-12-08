import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getTeacher } from "@/lib/teacher-auth";
import PortalAdmin from "@/components/PortalAdmin";
async function Content() {
  const actor = await getTeacher();
  if (!actor) redirect("/bagsh");
  if (actor.role !== "super_admin") redirect("/");
  return <PortalAdmin />;
}
export default function Page() {
  return (
    <Suspense fallback={<p>Уншиж байна…</p>}>
      <Content />
    </Suspense>
  );
}
