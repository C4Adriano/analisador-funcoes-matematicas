import { useEffect } from "react"

import { Config, DEFAULT_CONFIG } from "../Base/config.js"
import { emitChange } from "../Base/events.js"
import { State } from "../Math/state.js"
import { report } from "./guard.js"
import { useSession } from "./useSession.js"

export function useSync(): void {
    const { session, ready } = useSession(),
        userId: string | null = session?.user.id ?? null

    useEffect((): void => {
        if (!ready) return

        async function run(): Promise<void> {
            if (userId == null) {
                Object.assign(Config, DEFAULT_CONFIG)
                State.current.reset()
            } else {
                if ((await Config.load()) === "empty") await Config.save()
                if ((await State.current.load()) === "empty") await State.current.save()
            }

            emitChange()
        }

        void (async (): Promise<void> => {
            try {
                await run()
            } catch (error: unknown) {
                report("warning", "sync", Error.isError(error) ? error.message : String(error))
            }
        })()
    }, [ready, userId])
}
