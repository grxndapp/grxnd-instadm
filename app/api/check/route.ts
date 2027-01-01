import { NextResponse } from "next/server";
import { checkComments } from "@/lib/autoDm";
import { sameText } from "@/lib/secrets";
import { getSettings } from "@/lib/settings";

// Looks for comments that Instagram didn't tell us about. A timer opens this with the key from the dashboard.
// Vercel also opens it once a day without the key, so without one it only works when the last check was long ago.

export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function GET (request: Request) {
   const settings = await getSettings();
   const key = new URL(request.url).searchParams.get("key");
   const overdue = Date.now() - (settings.last_checked_at?.getTime() ?? 0) > 20 * 60 * 60 * 1000;
   if (key ? !sameText(key, settings.check_key) : !overdue) return NextResponse.json({ error: "Not now" }, { status: 401 });

   // Problems with Instagram show on the dashboard. An error here would make some timers switch themselves off.
   const { ok, sent, failed } = await checkComments();
   return NextResponse.json({ ok, sent, failed });
}
