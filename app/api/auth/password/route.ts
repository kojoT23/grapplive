import { setPassword } from "@/lib/server/db";
import { hashPassword, passwordProblem } from "@/lib/server/password";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const problem = passwordProblem(body?.password);
  if (problem) return Response.json({ error: problem }, { status: 400 });
  if (!(await setPassword(request, hashPassword(body.password)))) return Response.json({ error: "Sign in with a code first" }, { status: 401 });
  return Response.json({ saved: true });
}
