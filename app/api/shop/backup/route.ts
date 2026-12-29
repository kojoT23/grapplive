import { accountFor, db } from "@/lib/server/db";
import { parseBackup } from "@/lib/sales/backup";

const MAX = 3_000_000;

export async function POST(request: Request) {
  const account = await accountFor(request);
  if (!account) return Response.json({ error: "Sign in" }, { status: 401 });
  const text = await request.text();
  if (text.length > MAX) return Response.json({ error: "Too large" }, { status: 413 });
  if (!parseBackup(text)) return Response.json({ error: "Bad file" }, { status: 400 });
  await db().query(
    `insert into shop_backups (account_id, body) values ($1, $2)
     on conflict (account_id, day) do update set body = excluded.body, saved_at = now()`,
    [account, text],
  );
  await db().query(
    "delete from shop_backups where account_id = $1 and day not in (select day from shop_backups where account_id = $1 order by day desc limit 7)",
    [account],
  );
  return Response.json({ saved: true });
}

export async function GET(request: Request) {
  const account = await accountFor(request);
  if (!account) return Response.json({ error: "Sign in" }, { status: 401 });
  const r = await db().query("select body from shop_backups where account_id = $1 order by day desc limit 1", [account]);
  if (!r.rowCount) return new Response(null, { status: 204 });
  return new Response(r.rows[0].body, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
}
