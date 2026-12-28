import { loadEditorData } from "@/lib/editorData";
import { hasValidSession } from "@/lib/session";

// The event editor's supporting data. A GET rather than a server action:
// Next.js runs actions one at a time, so loading this ahead of time as an
// action would make an officer's save wait behind it.
export async function GET(request) {
  if (!(await hasValidSession())) return new Response("Unauthorized", { status: 401 });
  const semesterId = new URL(request.url).searchParams.get("semester") ?? "";
  return Response.json(await loadEditorData(semesterId), { headers: { "Cache-Control": "no-store" } });
}
