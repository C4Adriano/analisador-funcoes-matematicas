export class AppNav extends HTMLElement {
    public static readonly observedAttributes = ["current-route"]

    public connectedCallback(): void {
        this.render()
        this.addEventListener("click", this.handleClick)
    }

    public disconnectedCallback(): void {
        this.removeEventListener("click", this.handleClick)
    }

    public attributeChangedCallback(): void {
        if (this.isConnected) {
            this.render()
        }
    }

    private render(): void {
        const currentRoute = this.getAttribute("current-route")

        this.innerHTML = `
            <nav>
                ${this.createItem("/", "Início", currentRoute)}
                ${this.createItem("/login", "Login", currentRoute)}
                ${this.createItem("/analyzer", "Analisador", currentRoute)}
                ${this.createItem("/about", "Sobre", currentRoute)}
            </nav>
        `
    }

    private createItem(route: string, text: string, currentRoute: string | null): string {
        return route === currentRoute ? `<span>${text}</span>` : `<a href="${route}" data-route="${route}">${text}</a>`
    }

    private readonly handleClick = (event: MouseEvent): void => {
        const { target } = event

        if (!(target instanceof HTMLAnchorElement)) return

        const { route } = target.dataset
        if (route == null) return

        event.preventDefault()

        this.dispatchEvent(new CustomEvent("navigate", { bubbles: true, detail: { route } }))
    }
}

customElements.define("app-nav", AppNav)
