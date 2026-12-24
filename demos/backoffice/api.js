// A simulated API: it takes a while to answer and sometimes fails, to show how each screen handles it.
// The changes last until the page is loaded again. In a real app, send() would call fetch().
const DELAY = 400; // Milliseconds
const FAILURE_RATE = 0.3;
class UnavailableError extends Error {}

// Trying again may help if the server did not answer, but not if a user does not exist
export function isTemporary(error) {
    return error instanceof UnavailableError;
}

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

async function send(getResult, abortSignal) {
    await wait(DELAY, abortSignal);
    if (Math.random() < FAILURE_RATE) throw new UnavailableError("The server did not answer. Try again.");
    return structuredClone(getResult());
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
