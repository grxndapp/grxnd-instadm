import "server-only";
import { Pool, type QueryResultRow } from "pg";

/** The tables make themselves the first time the app runs, so there's nothing to set up by hand. */
const TABLES = `
   -- One row: the keys this app made for itself, and the connected Instagram account.
   create table if not exists settings (
      id integer primary key default 1 check (id = 1),
      verify_token text not null,
      check_key text not null,
      app_secret text,
      instagram_id text,
      username text,
      access_key text,
      -- How many comments each post had when they were last all read, so quiet posts are skipped.
      comment_counts jsonb not null default '{}',
      last_checked_at timestamptz,
      last_alert_at timestamptz,
      problem text
   );
   -- When Instagram last agreed to send comment alerts.
   alter table settings add column if not exists following_at timestamptz;
   create table if not exists campaigns (
      id uuid primary key default gen_random_uuid(),
      -- The end of the link in the message: /go/<slug>
      slug text not null unique,
      keywords text[] not null,
      -- One post. Empty means all of them.
      media_id text,
      media_label text,
      message text not null,
      public_reply text not null default '',
      active boolean not null default true,
      sent integer not null default 0,
      clicks integer not null default 0,
      created_at timestamptz not null default now()
   );
   -- Every comment that was answered, so nobody gets the same message twice. Kept for 90 days.
   create table if not exists replies (
      comment_id text primary key,
      campaign_id uuid not null references campaigns (id) on delete cascade,
      commenter_id text not null,
      username text not null default '',
      status text not null default 'sending' check (status in ('sending', 'sent', 'failed')),
      attempts integer not null default 1,
      error text,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now(),
      unique (campaign_id, commenter_id)
   );
   create index if not exists replies_created on replies (created_at);
   create table if not exists sign_in_tries (
      who text primary key,
      tries integer not null,
      expires_at timestamptz not null
   );
`;

const store = globalThis as unknown as { pool?: Pool; ready?: Promise<unknown> };

function getPool () {
   if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
   if (!store.pool) {
      store.pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 3, idleTimeoutMillis: 5_000, connectionTimeoutMillis: 10_000 });
      // A sleeping database closes idle connections. The next query opens a new one.
      store.pool.on("error", err => console.warn("[db]", err.message));
   }
   return store.pool;
}

async function makeTables () {
   const client = await getPool().connect();
   try {
      // The lock stops two requests from making the same table at the same moment.
      await client.query("begin");
      await client.query("select pg_advisory_xact_lock(726001)");
      await client.query(TABLES);
      await client.query("commit");
   } catch (err) {
      await client.query("rollback").catch(() => {});
      throw err;
   } finally {
      client.release();
   }
}

export async function query<T extends QueryResultRow> (text: string, values: unknown[] = []): Promise<T[]> {
   store.ready ??= makeTables().catch(err => { store.ready = undefined; throw err; });
   await store.ready;
   return (await getPool().query<T>(text, values)).rows;
}
