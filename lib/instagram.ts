import "server-only";

const HOST = process.env.INSTAGRAM_HOST ?? "https://graph.facebook.com";
const VERSION = "v26.0";

export type InstagramMedia = { id: string; caption?: string; permalink?: string; comments_count?: number; timestamp: string; media_product_type?: string };
export type InstagramComment = { id: string; text?: string; timestamp?: string; username?: string; from?: { id: string; username?: string } };

export class InstagramError extends Error {
   constructor (message: string, readonly code?: number, readonly status?: number) { super(message); }
   /** The key has expired or been taken away. Nothing works until a new one is added. */
   get keyIsDead () { return this.code === 190; }
   /** Instagram wants us to slow down. */
   get tooFast () { return this.status === 429 || [4, 17, 32, 613].includes(this.code ?? 0); }
}

async function call<T> (path: string, token: string, { params, body }: { params?: Record<string, string>; body?: unknown } = {}): Promise<T> {
   const url = new URL(path, HOST);
   for (const [name, value] of Object.entries(params ?? {})) url.searchParams.set(name, value);

   const res = await fetch(url, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
   });
   const data = await res.json().catch(() => null);
   if (!res.ok || !data || data.error) {
      throw new InstagramError(data?.error?.message ?? `Instagram answered with ${res.status}`, data?.error?.code, res.status);
   }
   return data as T;
}

/** The Instagram account this token was made for. Meta calls this kind of app "Unified login". */
export async function getProfile (token: string) {
   const { data } = await call<{ data: { id: string; username: string }[] }>(`/${VERSION}/me/assigned_instagram_accounts`, token, { params: { fields: "id,username" } });
   if (!data[0]) throw new InstagramError("This token isn't linked to an Instagram account. Generate it next to your account's name in Meta");
   return data[0];
}

/** Asks Instagram to tell us about new comments on this account. */
export const followComments = (token: string, instagramId: string) =>
   call(`/${VERSION}/${instagramId}/subscribed_apps`, token, { params: { subscribed_fields: "comments" }, body: {} });

export async function listMedia (token: string, instagramId: string) {
   const { data } = await call<{ data: InstagramMedia[] }>(`/${VERSION}/${instagramId}/media`, token, {
      params: { fields: "id,caption,permalink,comments_count,timestamp,media_product_type", limit: "25" },
   });
   return data;
}

/** One page of comments. `after` is the place to carry on from, if there are more. */
export async function listComments (token: string, mediaId: string, after?: string) {
   const page = await call<{ data: InstagramComment[]; paging?: { next?: string; cursors?: { after?: string } } }>(`/${VERSION}/${mediaId}/comments`, token, {
      params: { fields: "id,text,timestamp,username,from", limit: "50", ...(after ? { after } : {}) },
   });
   return { comments: page.data, after: page.paging?.next ? page.paging.cursors?.after : undefined };
}

/** Instagram allows one of these per comment, within 7 days of it. */
export const sendPrivateReply = (token: string, instagramId: string, commentId: string, text: string) =>
   call(`/${VERSION}/${instagramId}/messages`, token, { body: { recipient: { comment_id: commentId }, message: { text } } });

export const replyInPublic = (token: string, commentId: string, message: string) =>
   call(`/${VERSION}/${commentId}/replies`, token, { body: { message } });
