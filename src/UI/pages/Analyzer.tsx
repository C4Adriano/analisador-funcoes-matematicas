import { type JSX, useEffect } from "react"
import "../../CSS/Analyzer.scss"

let isLoaded = false,
    isRemounting = false

export function Analyzer(): JSX.Element {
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
        <section>
            <div id="io-message" />
            <input id="io-input" />
            <div id="io-actions" />
            <div id="io-log" />
        </section>
    )
}
