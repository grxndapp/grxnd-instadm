/** Instagram's limit for one message, in bytes. */
const MAX_MESSAGE_BYTES = 1000;
export const LINK = "{link}";
export const DEFAULT_MESSAGE = `Hey! Here's Grxnd, the study app from the video: ${LINK}\n\nIt turns your subjects into a daily study plan, with notes and quizzes. Good luck with your exams!`;
export const DEFAULT_PUBLIC_REPLY = "Just sent it to you! If you can't see it, check your message requests.";

/** The message as it's sent. The link goes at the end, unless the message says where to put it or already has one of its own. */
export function buildMessage (message: string, link: string) {
   const withPlace = message.includes(LINK) || /https?:\/\/|\bwww\.|\bgrxnd\.app\b/i.test(message) ? message : `${message.trim()}\n${LINK}`;
   return withPlace.replaceAll(LINK, () => link);
}

/** Small letters and single spaces, without punctuation, emoji or accents, so "GRXND!! 🔥" is the same as "grxnd". */
function plain (text: string) {
   return text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/** "GRXND, study app" → ["grxnd", "study app"] */
export const readKeywords = (typed: string) => [...new Set(typed.split(",").map(plain).filter(Boolean))];

/** Whole words only: "app" doesn't match "happy". */
export function hasKeyword (comment: string, keywords: string[]) {
   const words = ` ${plain(comment)} `;
   return keywords.some(keyword => words.includes(` ${keyword} `));
}

/** One for that exact video wins over one for all videos. */
export function pickCampaign<T extends { mediaId: string | null; keywords: string[]; }> (campaigns: T[], mediaId: string, comment: string): T | undefined {
   const matches = campaigns.filter(campaign => (!campaign.mediaId || campaign.mediaId === mediaId) && hasKeyword(comment, campaign.keywords));
   return matches.find(campaign => campaign.mediaId) ?? matches[0];
}

export type CampaignForm = { keywords: string; mediaId: string; mediaLabel: string; message: string; publicReply: string };

/** What's wrong with the form, in words for the page, or null. */
export function campaignProblem (form: CampaignForm) {
   const keywords = readKeywords(form.keywords);
   if (keywords.length === 0) return "Add the word people should comment";
   if (keywords.length > 10) return "Use up to 10 words";
   if (!form.message.trim()) return "Write the message to send";
   if (new TextEncoder().encode(buildMessage(form.message, "x".repeat(80))).length > MAX_MESSAGE_BYTES) return "The message is too long for Instagram. Keep it under about 900 characters";
   if (form.publicReply.length > 300) return "Keep the public reply under 300 characters";
   return null;
}
