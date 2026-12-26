import type { SupabaseClient } from "@supabase/supabase-js"

import { failure, success } from "../Base/result.ts"
import { getClient } from "./supabase.ts"

const TIMEOUT_MS = 5000

export async function request<T>(code: ErrorCode, task: (client: SupabaseClient) => Promise<Outcome<T>>): Promise<Result<T>> {
    const client = getClient()

    if (!client.ok) return failure(client.error.code, client.error.message)

    const timeout = new Promise<never>((_resolve, reject) => {
            setTimeout(() => {
                reject(new Error("request timed out"))
            }, TIMEOUT_MS)
        }),
        outcome: Error | Outcome<T> = await Promise.race([task(client.value), timeout]).catch((error: unknown): Error => (Error.isError(error) ? error : new Error(String(error))))

    if (Error.isError(outcome)) return failure("network", outcome.message)

    return outcome.error == null ? success(outcome.data) : failure(code, outcome.error.message)
}
