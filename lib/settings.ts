import "server-only";
import { query } from "./db";
import { followComments, getProfile, InstagramError } from "./instagram";
import { lock, randomKey, unlock } from "./secrets";

const DAY = 24 * 60 * 60 * 1000;

type Row = {
   verify_token: string; check_key: string; app_secret: string | null; instagram_id: string | null; username: string | null;
   access_key: string | null; following_at: Date | null; comment_counts: Record<string, number>; last_checked_at: Date | null;
   last_alert_at: Date | null; problem: string | null;
};
export type Account = { instagramId: string; username: string; key: string; followingAt: Date | null; commentCounts: Record<string, number> };

/** The one row of settings. Made on first use, with new random keys. */
export async function getSettings (): Promise<Row> {
   const [row] = await query<Row>("select * from settings");
   if (row) return row;
   await query("insert into settings (verify_token, check_key) values ($1, $2) on conflict do nothing", [randomKey(), randomKey()]);
   return (await query<Row>("select * from settings"))[0];
}

/** The connected account with its key unlocked, or null. */
export function readAccount (row: Row): Account | null {
   const key = unlock(row.access_key);
   if (!key || !row.instagram_id) return null;
   return { instagramId: row.instagram_id, username: row.username ?? "", key, followingAt: row.following_at, commentCounts: row.comment_counts };
}

/** Checks the key with Instagram, saves both keys locked, then asks for comment alerts. */
export async function connectAccount (appSecret: string, accessKey: string) {
   await getSettings();
   const profile = await getProfile(accessKey);
   await query(`update settings set app_secret = $1, access_key = $2, instagram_id = $3, username = $4,
      following_at = null, comment_counts = '{}', last_alert_at = null, problem = null`,
      [lock(appSecret), lock(accessKey), String(profile.id), profile.username]);
   const account = readAccount(await getSettings());
   if (account) await keepFollowing(account);
   return profile.username;
}

export const disconnectAccount = () => query(`update settings set app_secret = null, access_key = null, instagram_id = null, username = null,
   following_at = null, comment_counts = '{}', last_checked_at = null, last_alert_at = null, problem = null`);

/** Asks for comment alerts until Instagram says yes, then again once a week. Checking comments works without them. */
export async function keepFollowing (account: Account) {
   if (account.followingAt && Date.now() - account.followingAt.getTime() < 7 * DAY) return;
   try {
      await followComments(account.key, account.instagramId);
      await query("update settings set following_at = now()");
   } catch (err) {
      if (err instanceof InstagramError && err.keyIsDead) await noteDeadKey();
      else console.warn("[instagram] no comment alerts yet", err instanceof Error ? err.message : err);
   }
}

export const noteDeadKey = () => query("update settings set problem = $1", ["Instagram's access token has stopped working. Make a new one in your Meta app and connect again."]);

/** A comment that didn't match before might match now. */
export const readEverythingAgain = () => query("update settings set comment_counts = '{}'");
