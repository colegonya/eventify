import { secretsMatch } from "@/lib/auth";
import { getSemesters, getEvents, getCategories, getBrandingSettings } from "@/lib/data";
import { daysBetween, isRealIsoDate } from "@/lib/dates";
import { buildFeedEvents, parseFeedRange } from "@/lib/eventFeed";

// Confirmed events as JSON, for another app to read with a bearer token. Off
// unless EVENTIFY_FEED_TOKEN is set. The passcode proxy skips /api/feed, so
// this route does its own check.
export async function GET(request) {
  const token = process.env.EVENTIFY_FEED_TOKEN;
  if (!token) return new Response("Not found", { status: 404 });

  const given = (request.headers.get("authorization") ?? "").replace(/^Bearer /i, "");
  if (!secretsMatch(given, token)) return new Response("Unauthorized", { status: 401 });

  const range = parseFeedRange(new URL(request.url).searchParams, isRealIsoDate, daysBetween);
  if (range.error) return Response.json({ error: range.error }, { status: 400 });

  const [semesters, categories, { timeZone }] = await Promise.all([
    getSemesters(),
    getCategories(),
    getBrandingSettings(),
  ]);
  // Every semester, not only the ones in range: a retreat filed under fall can
  // run into January. buildFeedEvents keeps the events that are in range.
  const events = (await Promise.all(semesters.map((s) => getEvents(s.id)))).flat();
  const categoriesById = new Map(categories.map((c) => [c.id, c]));

  return Response.json(
    {
      timeZone,
      generatedAt: new Date().toISOString(),
      events: buildFeedEvents(events, categoriesById, range),
    },
    { headers: { "Cache-Control": "private, max-age=60" } },
  );
}
