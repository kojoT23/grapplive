import { accountFor, db } from "@/lib/server/db";

export async function POST(request: Request) {
  const account = await accountFor(request, true);
  if (!account) return Response.json({ error: "Log in again" }, { status: 401 });
  const r = await db().query("select keep_account($1, 'buyer', $2, 'owner kept the account') as kept", [account, account]);
  return Response.json({ kept: r.rows[0].kept });
}
