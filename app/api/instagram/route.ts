import crypto from "crypto";
import { after, NextResponse } from "next/server";
import { answerWebhook } from "@/lib/autoDm";
import { sameText, unlock } from "@/lib/secrets";
import { getSettings } from "@/lib/settings";

// Instagram tells this address about every new comment.

export const maxDuration = 60;

/** Meta opens this once, to check the address is ours. */
export async function GET (request: Request) {
   const params = new URL(request.url).searchParams;
   const { verify_token } = await getSettings();
   if (params.get("hub.mode") !== "subscribe" || !sameText(params.get("hub.verify_token") ?? "", verify_token)) {
      return new NextResponse("Forbidden", { status: 403 });
   }
   return new NextResponse(params.get("hub.challenge") ?? "", { headers: { "Content-Type": "text/plain" } });
}

export async function POST (request: Request) {
   const secret = unlock((await getSettings()).app_secret);
   if (!secret) return NextResponse.json({ error: "Instagram isn't connected" }, { status: 503 });

   const rawBody = await request.text();
   const expected = `sha256=${crypto.createHmac("sha256", secret).update(rawBody).digest("hex")}`;
   if (!sameText(request.headers.get("x-hub-signature-256") ?? "", expected)) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
   }

   let body;
   try {
      body = JSON.parse(rawBody);
   } catch {
      return NextResponse.json({ error: "Invalid body" }, { status: 400 });
   }

   // Meta wants a quick answer, so the DMs go out after it.
   if (body?.object === "instagram") {
      after(() => answerWebhook(body).catch(err => console.error("[instagram] alert failed", err instanceof Error ? err.message : err)));
   }
   return NextResponse.json({ received: true });
}
