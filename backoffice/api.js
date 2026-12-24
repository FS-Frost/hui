// A simulated API: it takes a while to answer and sometimes fails, so each request is tried up to three times.
// The changes last until the page is loaded again. In a real app, sendOnce() would call fetch().
import { signal } from "../hui.module.js";

const DELAY = 400; // Milliseconds
const FAILURE_RATE = 0.3;
const MAX_ATTEMPTS = 3;
const RETRY_DELAY = 500; // It grows with each attempt, to give the server time to recover

class UnavailableError extends Error {}

const retryingRequests = signal(0);
export const isRetrying = () => retryingRequests() > 0;

let users = [
    { id: 1, name: "Ana Torres", mail: "ana.torres@example.com", role: "Developer" },
    { id: 2, name: "Bruno Díaz", mail: "bruno.diaz@example.com", role: "Designer" },
    { id: 3, name: "Carla Soto", mail: "carla.soto@example.com", role: "Manager" },
    { id: 4, name: "Diego Rojas", mail: "diego.rojas@example.com", role: "Developer" },
    { id: 5, name: "Elena Vidal", mail: "elena.vidal@example.com", role: "Manager" },
    { id: 6, name: "Felipe Mora", mail: "felipe.mora@example.com", role: "Designer" },
    { id: 7, name: "Gabriela Luna", mail: "gabriela.luna@example.com", role: "Developer" },
    { id: 8, name: "Hugo Reyes", mail: "hugo.reyes@example.com", role: "Support" }
];

export const ROLES = ["Designer", "Developer", "Manager", "Support"];

// Like fetch(), it stops when the request is cancelled
function wait(time, abortSignal) {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(resolve, time);
        abortSignal?.addEventListener("abort", () => {
            clearTimeout(timer);
            reject(abortSignal.reason);
        });
    });
}

async function sendOnce(getResult, abortSignal) {
    await wait(DELAY, abortSignal);
    if (Math.random() < FAILURE_RATE) throw new UnavailableError("The server did not answer.");
    return structuredClone(getResult());
}

// Only tries again if the server did not process the request: a repeated email would fail every time,
// and repeating a request that was processed could save it twice
async function send(getResult, abortSignal) {
    for (let attempt = 1; ; attempt++) {
        try {
            return await sendOnce(getResult, abortSignal);
        } catch (error) {
            if (!(error instanceof UnavailableError) || attempt === MAX_ATTEMPTS) throw error;
        }

        retryingRequests.update(count => count + 1);
        try {
            await wait(RETRY_DELAY * attempt, abortSignal);
        } finally {
            retryingRequests.update(count => count - 1);
        }
    }
}

export function searchUsers(text, abortSignal) {
    const query = text.trim().toLowerCase();
    return send(() => users.filter(({ name, mail }) => `${name} ${mail}`.toLowerCase().includes(query)), abortSignal);
}

export function getUser(id, abortSignal) {
    return send(() => {
        const user = users.find(user => String(user.id) === id);
        if (!user) throw new Error(`There is no user ${id}.`);
        return user;
    }, abortSignal);
}

// Creates the user if it has no ID
export function saveUser(user) {
    return send(() => {
        const isMailTaken = users.some(other => other.id !== user.id && other.mail === user.mail);
        if (isMailTaken) throw new Error("Another user has this email.");

        const saved = { ...user, id: user.id ?? Math.max(...users.map(({ id }) => id)) + 1 };
        users = user.id ? users.map(other => other.id === user.id ? saved : other) : [...users, saved];
        return saved;
    });
}
