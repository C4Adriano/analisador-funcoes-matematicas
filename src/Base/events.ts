const listeners = new Set<() => void>()

export function onChange(listener: () => void): () => void {
    listeners.add(listener)

    return (): void => {
        listeners.delete(listener)
    }
}

export function emitChange(): void {
    for (const listener of listeners) listener()
}
