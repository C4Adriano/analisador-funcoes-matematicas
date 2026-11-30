import type { Session } from "@supabase/supabase-js"
import { useEffect, useState } from "react"

import { watchSession } from "../Data/auth.js"

export function useSession(): { session: Session | null; ready: boolean } {
    const [state, setState] = useState<{ session: Session | null; ready: boolean }>({ session: null, ready: false })

    // eslint-disable-next-line arrow-body-style
    useEffect((): (() => void) => {
        return watchSession((session: Session | null): void => {
            setState({ session, ready: true })
        })
    }, [])

    return state
}
