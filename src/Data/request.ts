import type { SupabaseClient } from "@supabase/supabase-js"

import { failure, success } from "../Base/result.js"
import { getClient } from "./supabase.js"

export async function request<T>(code: ErrorCode, task: (client: SupabaseClient) => Promise<Outcome<T>>): Promise<Result<T>> {
    const client: Result<SupabaseClient> = getClient()

    if (!client.ok) return failure(client.error.code, client.error.message)

    // eslint-disable-next-line unicorn/prefer-await
    const outcome: Error | Outcome<T> = await task(client.value).catch((error: unknown): Error => (Error.isError(error) ? error : new Error(String(error))))

    if (Error.isError(outcome)) return failure("network", outcome.message)

    return outcome.error === null ? success(outcome.data) : failure(code, outcome.error.message)
}
