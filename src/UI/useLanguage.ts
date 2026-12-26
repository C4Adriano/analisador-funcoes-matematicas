import { useSyncExternalStore } from "react"

import { Config } from "../Base/config.ts"
import { onChange } from "../Base/events.ts"

function getLanguage(): Language {
    return Config.language
}

export function useLanguage(): Language {
    return useSyncExternalStore(onChange, getLanguage)
}
