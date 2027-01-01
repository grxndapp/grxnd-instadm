"use server"
import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { checkComments } from "@/lib/autoDm";
import { query } from "@/lib/db";
import { InstagramError, listMedia } from "@/lib/instagram";
import { type CampaignForm, campaignProblem, readKeywords } from "@/lib/rules";
import { signedIn, signIn, signOut } from "@/lib/session";
import { connectAccount, disconnectAccount, getSettings, readAccount, readEverythingAgain } from "@/lib/settings";

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

/** Every action goes through here, so none of them work without signing in. Instagram's own words are shown when it refuses, because they say what to fix. */
async function run<T> (action: () => Promise<T>): Promise<Result<T>> {
   if (!await signedIn()) return { ok: false, error: "Please sign in again" };
   try {
      const data = await action();
      revalidatePath("/");
      return { ok: true, data };
   } catch (err) {
      console.error("[action]", err instanceof Error ? err.message : err);
      return { ok: false, error: err instanceof InstagramError ? `Instagram said: ${err.message}` : "Something went wrong. Please try again." };
   }
}

export async function enter (_: string | null, form: FormData): Promise<string | null> {
   let problem: string | null;
   try {
      problem = await signIn(String(form.get("password") ?? ""));
   } catch (err) {
      console.error("[sign in]", err instanceof Error ? err.message : err);
      return "The database can't be reached. Check DATABASE_URL in Vercel";
   }
   if (problem) return problem;
   redirect("/");
}

export async function leave () {
   await signOut();
   redirect("/login");
}

export async function connectInstagram (appSecret: string, accessKey: string): Promise<Result<string>> {
   const secret = String(appSecret).trim(), key = String(accessKey).trim();
   if (!secret || !key) return { ok: false, error: "Paste both the app secret and the access token" };
   return run(() => connectAccount(secret, key));
}

export async function disconnectInstagram () {
   return run(async () => { await disconnectAccount(); });
}

/** The latest posts, to choose one from. */
export async function getPosts () {
   return run(async () => {
      const account = readAccount(await getSettings());
      if (!account) return [];
      const media = await listMedia(account.key, account.instagramId);
      return media.map(item => ({ id: item.id, label: (item.caption ?? "").replace(/\s+/g, " ").trim().slice(0, 70) || "No caption", date: item.timestamp }));
   });
}

export async function saveCampaign (form: CampaignForm, id?: string): Promise<Result<void>> {
   const problem = campaignProblem(form);
   if (problem) return { ok: false, error: problem };
   return run(async () => {
      const values = [readKeywords(form.keywords), form.mediaId || null, form.mediaId ? form.mediaLabel.slice(0, 100) : null, form.message.trim(), form.publicReply.trim()];
      if (id) await query("update campaigns set keywords = $1, media_id = $2, media_label = $3, message = $4, public_reply = $5 where id = $6", [...values, id]);
      else await query("insert into campaigns (keywords, media_id, media_label, message, public_reply, slug) values ($1, $2, $3, $4, $5, $6)", [...values, crypto.randomBytes(4).toString("hex")]);
      await readEverythingAgain();
   });
}

export async function setCampaignActive (id: string, active: boolean) {
   return run(async () => {
      await query("update campaigns set active = $2 where id = $1", [id, active]);
      await readEverythingAgain();
   });
}

/** Links already sent keep working. */
export async function deleteCampaign (id: string) {
   return run(async () => { await query("delete from campaigns where id = $1", [id]); });
}

/** The button reads every recent post again, even one whose number of comments hasn't changed. */
export async function checkNow () {
   return run(async () => {
      await readEverythingAgain();
      return checkComments();
   });
}
