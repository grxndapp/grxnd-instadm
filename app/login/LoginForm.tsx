'use client'
import { useActionState } from "react";
import { LogIn } from "lucide-react";
import { enter } from "../actions";

export default function LoginForm () {
   const [problem, action, waiting] = useActionState(enter, null);
   return (
      <form action={action} className="card" style={{ padding: 0, border: "none", boxShadow: "none", borderRadius: 0 }}>
         <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" name="password" type="password" autoComplete="current-password" required autoFocus />
         </div>
         {problem && <p className="problem small" role="alert">{problem}</p>}
         <button disabled={waiting}><LogIn size={17} /> {waiting ? "Signing in..." : "Sign In"}</button>
      </form>
   );
}
