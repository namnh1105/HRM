/**
 * Extracts the backend error message from an RTK Query / fetch error object,
 * falling back to a generic message if none is provided.
 */
export function getApiErrorMessage(err: unknown, fallback = 'Thao tác thất bại'): string {
    if (typeof err === 'object' && err !== null) {
        const data = (err as { data?: { message?: unknown } }).data;
        if (typeof data?.message === 'string' && data.message.trim()) {
            return data.message;
        }
        const msg = (err as { message?: unknown }).message;
        if (typeof msg === 'string' && msg.trim()) {
            return msg;
        }
    }
    return fallback;
}

