export type FooterOption = readonly [key: number, label: string]

function item([key, label]: FooterOption): string {
    return `<li><kbd>${key}</kbd> ${label}</li>`
}

export function menuText(title: string, details: string, options: readonly string[], footer: readonly FooterOption[]): string {
    return `<h3>${title}</h3>${details}<ul>${options.map((label, index) => item([index + 1, label])).join("")}</ul>${footer.length > 0 ? `<menu>${footer.map(item).join("")}</menu>` : ""}`
}
