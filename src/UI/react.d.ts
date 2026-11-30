import "react"

declare module "react" {
    namespace JSX {
        interface IntrinsicElements {
            // Custom element tag names use kebab-case.
            // eslint-disable-next-line @typescript-eslint/naming-convention
            "app-header": DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement>
            // eslint-disable-next-line @typescript-eslint/naming-convention
            "app-nav": DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement>
            // eslint-disable-next-line @typescript-eslint/naming-convention
            "app-footer": DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement>
        }
    }
}
