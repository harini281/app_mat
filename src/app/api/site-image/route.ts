import { content } from "@/lib/content";
import { get } from "@/lib/storage";
export async function GET() {
  const { hero_image } = await content(), body = hero_image ? await get(hero_image) : null;
  return body ? new Response(new Uint8Array(body), { headers: { "content-type": "image/webp", "cache-control": "public, max-age=86400" } }) : new Response("Not found", { status: 404 });
}
