import { isNumber, isText } from "../Base/checks.ts"
import { Config } from "../Base/config.ts"
import { INPUT_FAILED } from "../Base/consts.ts"
import { round } from "../Base/numeric.ts"
import { changeLanguage, tr } from "../Lang/i18n.ts"
import { decimal, formatMessage } from "../Lang/writing.ts"
import { evaluateNumber } from "../Math/expression.ts"
import { showAlert, showConfirm, showPrompt } from "./io.ts"

function withHeading(message: string, type: MessageType): string {
    return type === "error" || type === "warning" ? `<h3>${tr(`ui.${type}`)}</h3>${message}` : message
}

export async function notify(message = "", { explanation = "", type = "display" }: { explanation?: string; type?: MessageType } = {}): Promise<void> {
    if (type === "console") {
        console.warn(message, explanation)
        return
    }

    if (type === "error" && Config.showErrors === "off") return

    await showAlert(formatMessage(withHeading(message, type), explanation))
}

export async function isActionConfirmed(message: string, { explanation = "", type = "display" }: { explanation?: string; type?: "display" | "warning" } = {}): Promise<boolean> {
    return showConfirm(formatMessage(withHeading(message, type), explanation), { ok: tr("writing.yes"), cancel: tr("writing.no") })
}

export async function readText(message: string, { explanation = "", placeholder = "" }: Pick<InputOptions, "explanation" | "placeholder"> = {}): Promise<string> {
    return (await showPrompt(formatMessage(message, explanation), placeholder))?.trim() ?? ""
}

export async function isInputAccepted(text: string, type: NonNullable<InputOptions["type"]> = "string"): Promise<boolean> {
    const value = type === "number" ? decimal(text, { type: "number" }) : text

    if (type === "number" && evaluateNumber(text) == null) return false

    return Config.inputConfirm === "on" ? isActionConfirmed(tr("ui.inputConfirm", { input: value }), { explanation: tr("ui.inputConfirmNote"), type: "warning" }) : true
}

export function input(message: string, options?: InputOptions & { type?: "string" }): Promise<string | typeof INPUT_FAILED>
export function input(message: string, options: InputOptions & { type: "number" }): Promise<number | typeof INPUT_FAILED>
export async function input(message = "", { explanation = "", type = "string", places = Config.decimalPlaces, placeholder = "" }: InputOptions = {}): Promise<string | number | typeof INPUT_FAILED> {
    let limit = 0

    do {
        const text = await readText(message, { explanation, placeholder })

        if (!isText(text) || !(await isInputAccepted(text, type))) continue
        if (type === "string") return text

        const value = round(evaluateNumber(text), places)

        if (isNumber(value)) return value
    } while (limit++ < Config.iterationLimit)

    return INPUT_FAILED
}

export async function confirmLanguageChange(language: Language = "pt-br"): Promise<"same" | "notChange" | "changed"> {
    if (Config.language === language) return "same"

    const name = new Intl.DisplayNames([Config.language], { type: "language" }).of(language) ?? language

    return (await isActionConfirmed(tr("i18n.confirmChangeLanguage", { language: name }))) ? changeLanguage(language) : "notChange"
}
