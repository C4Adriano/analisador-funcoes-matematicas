import { type JSX, useEffect, useRef } from "react"
import { useLocation, useNavigate } from "react-router"
import { isText } from "../../Base/checks.js"

export function AppNavRouter({ language }: Readonly<{ language: Language }>): JSX.Element {
    const navigate = useNavigate(),
        { pathname } = useLocation(),
        navReference = useRef<HTMLElement>(null)

    useEffect((): void => {
        navReference.current?.setAttribute("current-route", pathname)
    }, [pathname])

    useEffect((): (() => void) => {
        const nav = navReference.current

        function handleNavigate(event: Event): void {
            if (event instanceof CustomEvent && isText(event.detail)) void navigate(event.detail)
        }

        nav?.addEventListener("navigate", handleNavigate)

        return (): void => {
            nav?.removeEventListener("navigate", handleNavigate)
        }
    }, [navigate])

    return <app-nav lang={language} ref={navReference} />
}
