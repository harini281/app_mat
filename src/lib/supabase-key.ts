/** New secret keys (sb_secret_...) go in the apikey header only. Supabase rejects them as Bearer tokens. Legacy keys need both. */
export const storageHeaders = (key: string): Record<string, string> => (key.startsWith("sb_") ? { apikey: key } : { apikey: key, authorization: `Bearer ${key}` });
