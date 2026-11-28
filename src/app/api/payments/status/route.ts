import { NextResponse } from "next/server";
import { isYooKassaConfigured } from "@/lib/yookassa";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ configured: await isYooKassaConfigured() });
  } catch {
    return NextResponse.json({ configured: false });
  }
}
