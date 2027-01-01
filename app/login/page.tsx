import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { appPassword, MIN_PASSWORD } from "@/lib/secrets";
import { signedIn } from "@/lib/session";
import Brand from "@/components/Brand";
import LoginForm from "./LoginForm";

export const metadata: Metadata = { title: "Sign In" };
export const dynamic = "force-dynamic";

/** Says what's missing in Vercel, instead of showing a broken page. */
function missing () {
   const problems = [];
   if (!process.env.DATABASE_URL) problems.push("DATABASE_URL: connect a database to this project");
   if (!appPassword()) problems.push(`APP_PASSWORD: choose a password with at least ${MIN_PASSWORD} characters`);
   return problems;
}

export default async function Login () {
   if (await signedIn()) redirect("/");
   const problems = missing();
   return <>
      <Brand />
      <section className="card">
         <h1>Auto DMs</h1>
         {problems.length === 0 ? <LoginForm /> : <>
            <p>Almost there. Add these in Vercel, under Settings, then Environment Variables. Then redeploy.</p>
            <ul className="small" style={{ paddingLeft: 20 }}>{problems.map(problem => <li key={problem}>{problem}</li>)}</ul>
         </>}
      </section>
   </>;
}
