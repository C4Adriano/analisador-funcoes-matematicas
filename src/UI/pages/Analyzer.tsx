import { type JSX, useEffect } from "react"
import "../../CSS/Analyzer.scss"
import { tr } from "../../Lang/i18n.js"
import { useLanguage } from "../useLanguage.js"

let isLoaded = false,
    isRemounting = false

export function Analyzer(): JSX.Element {
    useLanguage()

    useEffect((): (() => void) | undefined => {
        if (isRemounting) return undefined

        if (isLoaded) {
            globalThis.location.reload()
            return undefined
        }

        isLoaded = true
        void import("../../Core/main.js")

        return (): void => {
            isRemounting = true
            setTimeout((): void => {
                isRemounting = false
            }, 0)
        }
    }, [])

    return (
        <section className="card analyzer">
            <div aria-live="polite" id="io-message" />
            <input aria-label={tr("ui.answer")} autoComplete="off" id="io-input" />
            <div id="io-actions" />
            <div id="io-log" role="log" />
        </section>
    )
}
