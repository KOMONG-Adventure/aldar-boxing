import {NextResponse} from "next/server";
export async function POST(){
 return NextResponse.json({error:"Нээлттэй бүртгэл хаагдсан. Клубийн багш эсвэл супер админтай холбогдоно уу."},{status:410});
}
