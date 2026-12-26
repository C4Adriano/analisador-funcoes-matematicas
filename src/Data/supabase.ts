import { createClient, type SupabaseClient } from "@supabase/supabase-js"

import { isText } from "../Base/checks.ts"
import { failure, success } from "../Base/result.ts"

const url = import.meta.env.VITE_SUPABASE_URL,
    key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    client: SupabaseClient | null = isText(url) && isText(key) ? createClient(url, key) : null

export function getClient(): Result<SupabaseClient> {
    return client == null ? failure("config", "missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY") : success(client)
}
