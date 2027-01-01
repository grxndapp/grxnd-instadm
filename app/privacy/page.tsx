import type { Metadata } from "next";
import { CONTACT_EMAIL } from "@/lib/config";
import Brand from "@/components/Brand";

export const metadata: Metadata = { title: "Privacy Policy" };

// Meta asks for this page before the app can go live. Keep the 90 days in step with lib/autoDm.ts.
export default function Privacy () {
   const email = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;
   return <>
      <Brand />
      <section className="card policy">
         <h1>Privacy Policy</h1>
         <p className="grey small">Updated 1 January 2027</p>
         <p>Grxnd Auto DMs sends an Instagram message to people who comment a word we asked for on one of our posts.</p>
         <h2>What we keep</h2>
         <p>Your Instagram username, your Instagram ID for our account, the ID of your comment, and whether the message was sent. We don&apos;t keep what your comment said. We count how many times our links are opened, but not who opened them.</p>
         <h2>Why</h2>
         <p>To send you the link you asked for, and so you don&apos;t get it twice. Under UK data protection law this is our legitimate interest in answering you. We don&apos;t sell it or use it for advertising.</p>
         <h2>Who sees it</h2>
         <p>Only us, and the companies that run this for us: Meta (Instagram), Vercel (hosting) and our database provider. Some are outside the UK.</p>
         <h2>Deleting it</h2>
         <p>We delete it after 90 days. To have it deleted sooner, email {email} with your Instagram username. You can also ask for a copy, or complain to the <a href="https://ico.org.uk">Information Commissioner&apos;s Office</a>.</p>
      </section>
   </>;
}
