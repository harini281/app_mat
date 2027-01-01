/** Connections to Supabase are always encrypted. A local database does not use SSL. */
export const isSupabase = (url: string) => /\.supabase\.(com|co)(:|\/|$)/.test(url);
export const sslFor = (url: string) => (isSupabase(url) ? ("require" as const) : false);
