import { tr } from "../../Lang/i18n.js"
import { TranslatedElement } from "./TranslatedElement.js"

export class AppNav extends TranslatedElement {
    public static override readonly observedAttributes: readonly string[] = ["current-route", "lang"]

    public override connectedCallback(): void {
        super.connectedCallback()
        this.addEventListener("click", this)
    }

    public disconnectedCallback(): void {
        this.removeEventListener("click", this)
    }

    public handleEvent(event: MouseEvent): void {
        const { target } = event

        if (!(target instanceof HTMLAnchorElement) || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return

        event.preventDefault()
        this.dispatchEvent(new CustomEvent("navigate", { bubbles: true, detail: target.dataset["route"] }))
    }

    protected override render(): void {
        const focused = this.querySelector<HTMLAnchorElement>("a:focus")?.dataset["route"]

        this.innerHTML = `
            <nav>
                ${this.createItem("/", "main.start")}
                ${this.createItem("/login", "auth.signIn")}
                ${this.createItem("/analyzer", "ui.analyzer")}
                ${this.createItem("/about", "commands.shortAbout")}
            </nav>
        `

        if (focused != null) this.querySelector<HTMLAnchorElement>(`a[data-route="${focused}"]`)?.focus()
    }

    private createItem(route: string, key: KeysWithoutParameters): string {
        const current = route === this.getAttribute("current-route") ? 'aria-current="page"' : ""

        return `<a ${current} data-route="${route}" href="${import.meta.env.BASE_URL}${route.slice(1)}">${tr(key)}</a>`
    }
}

customElements.define("app-nav", AppNav)
