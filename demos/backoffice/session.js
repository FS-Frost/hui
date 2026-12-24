import { clearCache, storedSignal } from "../../src/hui-data.module.js";
import { computed, signal } from "../../src/hui.module.js";
import { startSession } from "./api.js";

// It lasts until the tab is closed. A real app would keep the session in a cookie of the server
export const session = storedSignal("hui_backoffice_session", null, { storage: sessionStorage });
export const logInMessage = signal(""); // Why the user has to log in again
export const canEdit = computed(() => session()?.role === "admin");

export function logIn(account) {
    startSession();
    logInMessage.set("");
    session.set(account);
}

export function logOut(message = "") {
    logInMessage.set(message);
    clearCache(); // The next user must not see data of this one
    session.set(null);
}
