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
    ALLOWED_TAGS: (keyof HTMLElementTagNameMap)[] = ["b", "br", "code", "em", "hr", "h1", "h2", "h3", "h4", "h5", "h6", "i", "kbd", "li", "menu", "ol", "p", "q", "small", "span", "strong", "sub", "sup", "ul", "var"],
    ALLOWED_ATTR: string[] = ["class"],
    ARROW_STEPS: Readonly<Partial<Record<string, number>>> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }

function getElements(): IoElements | null {
    const message: Element | null = document.querySelector("#io-message"),
        input: Element | null = document.querySelector("#io-input"),
        actions: Element | null = document.querySelector("#io-actions")

    return !(message instanceof HTMLElement) || !(input instanceof HTMLInputElement) || !(actions instanceof HTMLElement) ? null : { message, input, actions }
}

function setHtml(element: HTMLElement, html: string): void {
    element.innerHTML = DOMPurify.sanitize(html.replaceAll(/\r?\n/gv, "<br>"), { ALLOWED_TAGS, ALLOWED_ATTR })
}

function createButton(label: string): HTMLButtonElement {
    const button: HTMLButtonElement = document.createElement("button")

    button.type = "button"
    button.textContent = label

    return button
}

function keyOf(option: HTMLLIElement): string {
    return option.firstChild?.textContent ?? ""
}

async function choose(html: string, labels: string[]): Promise<number> {
    const elements: IoElements | null = getElements()

    if (elements == null) return -1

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

            const step = event.key === "ArrowRight" ? 1 : -1,
                active: Element | null = document.activeElement,
                activeIndex = active instanceof HTMLButtonElement ? buttons.indexOf(active) : -1,
                current = activeIndex === -1 ? (step === 1 ? 0 : buttons.length - 1) : activeIndex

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
    const elements = getElements()

    if (elements == null) return null

    const { message: messageElement, input: inputElement, actions: actionsElement } = elements

    setHtml(messageElement, message)
    actionsElement.replaceChildren()

    const options = [...messageElement.querySelectorAll("li")].filter(item => item.firstChild?.nodeName === "KBD" && /^\d$/v.test(keyOf(item)))
    let selected = 0

    function select(index: number): void {
        selected = (index + options.length) % options.length

        for (const [position, option] of options.entries()) option.dataset["selected"] = String(position === selected)
    }

    inputElement.hidden = options.length > 0
    inputElement.placeholder = placeholder
    inputElement.value = ""

    if (options.length > 0) select(0)
    else inputElement.focus()

    return new Promise<string>(resolve => {
        function finish(value: string): void {
            document.removeEventListener("keydown", handleKeyDown)
            resolve(value)
        }

        function handleKeyDown(event: KeyboardEvent): void {
            const { key, target } = event,
                element = target instanceof Element && target !== inputElement ? target : null

            if (!inputElement.isConnected || event.altKey || event.ctrlKey || event.metaKey || element?.closest("input, select, textarea") != null) return
            if (key === "Enter" && (event.repeat || element?.closest("a, button") != null)) return

            if (inputElement.hidden === true && key === "/") {
                event.preventDefault()
                inputElement.hidden = false
                inputElement.value = key
                inputElement.focus()
                return
            }

            if (key === "Escape" && inputElement.hidden === false && options.length > 0) {
                event.preventDefault()
                inputElement.value = ""
                inputElement.hidden = true
                return
            }

            if (inputElement.value === "" && options.length > 0) {
                const step = ARROW_STEPS[key],
                    wanted = key === "Escape" ? "0" : key,
                    match = key === "Enter" ? options[selected] : options.find(option => keyOf(option) === wanted)

                if (step != null) {
                    event.preventDefault()
                    select(selected + step)
                    return
                }

                if (match != null) {
                    event.preventDefault()
                    finish(keyOf(match))
                    return
                }
            }

            if (key === "Enter") {
                event.preventDefault()
                finish(inputElement.value)
            } else if (key.length === 1 && inputElement.hidden === false) inputElement.focus()
        }

        for (const option of options) {
            option.addEventListener("click", (): void => {
                finish(keyOf(option))
            })
        }

        document.addEventListener("keydown", handleKeyDown)
    })
}

export function redirect(path: "" | "analyze" | "about" | "login" = ""): void {
    globalThis.location.assign(import.meta.env.BASE_URL + path)
}
