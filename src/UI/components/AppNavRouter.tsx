import { type JSX, useEffect, useRef } from "react"
import { useLocation, useNavigate } from "react-router"
import { isText } from "../../Base/checks.js"

export function AppNavRouter(): JSX.Element {
    const navigate = useNavigate(),
        location = useLocation(),
        navReference = useRef<HTMLElement>(null)

    useEffect(() => {
        const nav = navReference.current
        if (!nav) return

        nav.setAttribute("current-route", location.pathname)
    }, [location.pathname])

    useEffect(() => {
        function handleNavigate(event: Event): void {
            if (!(event instanceof CustomEvent)) return

            const detail: unknown = event.detail
            if (typeof detail !== "object" || detail === null || !("route" in detail)) return

            const route: unknown = detail.route
            if (!isText(route)) return

            void navigate(route)
        }

        document.addEventListener("navigate", handleNavigate)

        return (): void => {
            document.removeEventListener("navigate", handleNavigate)
        }
    }, [navigate])

    return <app-nav ref={navReference} />
}
