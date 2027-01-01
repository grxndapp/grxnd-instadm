import { after, NextResponse } from "next/server";
import { DOWNLOAD_PAGE } from "@/lib/config";
import { query } from "@/lib/db";

/** The link in a DM. It counts the tap, then opens the download page. It works even if the database is down. */
export async function GET (request: Request, { params }: { params: Promise<{ slug: string }> }) {
   const { slug } = await params;
   const device = request.headers.get("user-agent") ?? "";

   // Instagram opens links itself to make the preview. Those aren't people.
   if (!/bot|crawler|spider|facebookexternalhit|meta-external/i.test(device)) {
      after(() => query("update campaigns set clicks = clicks + 1 where slug = $1", [slug])
         .catch(err => console.error("[go]", err instanceof Error ? err.message : err)));
   }

   const response = NextResponse.redirect(DOWNLOAD_PAGE, 307);
   response.headers.set("Cache-Control", "no-store");
   return response;
}
