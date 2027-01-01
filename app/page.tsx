import { redirect } from "next/navigation";
import { listCampaigns } from "@/lib/campaigns";
import { appUrl } from "@/lib/config";
import { query } from "@/lib/db";
import { signedIn } from "@/lib/session";
import { getSettings, readAccount } from "@/lib/settings";
import Dashboard from "@/components/Dashboard";

export const dynamic = "force-dynamic";
/** For "Check Comments Now". */
export const maxDuration = 60;

export type Reply = { id: string; username: string; status: "sending" | "sent" | "failed"; error: string | null; createdAt: Date };

export default async function Home () {
   if (!await signedIn()) redirect("/login");
   const [settings, campaigns, replies] = await Promise.all([
      getSettings(),
      listCampaigns(),
      query<Reply>(`select comment_id as id, username, status, error, created_at as "createdAt" from replies order by created_at desc limit 20`),
   ]);
   const account = readAccount(settings);

   // Instagram's keys never leave the server.
   return <Dashboard
      account={settings.username ? {
         username: settings.username, lastCheckedAt: settings.last_checked_at, lastAlertAt: settings.last_alert_at,
         problem: account ? settings.problem : "APP_PASSWORD has changed, so the saved keys can't be opened. Please connect again.",
      } : null}
      campaigns={campaigns} replies={replies} url={appUrl()}
      verifyToken={settings.verify_token} checkKey={settings.check_key}
   />;
}
