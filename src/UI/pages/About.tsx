import type { JSX } from "react/jsx-runtime"

import { AUTHOR, COPYRIGHT_PERIOD, REPOSITORY, REPOSITORY_URL } from "../../Base/project.js"
import { tr } from "../../Lang/i18n.js"
import { VERSION } from "../../version.js"
import { useLanguage } from "../useLanguage.js"

export function About(): JSX.Element {
    useLanguage()

    return (
        <section className="card centered">
            <h2>{tr("banner.title", { version: VERSION })}</h2>
            <p>{tr("main.documentDescription")}</p>
            <dl>
                <dt>{tr("commands.author")}</dt>
                <dd>{AUTHOR}</dd>
                <dt>{tr("commands.repository")}</dt>
                <dd>
                    <a href={REPOSITORY_URL} rel="noopener noreferrer" target="_blank">
                        {REPOSITORY}
                    </a>
                </dd>
            </dl>
            <p className="muted">{tr("banner.copyright", { author: AUTHOR, period: COPYRIGHT_PERIOD, rights: tr("commands.copyright") })}</p>
        </section>
    )
}
