'use client'
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { LogOut, Pause, Pencil, Play, Plus, RefreshCw, Trash2, Unplug } from "lucide-react";
import { checkNow, connectInstagram, deleteCampaign, disconnectInstagram, leave, type Result, setCampaignActive } from "@/app/actions";
import type { Reply } from "@/app/page";
import type { Campaign } from "@/lib/campaigns";
import Brand from "./Brand";
import Button from "./Button";
import CampaignEditor from "./CampaignEditor";
import Copy from "./Copy";
import Setup from "./Setup";

type Props = {
   account: { username: string; lastCheckedAt: Date | null; lastAlertAt: Date | null; problem: string | null } | null;
   campaigns: Campaign[]; replies: Reply[]; url: string; verifyToken: string; checkKey: string;
};

const plural = (count: number, word: string) => `${word}${count === 1 ? "" : "s"}`;

function ago (date: Date) {
   const minutes = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 60_000));
   if (minutes < 1) return "just now";
   if (minutes < 60) return `${minutes} ${plural(minutes, "min")} ago`;
   const hours = Math.floor(minutes / 60);
   if (hours < 24) return `${hours} ${plural(hours, "hour")} ago`;
   const days = Math.floor(hours / 24);
   return `${days} ${plural(days, "day")} ago`;
}

export default function Dashboard ({ account, campaigns, replies, url, verifyToken, checkKey }: Props) {
   const router = useRouter();
   /** The one being edited, "new", or nothing. */
   const [editing, setEditing] = useState<string | null>(null);

   async function run<T> (action: () => Promise<Result<T>>, done: (data: T) => string) {
      const result = await action().catch(() => ({ ok: false as const, error: "Something went wrong. Please try again." }));
      if (result.ok) toast.success(done(result.data));
      else toast.error(result.error);
      router.refresh();
   }

   async function check () {
      const result = await checkNow().catch(() => null);
      router.refresh();
      if (!result?.ok) return toast.error(result?.error ?? "Something went wrong. Please try again.");
      const { ok, problem, sent, failed } = result.data;
      if (!ok) return toast.error(problem);
      if (!sent && !failed) return toast("Nobody new to message. Each person gets each auto DM once.");
      toast.success(`Sent ${sent} ${plural(sent, "DM")}${failed ? `. ${failed} didn't send` : ""}`);
   }

   const ask = (question: string, action: () => Promise<unknown>) => async () => { if (window.confirm(question)) await action(); };
   const closeEditor = () => { setEditing(null); router.refresh(); };

   return <>
      <div className="row apart">
         <Brand />
         <button type="button" className="plain" onClick={() => leave()}><LogOut size={17} /> Sign Out</button>
      </div>
      <h1>Auto DMs</h1>
      <p>Someone comments your word on Instagram, and they get a DM with your link.</p>

      {account && (
         <section className="card">
            <h2>@{account.username}</h2>
            {account.problem ? <p className="problem small">{account.problem}</p> : (
               <p className="grey small" suppressHydrationWarning>
                  {account.lastAlertAt ? `Last comment alert from Instagram ${ago(account.lastAlertAt)}.` : "No comment alerts from Instagram yet."}
                  {account.lastCheckedAt && ` Last checked for missed comments ${ago(account.lastCheckedAt)}.`}
               </p>
            )}
            <div className="row">
               {!account.problem && <Button onClick={check}><RefreshCw size={17} /> Check Comments Now</Button>}
               <Button className="plain" onClick={ask("Disconnect Instagram? No more DMs will be sent until you connect again. Your auto DMs are kept.", () => run(disconnectInstagram, () => "Disconnected"))}><Unplug size={17} /> Disconnect</Button>
            </div>
            <details className="small">
               <summary>Send DMs the moment someone comments</summary>
               {url.startsWith("http://localhost") ? <p>Do this once the app is on Vercel. Instagram can&apos;t reach your computer, so click Check Comments Now while you test.</p> : <>
                  <p>In your Meta app, open <b>Configure webhooks</b>. Paste this callback URL and verify token, then subscribe to <b>comments</b>.</p>
                  <Copy text={`${url}/api/instagram`} /><Copy text={verifyToken} />
                  <p>In <b>App settings</b>, use this for both the privacy policy and data deletion addresses. Then publish the app.</p>
                  <Copy text={`${url}/privacy`} />
               </>}
            </details>
            <details className="small">
               <summary>DMs not sending by themselves?</summary>
               <p>Instagram may not send alerts until Meta has reviewed your app. You don&apos;t have to wait for that. Make a free timer at <a href="https://cron-job.org" target="_blank" rel="noreferrer">cron-job.org</a> that opens this address every 15 minutes. Keep the address private.</p>
               <Copy text={`${url}/api/check?key=${checkKey}`} />
            </details>
         </section>
      )}

      {(!account || account.problem) && <Setup onConnect={(secret, key) => run(() => connectInstagram(secret, key), username => `Connected to @${username}`)} />}

      {editing === "new" ? <CampaignEditor url={url} onDone={closeEditor} />
         : account && <button type="button" onClick={() => setEditing("new")}><Plus size={17} /> New Auto DM</button>}

      {campaigns.map(campaign => editing === campaign.id
         ? <CampaignEditor key={campaign.id} campaign={campaign} url={url} onDone={closeEditor} />
         : (
            <section key={campaign.id} className={`card ${campaign.active ? "" : "paused"}`}>
               <h2>{campaign.keywords.map(word => `"${word.toUpperCase()}"`).join(" or ")}{!campaign.active && " (Paused)"}</h2>
               <p className="grey small">On {campaign.mediaId ? campaign.mediaLabel : "all videos and posts"}</p>
               <p><b className="number">{campaign.sent}</b> {plural(campaign.sent, "DM")} sent, link opened <b className="number">{campaign.clicks}</b> {plural(campaign.clicks, "time")}</p>
               <div className="row">
                  <button type="button" className="plain" onClick={() => setEditing(campaign.id)}><Pencil size={17} /> Edit</button>
                  <Button className="plain" onClick={() => run(() => setCampaignActive(campaign.id, !campaign.active), () => campaign.active ? "Paused" : "Turned on")}>
                     {campaign.active ? <><Pause size={17} /> Pause</> : <><Play size={17} /> Turn On</>}
                  </Button>
                  <Button className="delete" onClick={ask("Delete this auto DM and its numbers? Links already sent keep working.", () => run(() => deleteCampaign(campaign.id), () => "Deleted"))}><Trash2 size={17} /> Delete</Button>
               </div>
            </section>
         ))}

      {replies.length > 0 && (
         <section className="card">
            <h2>Latest People</h2>
            <div>
               {replies.map(reply => (
                  <div key={reply.id} className="person">
                     <b>{reply.username ? `@${reply.username}` : "Someone"}</b>
                     <span className="grey" suppressHydrationWarning>{ago(reply.createdAt)}</span>
                     {reply.status === "failed" && <span className="problem">Didn&apos;t send. {reply.error}</span>}
                     {reply.status === "sending" && <span className="grey">Sending...</span>}
                  </div>
               ))}
            </div>
         </section>
      )}
   </>;
}
