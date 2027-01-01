'use client'
import { type ReactNode, useTransition } from "react";

/** A button that waits for its work and can't be pressed twice. */
export default function Button ({ onClick, children, className }: { onClick: () => Promise<unknown>; children: ReactNode; className?: string }) {
   const [waiting, start] = useTransition();
   return <button type="button" className={className} disabled={waiting} aria-busy={waiting} onClick={() => start(async () => { await onClick(); })}>{children}</button>;
}
