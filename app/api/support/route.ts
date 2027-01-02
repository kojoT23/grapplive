import { accountFor, db } from "@/lib/server/db";

const fail = (error: string, status: number) => Response.json({ error }, { status });

// My conversations only. Staff appear as "support", never by name or id.
export async function GET(request: Request) {
  const account = await accountFor(request);
  if (!account) return fail("Log in", 401);
  const r = await db().query(
    `select t.id, t.subject, t.status,
       (select json_agg(json_build_object('id', m.id, 'staff', m.from_staff is not null, 'body', m.body, 'at', m.at) order by m.id)
        from support_messages m where m.ticket_id = t.id) as messages
     from support_tickets t where t.account_id = $1 order by t.created_at desc limit 20`,
    [account],
  );
  return Response.json({ tickets: r.rows });
}

// { subject, body } opens a conversation; { ticketId, body } adds to one.
export async function POST(request: Request) {
  const account = await accountFor(request);
  if (!account) return fail("Log in", 401);
  const b = await request.json().catch(() => null);
  const body = typeof b?.body === "string" ? b.body.trim() : "";
  if (!body || body.length > 1000) return fail("Write a message of up to 1000 characters", 400);

  if (typeof b.ticketId === "string" && /^[0-9a-f-]{36}$/.test(b.ticketId)) {
    const r = await db().query(
      "insert into support_messages (ticket_id, body) select id, $3 from support_tickets where id = $1 and account_id = $2 and status <> 'closed' returning id",
      [b.ticketId, account, body],
    );
    return r.rowCount ? Response.json({ ok: true }) : fail("This conversation is closed", 409);
  }

  const subject = typeof b.subject === "string" ? b.subject.trim() : "";
  if (subject.length < 3 || subject.length > 100) return fail("Add a short subject", 400);
  const client = await db().connect();
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(hashtext($1))", [account]);
    const open = await client.query("select count(*)::int as n from support_tickets where account_id = $1 and status <> 'closed'", [account]);
    if (open.rows[0].n >= 5) {
      await client.query("rollback");
      return fail("You have 5 open conversations. Reply in one of them.", 429);
    }
    const t = await client.query("insert into support_tickets (account_id, subject) values ($1, $2) returning id", [account, subject]);
    await client.query("insert into support_messages (ticket_id, body) values ($1, $2)", [t.rows[0].id, body]);
    await client.query("commit");
    return Response.json({ ok: true }, { status: 201 });
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}
