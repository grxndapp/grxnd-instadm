'use client'
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Save } from "lucide-react";
import { getPosts, saveCampaign } from "@/app/actions";
import { buildMessage, campaignProblem, DEFAULT_MESSAGE, DEFAULT_PUBLIC_REPLY, LINK } from "@/lib/rules";
import type { Campaign } from "@/lib/campaigns";
import Button from "./Button";

type Post = { id: string; label: string; date?: string };

export default function CampaignEditor ({ campaign, url, onDone }: { campaign?: Campaign; url: string; onDone: () => void }) {
   const [keywords, setKeywords] = useState(campaign?.keywords.join(", ") ?? "GRXND");
   const [message, setMessage] = useState(campaign?.message ?? DEFAULT_MESSAGE);
   const [publicReply, setPublicReply] = useState(campaign?.publicReply ?? DEFAULT_PUBLIC_REPLY);
   const [mediaId, setMediaId] = useState(campaign?.mediaId ?? "");
   const [posts, setPosts] = useState<Post[] | null>(null);

   useEffect(() => {
      let here = true;
      getPosts().then(result => {
         if (!here) return;
         if (!result.ok) toast.error(result.error);
         setPosts(result.ok ? result.data : []);
      }).catch(() => here && setPosts([]));
      return () => { here = false; };
   }, []);

   // An older post may not be in the latest 25, but it has to stay chosen.
   const choices: Post[] = [...(posts ?? [])];
   if (campaign?.mediaId && !choices.some(post => post.id === campaign.mediaId)) choices.unshift({ id: campaign.mediaId, label: campaign.mediaLabel ?? "The chosen post" });

   async function save () {
      const form = { keywords, message, publicReply, mediaId, mediaLabel: choices.find(post => post.id === mediaId)?.label ?? "" };
      const problem = campaignProblem(form);
      const result = problem ? { ok: false as const, error: problem }
         : await saveCampaign(form, campaign?.id).catch(() => ({ ok: false as const, error: "Something went wrong. Please try again." }));
      if (!result.ok) return toast.error(result.error);
      toast.success("Saved");
      onDone();
   }

   return (
      <section className="card">
         <h2>{campaign ? "Edit Auto DM" : "New Auto DM"}</h2>

         <div className="field">
            <label htmlFor="keywords">When someone comments</label>
            <input id="keywords" value={keywords} onChange={e => setKeywords(e.target.value)} />
            <span className="grey small">For more than one word, put a comma between them. Capitals and emojis don&apos;t matter.</span>
         </div>

         <div className="field">
            <b>On</b>
            <div className="posts">
               {[{ id: "", label: "All my videos and posts" }, ...choices].map((post: Post) => (
                  <label key={post.id} className="post">
                     <input type="radio" name="post" checked={mediaId === post.id} onChange={() => setMediaId(post.id)} />
                     <span>{post.label}</span>
                     {post.date && <small className="grey">{new Date(post.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</small>}
                  </label>
               ))}
            </div>
            {!posts && <span className="grey small">Getting your latest posts...</span>}
         </div>

         <div className="field">
            <label htmlFor="message">Send them this DM</label>
            <textarea id="message" rows={5} value={message} onChange={e => setMessage(e.target.value)} />
            <span className="grey small">{LINK} turns into a link that opens the App Store on iPhones and the website on everything else. This is how it will look:</span>
            <div className="bubble">{buildMessage(message, `${url}/go/${campaign?.slug ?? "your-link"}`)}</div>
         </div>

         <div className="field">
            <label htmlFor="public-reply">And reply under their comment (optional)</label>
            <input id="public-reply" value={publicReply} onChange={e => setPublicReply(e.target.value)} />
         </div>

         <div className="row">
            <Button onClick={save}><Save size={17} /> Save</Button>
            <button type="button" className="plain" onClick={onDone}>Cancel</button>
         </div>
      </section>
   );
}
