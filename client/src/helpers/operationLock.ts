// Operation Lock: a client-side "friction" feature that requires a separate
// password (distinct from the login password) before modifying filter lists,
// custom rules, or blocked services.
//
// NOTE: This is a UI-only deterrent, not a real security boundary. Anyone with
// direct access to the AdGuard Home HTTP API can bypass it. The password hash is
// stored in localStorage using SHA-256 via the Web Crypto API. SHA-256 here is
// not intended to resist offline brute-force; it only avoids storing the
// plaintext PIN in the browser.

export const OPERATION_LOCK_STORAGE_KEY = 'agh_operation_lock';
export const OPERATION_LOCK_TTL_MS = 10 * 60 * 1000; // 10 minutes

export type OperationLockStoredState = {
    enabled: boolean;
    passwordHash: string;
};

/**
 * Hash a password with SHA-256 via the Web Crypto API.
 *
 * Returns a hex-encoded digest. crypto.subtle is only available in secure
 * contexts (https or localhost). For installations accessed over plain http
 * by IP on a LAN, this will throw and the caller should surface a clear error.
 */
export const hashPassword = async (password: string): Promise<string> => {
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const digestBuffer = await crypto.subtle.digest('SHA-256', data);
    const bytes = new Uint8Array(digestBuffer);
    return Array.from(bytes)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
};

/**
 * Verify a password against the stored hash. This is a UI-only deterrent, so a
 * plain comparison is acceptable; it is not intended to resist timing attacks.
 */
export const verifyPassword = async (password: string, hash: string): Promise<boolean> => {
    const candidate = await hashPassword(password);
    return candidate === hash;
};

export const loadStoredState = (): OperationLockStoredState | null => {
    try {
        const raw = localStorage.getItem(OPERATION_LOCK_STORAGE_KEY);
        if (!raw) {
            return null;
        }
        const parsed = JSON.parse(raw) as OperationLockStoredState;
        if (
            typeof parsed?.enabled === 'boolean' &&
            typeof parsed?.passwordHash === 'string' &&
            parsed.passwordHash.length > 0
        ) {
            return parsed;
        }
        return null;
    } catch {
        return null;
    }
};

export const saveStoredState = (state: OperationLockStoredState): void => {
    try {
        localStorage.setItem(OPERATION_LOCK_STORAGE_KEY, JSON.stringify(state));
    } catch {
        // Ignore quota / privacy-mode write failures; the lock simply won't
        // persist across reloads.
    }
};

export const clearStoredState = (): void => {
    try {
        localStorage.removeItem(OPERATION_LOCK_STORAGE_KEY);
    } catch {
        // Ignore.
    }
};

export const isCryptoAvailable = (): boolean =>
    typeof crypto !== 'undefined' &&
    typeof crypto.subtle !== 'undefined' &&
    typeof crypto.subtle.digest === 'function';
