import { FROZEN, leavingOn, rightTry, signInState, startSession, wrongTry } from "@/lib/server/db";
import { normalisePhone, testCodeFor } from "@/lib/server/rules";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const phone = normalisePhone(body?.phone);
  const code = phone ? testCodeFor(phone, process.env) : null;
  if (!phone || !code) return Response.json({ error: "Cannot sign in with this number yet" }, { status: 401 });
  const state = await signInState(phone);
  if (state.frozen) return Response.json({ error: FROZEN }, { status: 423 });
  if (state.locked) return Response.json({ error: "Too many wrong tries. Wait 15 minutes." }, { status: 429 });
  if (body?.code !== code) {
    await wrongTry(phone);
    return Response.json({ error: "Wrong code" }, { status: 401 });
  }
  await rightTry(phone);
  return Response.json({ token: await startSession(phone), hasPassword: !!state.hash, deletingOn: await leavingOn(phone) });
}
