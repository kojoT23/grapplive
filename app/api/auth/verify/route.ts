import { startSession } from "@/lib/server/db";
import { normalisePhone, testCodeFor } from "@/lib/server/rules";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const phone = normalisePhone(body?.phone);
  const code = phone ? testCodeFor(phone, process.env) : null;
  if (!phone || !code || body?.code !== code) return Response.json({ error: "Wrong number or code" }, { status: 401 });
  return Response.json({ token: await startSession(phone) });
}
