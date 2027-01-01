/** Where the link in a DM goes: the page with the App Store button. Change it to send people somewhere else. */
export const DOWNLOAD_PAGE = "https://www.grxnd.app/download";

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
   return url.startsWith("http://localhost") ? DOWNLOAD_PAGE : `${url}/go/${slug}`;
}
