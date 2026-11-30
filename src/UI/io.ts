import DOMPurify from "dompurify"

interface ConfirmLabels {
    ok: string
    cancel: string
}

interface IoElements {
    message: HTMLElement
    input: HTMLInputElement
    actions: HTMLElement
}

export type Severity = "error" | "warning" | "info"

const DEFAULT_LABELS: ConfirmLabels = { ok: "OK", cancel: "Cancel" },
    LOG_LIMIT = 5,
    ALLOWED_TAGS: (keyof HTMLElementTagNameMap)[] = ["b", "br", "code", "em", "hr", "h1", "h2", "h3", "h4", "h5", "h6", "i", "kbd", "li", "ol", "p", "small", "span", "strong", "sub", "sup", "ul", "var"],
    ALLOWED_ATTR: string[] = ["class"]

function getElements(): IoElements | null {
    const message: Element | null = document.querySelector("#io-message"),
        input: Element | null = document.querySelector("#io-input"),
        actions: Element | null = document.querySelector("#io-actions")

    return !(message instanceof HTMLElement) || !(input instanceof HTMLInputElement) || !(actions instanceof HTMLElement) ? null : { message, input, actions }
}

function setHtml(element: HTMLElement, html: string): void {
    // eslint-disable-next-line unicorn/no-unsafe-dom-html
    element.innerHTML = DOMPurify.sanitize(html.replaceAll(/\r?\n/gv, "<br>"), { ALLOWED_TAGS, ALLOWED_ATTR })
}

function createButton(label: string): HTMLButtonElement {
    const button: HTMLButtonElement = document.createElement("button")

    button.type = "button"
    button.textContent = label

    return button
}

async function choose(html: string, labels: string[]): Promise<number> {
    const elements: IoElements | null = getElements()

    if (elements === null) return -1

    const { message: messageElement, input: inputElement, actions: actionsElement }: IoElements = elements,
        buttons: HTMLButtonElement[] = labels.map((label: string): HTMLButtonElement => createButton(label))

    setHtml(messageElement, html)
    inputElement.hidden = true
    actionsElement.replaceChildren(...buttons)
    buttons[0]?.focus()

    return new Promise<number>((resolve: (value: number) => void): void => {
        function finish(index: number): void {
            document.removeEventListener("keydown", handleKeyDown)
            actionsElement.replaceChildren()
            inputElement.hidden = false
            resolve(index)
        }

        function handleKeyDown(event: KeyboardEvent): void {
            if (event.key === "Escape") {
                event.preventDefault()
                finish(buttons.length - 1)
                return
            }

            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return

            event.preventDefault()

            const step: number = event.key === "ArrowRight" ? 1 : -1,
                active: Element | null = document.activeElement,
                activeIndex: number = active instanceof HTMLButtonElement ? buttons.indexOf(active) : -1,
                current: number = activeIndex === -1 ? (step === 1 ? 0 : buttons.length - 1) : activeIndex

            buttons[(current + step + buttons.length) % buttons.length]?.focus()
        }

        for (const [index, button] of buttons.entries()) {
            button.addEventListener("click", (): void => {
                finish(index)
            })
        }

        document.addEventListener("keydown", handleKeyDown)
    })
}

export function showLog(severity: Severity, text: string): void {
    const logElement: HTMLElement | null = document.querySelector("#io-log")

    if (!(logElement instanceof HTMLElement)) return

    const entry: HTMLDivElement = document.createElement("div")

    // eslint-disable-next-line unicorn/dom-node-dataset
    entry.setAttribute("data-severity", severity)
    entry.textContent = text
    logElement.append(entry)

    while (logElement.children.length > LOG_LIMIT) {
        logElement.firstElementChild?.remove()
    }
}

export function clearLog(): void {
    document.querySelector("#io-log")?.replaceChildren()
}

export async function showAlert(message: string): Promise<void> {
    await choose(message, [DEFAULT_LABELS.ok])
}

export async function showConfirm(message: string, labels: Partial<ConfirmLabels> = {}): Promise<boolean> {
    const { ok, cancel }: ConfirmLabels = { ...DEFAULT_LABELS, ...labels }

    return (await choose(message, [ok, cancel])) === 0
}

export async function showPrompt(message: string, placeholder = ""): Promise<string | null> {
    const elements: IoElements | null = getElements()

    if (elements === null) return null

    const { message: messageElement, input: inputElement, actions: actionsElement }: IoElements = elements

    setHtml(messageElement, message)
    actionsElement.replaceChildren()
    inputElement.hidden = false
    inputElement.placeholder = placeholder
    inputElement.value = ""
    inputElement.focus()
    inputElement.select()

    return new Promise<string>((resolve: (value: string) => void): void => {
        function handleKeyDown(event: KeyboardEvent): void {
            if (event.key !== "Enter") return

            event.preventDefault()
            inputElement.removeEventListener("keydown", handleKeyDown)
            resolve(inputElement.value)
        }

        inputElement.addEventListener("keydown", handleKeyDown)
    })
}

export function redirect(path: "" | "analyze" | "about" | "login" = ""): void {
    globalThis.location.assign(import.meta.env.BASE_URL + path)
}
