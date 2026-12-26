export abstract class TranslatedElement extends HTMLElement {
    public static readonly observedAttributes: readonly string[] = ["lang"]

    public connectedCallback(): void {
        this.render()
    }

    public attributeChangedCallback(): void {
        if (this.isConnected) this.render()
    }

    protected abstract render(): void
}
