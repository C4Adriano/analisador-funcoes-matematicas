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
        const script = document.createElement("script")
        script.type = "module"
        script.src = new URL("../../Core/main.js", import.meta.url).href
        document.head.appendChild(script)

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
