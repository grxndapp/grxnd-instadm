import "server-only";
import { query } from "./db";

export type Campaign = {
   id: string; slug: string; keywords: string[]; mediaId: string | null; mediaLabel: string | null;
   message: string; publicReply: string; active: boolean; sent: number; clicks: number; createdAt: Date;
};

export const listCampaigns = () => query<Campaign>(`
   select id, slug, keywords, media_id as "mediaId", media_label as "mediaLabel", message, public_reply as "publicReply",
      active, sent, clicks, created_at as "createdAt"
   from campaigns order by created_at desc`);
