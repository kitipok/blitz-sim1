import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const packages = {
  training: { name: "BlitzSim-training.html", type: "text/html; charset=utf-8" },
  full: { name: "BlitzSim-FULL-GAME.html", type: "text/html; charset=utf-8" },
  local: { name: "BlitzSim-local.zip", type: "application/zip" },
} as const;

export async function GET(request: Request, ctx: { params: Promise<{ edition: string }> }) {
  const {edition} = await ctx.params;
  if (edition !== "training" && edition !== "full" && edition !== "local") return NextResponse.json({error:"Пакет не найден"},{status:404});
  const info = packages[edition];
  try {
    const file = await readFile(path.join(process.cwd(),"public","downloads",info.name));
    const inline = new URL(request.url).searchParams.get("inline") === "1";
    return new Response(new Uint8Array(file),{headers:{"Content-Type":info.type,"Content-Disposition":`${inline ? "inline" : "attachment"}; filename="${info.name}"`,"Content-Length":String(file.length),"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
  } catch { return NextResponse.json({error:"Пакет ещё не собран"},{status:503}); }
}
