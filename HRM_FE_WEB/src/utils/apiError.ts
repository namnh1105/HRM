function normalizeApiErrorMessage(message: string): string {
    if (/(Role|Permission) with code .* already exists/i.test(message)) {
        return 'Mã code đã tồn tại trong hệ thống';
    }
    return message;
}

/**
 * Extracts the backend error message from an RTK Query / fetch error object,
 * falling back to a generic message if none is provided.
 */
export function getApiErrorMessage(err: unknown, fallback = 'Thao tác thất bại'): string {
    if (typeof err === 'object' && err !== null) {
        const data = (err as { data?: { message?: unknown } }).data;
        if (typeof data?.message === 'string' && data.message.trim()) {
            return normalizeApiErrorMessage(data.message);
        }
        const msg = (err as { message?: unknown }).message;
        if (typeof msg === 'string' && msg.trim()) {
            return normalizeApiErrorMessage(msg);
        }
    }
    return fallback;
}

