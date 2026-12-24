import { clearCache, storedSignal } from "../../src/hui-data.module.js";
import { computed } from "../../src/hui.module.js";

// It lasts until the tab is closed. A real app would keep the session in a cookie of the server
export const session = storedSignal("hui_backoffice_session", null, { storage: sessionStorage });
export const canEdit = computed(() => session()?.role === "admin");

export function logIn(account) {
    session.set(account);
}

export function logOut() {
    clearCache(); // The next user must not see data of this one
    session.set(null);
}
