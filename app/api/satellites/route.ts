import { NextResponse, type NextRequest } from "next/server";
import { ALLOWED_GROUPS, getGroup } from "@/lib/server/celestrak";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const group = req.nextUrl.searchParams.get("group") ?? "";
  if (!ALLOWED_GROUPS.has(group)) {
    return NextResponse.json({ group, error: "Unknown group", retryAfterSeconds: 0 }, { status: 400 });
  }
  const result = await getGroup(group);
  return NextResponse.json(result, {
    status: "error" in result ? 503 : 200,
    headers: { "Cache-Control": "no-store" },
  });
}
