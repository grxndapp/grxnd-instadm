'use client'
import { useState } from "react";
import { Link2 } from "lucide-react";
import Button from "./Button";

/** Connecting Instagram, in the order Meta's pages ask for things. */
export default function Setup ({ onConnect }: { onConnect: (appSecret: string, accessKey: string) => Promise<unknown> }) {
   const [appSecret, setAppSecret] = useState("");
   const [accessKey, setAccessKey] = useState("");

   return (
      <section className="card">
         <h2>Connect Instagram</h2>
         <ol>
            <li>Make an app at <a href="https://developers.facebook.com/apps" target="_blank" rel="noreferrer">developers.facebook.com/apps</a>. Choose the use case for managing messaging and content on Instagram, click <b>Customize</b>, then open <b>API setup with Unified login</b>.</li>
            <li>Under <b>Generate access tokens</b>, add your Instagram account. Accept the invite on instagram.com, in Settings, Website permissions, Apps and websites, Tester Invites.</li>
            <li>Click <b>Generate token</b> and copy it into this box. Meta only shows it once.
               <input aria-label="Access token" type="password" autoComplete="off" value={accessKey} onChange={e => setAccessKey(e.target.value)} style={{ marginTop: 6 }} />
            </li>
            <li>In your Meta app, open <b>App settings</b>, then <b>Basic</b>. Copy the <b>App secret</b> into this box.
               <input aria-label="App secret" type="password" autoComplete="off" value={appSecret} onChange={e => setAppSecret(e.target.value)} style={{ marginTop: 6 }} />
            </li>
         </ol>
         <Button onClick={() => onConnect(appSecret, accessKey)}><Link2 size={17} /> Connect</Button>
         <p className="grey small">Both keys are stored locked.</p>
      </section>
   );
}
