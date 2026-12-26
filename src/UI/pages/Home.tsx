import type { JSX } from "react/jsx-runtime"
import { Link } from "react-router"

import { tr } from "../../Lang/i18n.js"
import { useLanguage } from "../useLanguage.js"

export function Home(): JSX.Element {
    useLanguage()

    return (
        <section className="card centered">
            <h2>{tr("main.welcomeTitle")}</h2>
            <p>{tr("main.welcomeDescription")}</p>
            <Link className="button-link" to="/analyzer">
                {tr("ui.openAnalyzer")}
            </Link>
        </section>
    )
}
