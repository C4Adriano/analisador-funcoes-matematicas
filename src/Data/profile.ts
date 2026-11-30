import type { SupabaseClient } from "@supabase/supabase-js"

import { isRecord } from "../Base/checks.js"
import { request } from "./request.js"

type Table = "configs" | "funcs"

const SAVE_FUNCTIONS: Readonly<Record<Table, string>> = { configs: "save_config", funcs: "save_func" }

async function currentUserId(client: SupabaseClient): Promise<string | null> {
    const { data } = await client.auth.getSession()

    return data.session?.user.id ?? null
}

async function save(table: Table, values: Readonly<Record<string, unknown>> | null): Promise<void> {
    const result: Result<null> = await request("database", async (client: SupabaseClient): Promise<Outcome<null>> => {
        if ((await currentUserId(client)) === null) return { data: null, error: null }

        // eslint-disable-next-line camelcase
        const response: { error: { message: string } | null } = values === null ? await client.rpc(SAVE_FUNCTIONS[table]) : await client.rpc(SAVE_FUNCTIONS[table], { p_data: values })

        return { data: null, error: response.error }
    })

    if (!result.ok) console.warn("[storage]", result.error.message)
}

export async function readRow(table: Table): Promise<Record<string, unknown> | null> {
    const result: Result<Record<string, unknown> | null> = await request("database", async (client: SupabaseClient): Promise<Outcome<Record<string, unknown> | null>> => {
        const id: string | null = await currentUserId(client)

        if (id === null) return { data: null, error: null }

        const response: { data: unknown; error: { message: string } | null } = await client.from("profiles").select(`${table}(*)`).eq("id", id).maybeSingle()

        if (response.error !== null || !isRecord(response.data)) return { data: null, error: response.error }

        const row: unknown = response.data[table]

        return { data: isRecord(row) ? row : null, error: null }
    })

    if (!result.ok) {
        console.warn("[storage]", result.error.message)

        return null
    }

    return result.value
}

export function writeRow(table: Table, values: Readonly<Record<string, unknown>>): Promise<void> {
    return save(table, values)
}

export function removeRow(table: Table): Promise<void> {
    return save(table, null)
}
