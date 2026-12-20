import { db } from "@/db";
import { models, residents } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
async function init() {
  await db.execute(
    sql`create table if not exists models (key text primary key,version text unique not null,content text not null)`,
  );
}
export async function POST(req: Request) {
  const key = req.headers.get("x-player") || "";
  if (!key || Number(req.headers.get("content-length")) > 16000000)
    return new Response(null, { status: 400 });
  const [account] = await db
    .select({ key: residents.key })
    .from(residents)
    .where(eq(residents.key, key));
  if (!account) return new Response(null, { status: 403 });
  const data = Buffer.from(await req.arrayBuffer());
  if (
    data.length > 16000000 ||
    data.length < 20 ||
    data.toString("ascii", 0, 4) !== "glTF" ||
    data.readUInt32LE(4) !== 2 ||
    data.readUInt32LE(8) !== data.length
  )
    return new Response(null, { status: 400 });
  const version = crypto.randomUUID(),
    content = data.toString("base64");
  await init();
  await db
    .insert(models)
    .values({ key, version, content })
    .onConflictDoUpdate({ target: models.key, set: { version, content } });
  return Response.json({ version });
}
export async function GET(req: Request) {
  const version = new URL(req.url).searchParams.get("v") || "";
  await init();
  const [model] = await db
    .select()
    .from(models)
    .where(eq(models.version, version));
  if (!model) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(Buffer.from(model.content, "base64")), {
    headers: {
      "content-type": "model/gltf-binary",
      "cache-control": "private, max-age=86400",
      "x-content-type-options": "nosniff",
    },
  });
}
