import { tr } from "../../Lang/i18n.js"
import { TranslatedElement } from "./TranslatedElement.js"

export class AppHeader extends TranslatedElement {
    protected override render(): void {
        this.innerHTML = `
            <header>
                <h1>${tr("commands.title")}</h1>
            </header>
        `
    }
}

customElements.define("app-header", AppHeader)
