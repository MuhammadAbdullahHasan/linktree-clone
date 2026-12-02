// Rename the product here.
export const APP_NAME = "OneTap";

// The public home of the profile pages. Old links on the vercel.app address redirect here (see middleware.ts).
export const PRIMARY_URL = "https://profile.onetapco.com";
// The OneTap shop. Profile footers link here (never to the OneTap profile page).
export const BRAND_SITE_URL = "https://www.onetapco.com";
export const LEGACY_HOSTS = ["linktree-clone-mocha.vercel.app"];

export function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  // Set automatically on Vercel.
  if (process.env.NEXT_PUBLIC_VERCEL_ENV === "production") return PRIMARY_URL;
  if (process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  return "http://localhost:3000";
}

export function siteHost() {
  return siteUrl().replace(/^https?:\/\//, "");
}
