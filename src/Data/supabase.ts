import { createClient, type SupabaseClient } from "@supabase/supabase-js"

import { failure, success } from "../Base/result.js"

const url: string = import.meta.env.VITE_SUPABASE_URL,
    key: string = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    client: SupabaseClient | null = url === "" || key === "" ? null : createClient(url, key)

export function getClient(): Result<SupabaseClient> {
    return client === null ? failure("config", "missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY") : success(client)
}
