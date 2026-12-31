import { FROZEN, leavingOn, rightTry, signInState, startSession, wrongTry } from "@/lib/server/db";
import { passwordMatches } from "@/lib/server/password";
import { normalisePhone } from "@/lib/server/rules";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const phone = normalisePhone(body?.phone);
  if (!phone || typeof body?.password !== "string" || body.password.length > 100) {
    return Response.json({ error: "Wrong number or password" }, { status: 401 });
  }
  const state = await signInState(phone);
  if (state.frozen) return Response.json({ error: FROZEN }, { status: 423 });
  if (state.locked) return Response.json({ error: "Too many wrong tries. Wait 15 minutes." }, { status: 429 });
  if (!state.hash || !passwordMatches(body.password, state.hash)) {
    await wrongTry(phone);
    return Response.json({ error: "Wrong number or password" }, { status: 401 });
  }
  await rightTry(phone);
  return Response.json({ token: await startSession(phone, false), deletingOn: await leavingOn(phone) });
}
