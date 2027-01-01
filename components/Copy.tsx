'use client'
import { useState } from "react";
import { Check, Copy as CopyIcon } from "lucide-react";

export default function Copy ({ text }: { text: string }) {
   const [copied, setCopied] = useState(false);
   async function copy () {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
   }
   return <div className="copy"><code>{text}</code><button type="button" className="plain" onClick={copy}>{copied ? <><Check size={15} /> Copied</> : <><CopyIcon size={15} /> Copy</>}</button></div>;
}
