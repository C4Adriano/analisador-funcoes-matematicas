import { tr } from "../../Lang/i18n.js"
import { VERSION } from "../../version.js"

export class AppFooter extends HTMLElement {
    public connectedCallback(): void {
        this.innerHTML = `
            <footer>
                <sub>
                    ${tr("commands.title")} — ${VERSION}<br>
                    ${tr("commands.copyright")} © Adriano Lima 2025 — 2026
                </sub>
            </footer>
        `
    }
}

customElements.define("app-footer", AppFooter)
