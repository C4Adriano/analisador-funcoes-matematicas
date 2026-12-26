import { AUTHOR, COPYRIGHT_PERIOD } from "../../Base/project.js"
import { tr } from "../../Lang/i18n.js"
import { VERSION } from "../../version.js"
import { TranslatedElement } from "./TranslatedElement.js"

export class AppFooter extends TranslatedElement {
    protected override render(): void {
        this.innerHTML = `
            <footer>
                <p>${tr("banner.title", { version: VERSION })}</p>
                <p>${tr("banner.copyright", { author: AUTHOR, period: COPYRIGHT_PERIOD, rights: tr("commands.copyright") })}</p>
            </footer>
        `
    }
}

customElements.define("app-footer", AppFooter)
