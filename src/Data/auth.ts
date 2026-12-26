import type { AuthChangeEvent, AuthError, AuthResponse, AuthTokenResponsePassword, Session, Subscription, SupabaseClient } from "@supabase/supabase-js"

import { request } from "./request.ts"
import { getClient } from "./supabase.ts"

interface Credentials {
    email: string
    password: string
}

interface SignUpInput extends Credentials {
    name: string
}

export function signIn({ email, password }: Credentials): Promise<Result<Session | null>> {
    return request("auth", async (client: SupabaseClient): Promise<Outcome<Session | null>> => {
        const response: AuthTokenResponsePassword = await client.auth.signInWithPassword({ email, password })

        return { data: response.data.session, error: response.error }
    })
}

export function signUp({ email, password, name }: SignUpInput): Promise<Result<Session | null>> {
    return request("auth", async (client: SupabaseClient): Promise<Outcome<Session | null>> => {
        const response: AuthResponse = await client.auth.signUp({ email, password, options: { data: { name }, emailRedirectTo: globalThis.location.origin + import.meta.env.BASE_URL } })

        return { data: response.data.session, error: response.error }
    })
}

export function signOut(): Promise<Result<null>> {
    return request("auth", async (client: SupabaseClient): Promise<Outcome<null>> => {
        const response: { error: AuthError | null } = await client.auth.signOut()

        return { data: null, error: response.error }
    })
}

export function watchSession(onChange: (session: Session | null) => void): () => void {
    const client: Result<SupabaseClient> = getClient()

    if (!client.ok) onChange(null)

    const subscription: Subscription | null = client.ok
        ? client.value.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null): void => {
              onChange(session)
          }).data.subscription
        : null

    return (): void => {
        subscription?.unsubscribe()
    }
}
