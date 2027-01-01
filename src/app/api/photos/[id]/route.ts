import type { NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { canSeePhotos } from "@/lib/members";
import { can } from "@/lib/permissions";
import { getAdmin, getUser } from "@/lib/session";
import { get } from "@/lib/storage";

/** The only way to read a photo. The answer is the same 404 whether it is private or does not exist. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, no = new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
  if (!/^[0-9a-f-]{36}$/.test(id)) return no;
  const [p] = await sql`select profile_id, storage_key, thumb_key, status from profile_photos where id = ${id}`;
  if (!p) return no;
  const [admin, user] = await Promise.all([getAdmin(), getUser()]);
  const staff = admin && can(admin.role, "users.view"), own = user?.profile_id === p.profile_id;
  if (!staff && !own && !(user && p.status === "approved" && (await canSeePhotos(user, p.profile_id)))) return no;
  const body = await get(req.nextUrl.searchParams.get("size") === "thumb" ? p.thumb_key : p.storage_key);
  if (!body) return no;
  return new Response(new Uint8Array(body), { headers: { "content-type": "image/webp", "cache-control": "private, max-age=300", "content-disposition": "inline", "x-content-type-options": "nosniff" } });
}
