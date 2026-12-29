import { normalisePhone, testCodeFor } from "@/lib/server/rules";

// No SMS yet: only the test numbers can sign in.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const phone = normalisePhone(body?.phone);
  if (!phone || !testCodeFor(phone, process.env)) return Response.json({ error: "Cannot sign in with this number yet" }, { status: 400 });
  return Response.json({ sent: true });
}
