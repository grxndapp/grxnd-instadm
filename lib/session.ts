import "server-only";
import { cookies, headers } from "next/headers";
import { query } from "./db";
import { appPassword, sameText, sign } from "./secrets";

const COOKIE = "instadm";
const DAYS = 30;
const MAX_TRIES = 8;

export async function signedIn () {
   if (!appPassword()) return false;
   const [expires, signature] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
   return !!signature && sameText(signature, sign(expires)) && Number(expires) > Date.now();
}

/** What went wrong, or null if they're in. */
export async function signIn (typed: string) {
   const password = appPassword();
   if (!password) return "Set APP_PASSWORD in Vercel first";

   // Vercel writes this header itself, so it can't be made up to get more tries.
   const who = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
   const [{ tries }] = await query<{ tries: number }>(`
      insert into sign_in_tries (who, tries, expires_at) values ($1, 1, now() + interval '15 minutes')
      on conflict (who) do update set
         tries = case when sign_in_tries.expires_at < now() then 1 else sign_in_tries.tries + 1 end,
         expires_at = case when sign_in_tries.expires_at < now() then now() + interval '15 minutes' else sign_in_tries.expires_at end
      returning tries`, [who]);
   if (tries > MAX_TRIES) return "Too many tries. Wait 15 minutes and try again";
   if (!sameText(typed, password)) return "That's not the right password";

   await query("delete from sign_in_tries where who = $1 or expires_at < now()", [who]);
   const expires = String(Date.now() + DAYS * 24 * 60 * 60 * 1000);
   (await cookies()).set(COOKIE, `${expires}.${sign(expires)}`, {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: DAYS * 24 * 60 * 60,
   });
   return null;
}

export async function signOut () {
   (await cookies()).delete(COOKIE);
}
