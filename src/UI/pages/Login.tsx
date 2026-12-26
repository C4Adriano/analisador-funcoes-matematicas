import { type ChangeEvent, type JSX, type SubmitEvent, useState } from "react"

import { signIn, signOut, signUp } from "../../Data/auth.js"
import { tr } from "../../Lang/i18n.js"
import { useLanguage } from "../useLanguage.js"
import { useSession } from "../useSession.js"

type Mode = "signIn" | "signUp"

export function Login(): JSX.Element {
    useLanguage()

    const { session, ready } = useSession(),
        [mode, setMode] = useState<Mode>("signIn"),
        [email, setEmail] = useState(""),
        [password, setPassword] = useState(""),
        [name, setName] = useState(""),
        [message, setMessage] = useState<string | null>(null),
        [busy, setBusy] = useState(false)

    async function submit(event: SubmitEvent<HTMLFormElement>): Promise<void> {
        event.preventDefault()
        setBusy(true)
        setMessage(null)

        const result = mode === "signIn" ? await signIn({ email, password }) : await signUp({ email, password, name })

        setBusy(false)

        if (!result.ok) setMessage(`${tr("auth.failed")} ${result.error.message}`)
        else if (mode === "signUp" && result.value == null) setMessage(tr("auth.confirmEmail"))
    }

    if (!ready) return <section aria-busy="true" className="card" />

    if (session != null)
        return (
            <section className="card centered">
                <p>
                    {tr("auth.loggedAs")} <strong>{session.user.email}</strong>
                </p>
                <button className="button-secondary" onClick={(): void => void signOut()} type="button">
                    {tr("auth.signOut")}
                </button>
            </section>
        )

    return (
        <section className="card">
            <h2>{tr(mode === "signIn" ? "auth.signIn" : "auth.signUp")}</h2>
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
                className="button-secondary"
                onClick={(): void => {
                    setMode(mode === "signIn" ? "signUp" : "signIn")
                    setMessage(null)
                }}
                type="button">
                {tr(mode === "signIn" ? "auth.toSignUp" : "auth.toSignIn")}
            </button>
            {message != null && (
                <p className="message" role="alert">
                    {message}
                </p>
            )}
        </section>
    )
}
