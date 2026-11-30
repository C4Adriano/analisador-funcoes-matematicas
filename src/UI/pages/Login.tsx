import type { Session } from "@supabase/supabase-js"
import { type ChangeEvent, type JSX, type SubmitEvent, useState } from "react"

import { signIn, signOut, signUp } from "../../Data/auth.js"
import { tr } from "../../Lang/i18n.js"
import { useSession } from "../useSession.js"

type Mode = "signIn" | "signUp"

export function Login(): JSX.Element {
    const { session, ready } = useSession(),
        [mode, setMode] = useState<Mode>("signIn"),
        [email, setEmail] = useState<string>(""),
        [password, setPassword] = useState<string>(""),
        [name, setName] = useState<string>(""),
        [message, setMessage] = useState<string | null>(null),
        [busy, setBusy] = useState<boolean>(false)

    async function submit(event: SubmitEvent<HTMLFormElement>): Promise<void> {
        event.preventDefault()
        setBusy(true)
        setMessage(null)

        const result: Result<Session | null> = mode === "signIn" ? await signIn({ email, password }) : await signUp({ email, password, name })

        setBusy(false)

        if (!result.ok) setMessage(`${tr("auth.failed")} ${result.error.message}`)
        else if (mode === "signUp" && result.value === null) setMessage(tr("auth.confirmEmail"))
    }

    if (!ready) return <section />

    if (session !== null)
        return (
            <section>
                <p>
                    {tr("auth.loggedAs")} <strong>{session.user.email}</strong>
                </p>
                <button onClick={(): void => void signOut()} type="button">
                    {tr("auth.signOut")}
                </button>
            </section>
        )

    return (
        <section>
            <form onSubmit={(event: SubmitEvent<HTMLFormElement>): void => void submit(event)}>
                {mode === "signUp" && (
                    <label>
                        {tr("auth.name")}
                        <input
                            autoComplete="name"
                            onChange={(event: ChangeEvent<HTMLInputElement>): void => {
                                setName(event.target.value)
                            }}
                            required
                            type="text"
                            value={name}
                        />
                    </label>
                )}
                <label>
                    {tr("auth.email")}
                    <input
                        autoComplete="email"
                        onChange={(event: ChangeEvent<HTMLInputElement>): void => {
                            setEmail(event.target.value)
                        }}
                        required
                        type="email"
                        value={email}
                    />
                </label>
                <label>
                    {tr("auth.password")}
                    <input
                        autoComplete={mode === "signIn" ? "current-password" : "new-password"}
                        minLength={6}
                        onChange={(event: ChangeEvent<HTMLInputElement>): void => {
                            setPassword(event.target.value)
                        }}
                        required
                        type="password"
                        value={password}
                    />
                </label>
                <button disabled={busy} type="submit">
                    {tr(mode === "signIn" ? "auth.signIn" : "auth.signUp")}
                </button>
            </form>
            <button
                onClick={(): void => {
                    setMode(mode === "signIn" ? "signUp" : "signIn")
                    setMessage(null)
                }}
                type="button">
                {tr(mode === "signIn" ? "auth.toSignUp" : "auth.toSignIn")}
            </button>
            {message !== null && <p role="alert">{message}</p>}
        </section>
    )
}
