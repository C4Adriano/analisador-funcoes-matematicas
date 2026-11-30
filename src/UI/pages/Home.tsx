import type { JSX } from "react/jsx-runtime"

import { tr } from "../../Lang/i18n.js"

export function Home(): JSX.Element {
    return (
        <>
            <h2>{tr("main.welcomeTitle")}</h2>
            <p>{tr("main.welcomeDescription")}</p>
        </>
    )
}
