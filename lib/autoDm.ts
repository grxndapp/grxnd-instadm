import "server-only";
import { type Campaign, listCampaigns } from "./campaigns";
import { dmLink } from "./config";
import { query } from "./db";
import { InstagramError, listComments, listMedia, replyInPublic, sendPrivateReply } from "./instagram";
import { buildMessage, pickCampaign } from "./rules";
import { type Account, getSettings, keepFollowing, noteDeadKey, readAccount } from "./settings";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const MAX_ATTEMPTS = 3;
/** Instagram allows 750 an hour. A check every 15 minutes stays under it, and lets a free Neon database sleep in between. */
const MAX_SENDS_PER_CHECK = 50;
const MAX_COMMENT_PAGES = 10;
/** Free timers give up waiting after 30 seconds. Whatever is left is done by the next check. */
const CHECK_TIME_LIMIT = 20_000;

type Comment = { id: string; text: string; mediaId: string; commenterId: string; username: string };
type Outcome = "sent" | "skipped" | "failed";

const activeCampaigns = async () => (await listCampaigns()).filter(campaign => campaign.active);
const wordsOf = (err: unknown) => err instanceof Error ? err.message : "Something went wrong";

/** Takes the comment so that only one request answers it. False if it, or this person, was already answered. */
async function claim (comment: Comment, campaignId: string) {
   const added = await query(`insert into replies (comment_id, campaign_id, commenter_id, username) values ($1, $2, $3, $4)
      on conflict do nothing returning comment_id`, [comment.id, campaignId, comment.commenterId, comment.username]);
   if (added.length) return true;

   // Try again after a failure, or after a request that stopped halfway. Instagram refuses a second message for one comment, so this can't send two.
   const retried = await query(`update replies set status = 'sending', attempts = attempts + 1, updated_at = now()
      where comment_id = $1 and attempts < $2 and (status = 'failed' or (status = 'sending' and updated_at < now() - interval '10 minutes'))
      returning comment_id`, [comment.id, MAX_ATTEMPTS]);
   return retried.length > 0;
}

/** Sends the DM for one comment, if it has the word. Throws only when Instagram wants everything to stop. */
async function answer (account: Account, campaigns: Campaign[], comment: Comment): Promise<Outcome> {
   // Our own replies arrive as comments too.
   if (comment.commenterId === account.instagramId || comment.username === account.username) return "skipped";
   const campaign = pickCampaign(campaigns, comment.mediaId, comment.text);
   if (!campaign || !await claim(comment, campaign.id)) return "skipped";

   try {
      await sendPrivateReply(account.key, account.instagramId, comment.id, buildMessage(campaign.message, dmLink(campaign.slug)));
   } catch (err) {
      const stop = err instanceof InstagramError && (err.keyIsDead || err.tooFast);
      // A problem with the whole account doesn't use up this comment's tries.
      await query(`update replies set status = 'failed', error = $2, attempts = case when $3 then 0 else attempts end, updated_at = now() where comment_id = $1`,
         [comment.id, wordsOf(err).slice(0, 300), stop]);
      if (stop) throw err;
      return "failed";
   }
   await query("update replies set status = 'sent', error = null, updated_at = now() where comment_id = $1", [comment.id]);
   await query("update campaigns set sent = sent + 1 where id = $1", [campaign.id]);

   if (campaign.publicReply) {
      await replyInPublic(account.key, comment.id, campaign.publicReply)
         .catch(err => console.warn("[instagram] sent the DM but not the public reply", wordsOf(err)));
   }
   return "sent";
}

async function noteProblem (err: unknown) {
   if (err instanceof InstagramError && err.keyIsDead) await noteDeadKey();
   else console.error("[instagram]", wordsOf(err));
}

type WebhookBody = { entry?: { id?: string; changes?: { field?: string; value?: {
   id?: string; text?: string; from?: { id?: string; username?: string; self_ig_scoped_id?: string }; media?: { id?: string };
} }[] }[] };

/** New comments, straight from Instagram. */
export async function answerWebhook (body: WebhookBody) {
   const account = readAccount(await getSettings());
   if (!account) return;
   const comments: Comment[] = (body.entry ?? []).filter(entry => entry.id === account.instagramId)
      .flatMap(entry => entry.changes ?? [])
      .flatMap(({ field, value }) => field === "comments" && value?.id && value.text && value.from?.id && value.media?.id && !value.from.self_ig_scoped_id
         ? [{ id: value.id, text: value.text, mediaId: value.media.id, commenterId: value.from.id, username: value.from.username ?? "" }] : []);
   if (comments.length === 0) return;

   await query("update settings set last_alert_at = now()");
   const campaigns = await activeCampaigns();
   try {
      for (const comment of comments) await answer(account, campaigns, comment);
   } catch (err) {
      await noteProblem(err);
   }
}

export type CheckResult = { ok: boolean; sent: number; failed: number; problem?: string };

/**
 * Reads recent comments itself and answers any that were missed. Instagram doesn't promise to send every comment,
 * and may not send any until Meta has approved the app.
 */
export async function checkComments (): Promise<CheckResult> {
   const result: CheckResult = { ok: true, sent: 0, failed: 0 };
   await query("delete from replies where created_at < now() - interval '90 days'");

   const account = readAccount(await getSettings());
   if (!account) return { ...result, ok: false, problem: "Instagram isn't connected" };
   await query("update settings set last_checked_at = now()");
   await keepFollowing(account);
   const campaigns = await activeCampaigns();
   if (campaigns.length === 0) return result;

   const startedAt = Date.now();
   const counts = { ...account.commentCounts };
   const enough = () => result.sent + result.failed >= MAX_SENDS_PER_CHECK || Date.now() - startedAt > CHECK_TIME_LIMIT;

   try {
      const media = await listMedia(account.key, account.instagramId);
      for (const id of Object.keys(counts)) if (!media.some(item => item.id === id)) delete counts[id];

      for (const item of media) {
         if (enough()) break;
         const relevant = campaigns.filter(campaign => !campaign.mediaId || campaign.mediaId === item.id);
         if (relevant.length === 0) continue;
         if (item.comments_count !== undefined && counts[item.id] === item.comments_count) continue;

         const failedBefore = result.failed;
         let after: string | undefined, finished = false;
         for (let page = 0; page < MAX_COMMENT_PAGES && !enough(); page++) {
            const found = await listComments(account.key, item.id, after);
            for (const comment of found.comments) {
               if (enough()) break;
               const commenterId = comment.from?.id ?? comment.username;
               if (!comment.text || !commenterId) continue;
               // Instagram takes DMs for 7 days. A new campaign also reaches back one day, for a video posted just before it was set up.
               const writtenAt = new Date(comment.timestamp ?? Date.now()).getTime();
               const open = relevant.filter(campaign => writtenAt > Math.max(Date.now() - 7 * DAY + HOUR, campaign.createdAt.getTime() - DAY));
               const outcome = await answer(account, open, {
                  id: comment.id, text: comment.text, mediaId: item.id, commenterId, username: comment.from?.username ?? comment.username ?? "",
               });
               if (outcome !== "skipped") result[outcome]++;
            }
            after = found.after;
            if (!after) { finished = true; break; }
         }
         // Look again next time if something failed or there wasn't time to read them all.
         if (finished && !enough() && result.failed === failedBefore && item.comments_count !== undefined) counts[item.id] = item.comments_count;
      }
      await query("update settings set comment_counts = $1, problem = null", [counts]);
   } catch (err) {
      await query("update settings set comment_counts = $1", [counts]);
      await noteProblem(err);
      return { ...result, ok: false, problem: wordsOf(err) };
   }
   return result;
}
