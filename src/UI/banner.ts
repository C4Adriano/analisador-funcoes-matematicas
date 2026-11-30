import { VERSION } from "../version.js"
import { AUTHOR, COPYRIGHT_PERIOD, REPOSITORY, SEPARATOR } from "../Base/project.js"
import { tr } from "../Lang/i18n.js"

export function banner(kind: "about" | "version", lineBreak: string): string {
    const lines: string[] = [SEPARATOR, `${tr("commands.title")} — ${VERSION}`]

    if (kind === "about") lines.push(`${tr("commands.author")}${AUTHOR}`, `${tr("commands.repository")}${REPOSITORY}`)

    lines.push(`${tr("commands.copyright")} © ${AUTHOR} ${COPYRIGHT_PERIOD}`, SEPARATOR)

    return lines.join(lineBreak)
}
