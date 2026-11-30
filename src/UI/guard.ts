import { type Severity, showLog } from "./io.js"

export type Check = readonly [passed: boolean, message: string, severity?: Severity]

const CONSOLE_METHODS: Record<Severity, "error" | "warn" | "info"> = { error: "error", warning: "warn", info: "info" }

export function report(severity: Severity, origin: string, message: string): void {
    showLog(severity, `[${origin}] ${message}`)
    console[CONSOLE_METHODS[severity]](origin, message)
}

export function willGuard(origin: string, ...checks: Check[]): boolean {
    let isValid = true

    for (const [passed, message, severity = "error"] of checks) {
        if (passed) continue

        report(severity, origin, message)

        if (severity === "error") isValid = false
    }

    return isValid
}
