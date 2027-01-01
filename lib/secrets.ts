import "server-only";
import crypto from "crypto";

export const MIN_PASSWORD = 12;

/** The password from Vercel's settings, or null if it's missing or too easy to guess. */
export function appPassword () {
   const password = process.env.APP_PASSWORD ?? "";
   return password.length >= MIN_PASSWORD ? password : null;
}

export const randomKey = () => crypto.randomBytes(24).toString("base64url");

export function sameText (a: string, b: string) {
   const hash = (text: string) => crypto.createHash("sha256").update(text).digest();
   return crypto.timingSafeEqual(hash(a), hash(b));
}

const keys = new Map<string, Buffer>();

/** A different key for each job, all made from the password. */
function keyFor (job: "lock" | "session") {
   const password = appPassword();
   if (!password) throw new Error("APP_PASSWORD is missing or too short");
   const name = `${job}:${password}`;
   if (!keys.has(name)) keys.set(name, crypto.scryptSync(password, `grxnd-instadm:${job}`, 32));
   return keys.get(name)!;
}

export const sign = (text: string) => crypto.createHmac("sha256", keyFor("session")).update(text).digest("base64url");

/** Locks a key before it goes in the database. */
export function lock (text: string) {
   const iv = crypto.randomBytes(12);
   const cipher = crypto.createCipheriv("aes-256-gcm", keyFor("lock"), iv);
   const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
   return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
}

/** Null if there's nothing there, or if it was locked with a different password. */
export function unlock (locked: string | null) {
   if (!locked) return null;
   try {
      const bytes = Buffer.from(locked, "base64");
      const decipher = crypto.createDecipheriv("aes-256-gcm", keyFor("lock"), bytes.subarray(0, 12), { authTagLength: 16 }).setAuthTag(bytes.subarray(12, 28));
      return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString("utf8");
   } catch {
      return null;
   }
}
