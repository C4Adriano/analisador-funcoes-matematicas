import type { SupabaseClient } from "@supabase/supabase-js"

import { isRecord } from "../Base/checks.ts"
import { request } from "./request.ts"
import { readStorage, writeStorage } from "./storage.ts"

type Table = "configs" | "funcs"

type Values = Readonly<Record<string, unknown>> | null

interface LocalRow {
    values: Values
    isPending: boolean
    userId: string | null
}

const SAVE_FUNCTIONS: Readonly<Record<Table, string>> = { configs: "save_config", funcs: "save_func" }

function readLocal(table: Table): LocalRow | null {
    try {
        const entry: unknown = JSON.parse(readStorage(`profile:${table}`) ?? "null")

        return isRecord(entry) ? (entry as unknown as LocalRow) : null
    } catch {
        return null
    }
}

function writeLocal(table: Table, row: LocalRow): void {
    writeStorage(`profile:${table}`, JSON.stringify(row))
}

async function currentUserId(client: SupabaseClient): Promise<string | null> {
    const { data } = await client.auth.getSession()

    return data.session?.user.id ?? null
}

async function sync(client: SupabaseClient, table: Table, values: Values, userId: string): Promise<Outcome<null>> {
    writeLocal(table, { values, isPending: true, userId })

    const response = values == null ? await client.rpc(SAVE_FUNCTIONS[table]) : await client.rpc(SAVE_FUNCTIONS[table], { p_data: values })

    if (response.error == null && JSON.stringify(readLocal(table)?.values) === JSON.stringify(values)) writeLocal(table, { values, isPending: false, userId })

    return { data: null, error: response.error }
}

async function save(table: Table, values: Values): Promise<void> {
    writeLocal(table, { values, isPending: true, userId: readLocal(table)?.userId ?? null })

    const result = await request("database", async (client: SupabaseClient): Promise<Outcome<null>> => {
        const id = await currentUserId(client)

        return id == null ? { data: null, error: null } : sync(client, table, values, id)
    })

    if (!result.ok) console.warn("[storage]", result.error.message)
}

export async function readRow(table: Table): Promise<Record<string, unknown> | null> {
    const result = await request("database", async (client: SupabaseClient): Promise<Outcome<null>> => {
        const id = await currentUserId(client)

        if (id == null) return { data: null, error: null }

        const local = readLocal(table)

        if (local != null && local.isPending && local.userId === id) return sync(client, table, local.values, id)

        const response = await client.from("profiles").select(`${table}(*)`).eq("id", id).maybeSingle()

        if (response.error != null) return { data: null, error: response.error }

        const data: unknown = response.data,
            nested: unknown = isRecord(data) ? data[table] : null,
            row = isRecord(nested) ? nested : null

        if (row == null && local != null && local.isPending && local.userId == null) return sync(client, table, local.values, id)

        if (JSON.stringify(readLocal(table)) === JSON.stringify(local)) writeLocal(table, { values: row, isPending: false, userId: id })

        return { data: null, error: null }
    })

    if (!result.ok) console.warn("[storage]", result.error.message)

    return readLocal(table)?.values ?? null
}

export function writeRow(table: Table, values: Readonly<Record<string, unknown>>): Promise<void> {
    return save(table, values)
}

export function removeRow(table: Table): Promise<void> {
    return save(table, null)
}
