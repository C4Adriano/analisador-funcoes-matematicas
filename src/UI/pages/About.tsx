import type { JSX } from "react/jsx-runtime"

import { AUTHOR, COPYRIGHT_PERIOD, REPOSITORY, REPOSITORY_URL } from "../../Base/project.js"
import { tr } from "../../Lang/i18n.js"

export function About(): JSX.Element {
    return (
        <>
            <h2>{tr("commands.title")}</h2>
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
            <p>
                {tr("commands.copyright")} © {AUTHOR} {COPYRIGHT_PERIOD}
            </p>
        </>
    )
}
