export function success<T>(value: T): Result<T> {
    return { ok: true, value }
}

export function failure<T>(code: ErrorCode, message: string): Result<T> {
    return { ok: false, error: { code, message } }
}
