/** Where the link in a DM goes. Change these to send people somewhere else. */
export const IPHONE_LINK = "https://apps.apple.com/gb/app/grxnd/id6850541230";
export const OTHER_LINK = "https://www.grxnd.app";

/** Shown on the privacy page, which Meta asks for. */
export const CONTACT_EMAIL = "grxndapp@gmail.com";

/** This app's own address, without a slash at the end. Vercel fills in its part by itself. */
export function appUrl () {
   if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, "");
   if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
   return "http://localhost:3000";
}

/** The link that goes in a DM. On your own computer it skips this app, because nobody else can open localhost. */
export function dmLink (slug: string) {
   const url = appUrl();
   return url.startsWith("http://localhost") ? OTHER_LINK : `${url}/go/${slug}`;
}
