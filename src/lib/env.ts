/** Server-only configuration. Nothing here is ever sent to the browser. */
const e = process.env;
const onVercelProd = e.VERCEL_ENV === "production";

/** Development conveniences (on-screen codes, test payments) need this to be true. */
export const isDev = !onVercelProd && (e.APP_ENV ? e.APP_ENV === "development" : e.NODE_ENV !== "production");

function secret(name: string, devFallback: string) {
  const v = e[name];
  if (v && v.length >= 32) return v;
  if (isDev) return v || devFallback;
  throw new Error(`${name} must be set to at least 32 characters`);
}

export const env = {
  get databaseUrl() {
    if (!e.DATABASE_URL) throw new Error("DATABASE_URL is not set");
    return e.DATABASE_URL;
  },
  get authSecret() { return secret("AUTH_SECRET", "development-only-secret-not-for-production"); },
  get cronSecret() { return secret("CRON_SECRET", "development-only-cron-secret-change-me-now"); },
  siteUrl: (e.SITE_URL || "http://localhost:3000").replace(/\/$/, ""),
  supabase: { url: e.SUPABASE_URL, key: e.SUPABASE_SECRET_KEY || e.SUPABASE_SERVICE_ROLE_KEY, bucket: e.SUPABASE_BUCKET || "member-photos" },
  facebook: { id: e.FACEBOOK_APP_ID, secret: e.FACEBOOK_APP_SECRET },
  graphVersion: e.META_GRAPH_VERSION || "v25.0",
  whatsapp: {
    token: e.WHATSAPP_ACCESS_TOKEN, phoneId: e.WHATSAPP_PHONE_NUMBER_ID, appSecret: e.WHATSAPP_APP_SECRET,
    verifyToken: e.WHATSAPP_VERIFY_TOKEN, lang: e.WHATSAPP_TEMPLATE_LANG || "en",
    contact: (e.WHATSAPP_CONTACT_NUMBER || "").replace(/\D/g, ""),
  },
  sms: { userId: e.NOTIFYLK_USER_ID, key: e.NOTIFYLK_API_KEY, sender: e.NOTIFYLK_SENDER_ID },
  email: { key: e.RESEND_API_KEY, from: e.EMAIL_FROM },
  payhere: { id: e.PAYHERE_MERCHANT_ID, secret: e.PAYHERE_MERCHANT_SECRET, sandbox: e.PAYHERE_MODE !== "live" },
};
export const facebookEnabled = () => Boolean(env.facebook.id && env.facebook.secret);
export const whatsappEnabled = () => Boolean(env.whatsapp.token && env.whatsapp.phoneId);
