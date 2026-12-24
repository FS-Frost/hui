import { clearCache } from "../../src/hui-data.module.js";
import { computed, signal } from "../../src/hui.module.js";

const STORAGE_KEY = "hui_backoffice_session";

// A real app would keep the session in a cookie of the server
function readSession() {
    try {
        return JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    } catch {
        return null;
    }
}

export const session = signal(readSession());
export const canEdit = computed(() => session()?.role === "admin");

export function logIn(account) {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(account));
    session.set(account);
}

export function logOut() {
    sessionStorage.removeItem(STORAGE_KEY);
    clearCache(); // The next user must not see data of this one
    session.set(null);
}
