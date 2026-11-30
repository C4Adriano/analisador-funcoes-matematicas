export class AppHeader extends HTMLElement {
    public connectedCallback(): void {
        this.innerHTML = `
            <header>
                <h1>Analisador de Funções Matemáticas</h1>
            </header>
        `
    }
}

customElements.define("app-header", AppHeader)
