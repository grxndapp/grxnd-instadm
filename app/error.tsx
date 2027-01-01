'use client'
export default function ErrorPage ({ reset }: { reset: () => void }) {
   return (
      <section className="card">
         <h1>Something went wrong</h1>
         <p>If this keeps happening, check that DATABASE_URL in Vercel is right.</p>
         <button onClick={reset}>Try Again</button>
      </section>
   );
}
