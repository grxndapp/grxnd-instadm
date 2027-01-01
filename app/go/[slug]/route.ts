import { after, NextResponse } from "next/server";
import { IPHONE_LINK, OTHER_LINK } from "@/lib/config";
import { query } from "@/lib/db";

/** The link in a DM. iPhones go to the App Store, everything else to the website. It works even if the database is down. */
export async function GET (request: Request, { params }: { params: Promise<{ slug: string }> }) {
   const { slug } = await params;
   const device = request.headers.get("user-agent") ?? "";

   // Instagram opens links itself to make the preview. Those aren't people.
   if (!/bot|crawler|spider|facebookexternalhit|meta-external/i.test(device)) {
      after(() => query("update campaigns set clicks = clicks + 1 where slug = $1", [slug])
         .catch(err => console.error("[go]", err instanceof Error ? err.message : err)));
   }

   const response = NextResponse.redirect(/iPhone|iPod/.test(device) ? IPHONE_LINK : OTHER_LINK, 307);
   response.headers.set("Cache-Control", "no-store");
   return response;
}
