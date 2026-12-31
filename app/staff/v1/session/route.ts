import { COOKIE, SESSION_SECONDS, staffFrom, staffOn, staffSignIn, staffSignOut } from "@/lib/server/staff";

export const dynamic = "force-dynamic";

const cookie = (request: Request, value: string, age: number) =>
  `${COOKIE}=${value}; Path=/staff; HttpOnly; SameSite=Strict; Max-Age=${age}${request.url.startsWith("https:") ? "; Secure" : ""}`;

async function answer(run: () => Promise<Response>) {
  if (!staffOn()) return Response.json({ error: "off" }, { status: 404 });
  try {
    return await run();
  } catch (error) {
    console.error(error);
    return Response.json({ error: "database" }, { status: 500 });
  }
}

export const GET = (request: Request) => answer(async () => Response.json({ staff: await staffFrom(request) }));

export const POST = (request: Request) =>
  answer(async () => {
    const body = await request.json().catch(() => ({}));
    const done = await staffSignIn(String(body.email ?? ""), String(body.password ?? "").slice(0, 100), String(body.code ?? "").trim());
    if (!done) return Response.json({ error: "denied" }, { status: 401 });
    return Response.json({ staff: done.staff }, { headers: { "set-cookie": cookie(request, done.token, SESSION_SECONDS) } });
  });

export const DELETE = (request: Request) =>
  answer(async () => {
    await staffSignOut(request);
    return Response.json({}, { headers: { "set-cookie": cookie(request, "", 0) } });
  });
