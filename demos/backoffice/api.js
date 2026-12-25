// A simulated API: it takes a while to answer and sometimes fails, to show how each screen handles it.
// The changes last until the page is loaded again. In a real app, send() would call fetch().
const DELAY = 400; // Milliseconds
const FAILURE_RATE = 0.3;
const PAGE_SIZE = 100;
class UnavailableError extends Error {}
class SessionError extends Error {}
let hasSessionEnded = false;

// Trying again may help if the server did not answer, but not if a user does not exist
export function isTemporary(error) {
    return error instanceof UnavailableError || error.name === "TimeoutError";
}

export function isSessionError(error) {
    return error instanceof SessionError;
}

// Only for the demo: the next request fails, as if the session had ended in the server
export function endSession() {
    hasSessionEnded = true;
}

export function startSession() {
    hasSessionEnded = false;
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

let notes = [
    { id: 1, userId: 5, text: "Prefers to be contacted by email." },
    { id: 2, userId: 5, text: "Back from vacation in March." }
];

export const PRODUCTS = [
    { name: "Notebook", price: 4.5, stock: 120 },
    { name: "Pen", price: 1.2, stock: 300 },
    { name: "Backpack", price: 39, stock: 3 }
];

let orders = [
    { id: 2, client: "Library of Ovalle", delivery: "home", address: { street: "Victoria 120", city: "Ovalle" }, lines: [{ product: "Notebook", amount: 40 }, { product: "Pen", amount: 40 }], total: 228 },
    { id: 1, client: "Elena Vidal", delivery: "pickup", address: { street: "", city: "" }, lines: [{ product: "Backpack", amount: 1 }], total: 39 }
];

const ACTIONS = ["logged in", "changed their password", "downloaded a report", "updated their profile", "logged out"];
const MINUTE = 60_000;

// From the newest to the oldest
const activity = Array.from({ length: 5000 }, (_, index) => ({
    id: 5000 - index,
    date: new Date(Date.UTC(2026, 0, 31, 18) - index * 7 * MINUTE).toISOString(),
    person: users[index * 5 % users.length].name,
    action: ACTIONS[index * 3 % ACTIONS.length]
}));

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
    if (hasSessionEnded) throw new SessionError("Your session has ended.");
    if (Math.random() < FAILURE_RATE) throw new UnavailableError("The server did not answer. Try again.");
    return structuredClone(getResult());
}

// With no roles, users of any role
export function searchUsers({ text, roles }, abortSignal) {
    const query = text.trim().toLowerCase();
    return send(() => users.filter(({ name, mail, role }) =>
        `${name} ${mail}`.toLowerCase().includes(query) && (roles.length === 0 || roles.includes(role))
    ), abortSignal);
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
        if (isMailTaken) {
            // The form shows each message next to its field
            throw Object.assign(new Error("The data was rejected."), { fields: { mail: "Another user has this email." } });
        }

        const saved = { ...user, id: user.id ?? Math.max(...users.map(({ id }) => id)) + 1 };
        users = user.id ? users.map(other => other.id === user.id ? saved : other) : [...users, saved];
        return saved;
    });
}

// Returns the message to show, or null if the email is free
export function checkMail(mail, abortSignal) {
    return send(() => users.some(user => user.mail === mail) ? "Another user has this email." : null, abortSignal);
}

export function getOrders(abortSignal) {
    return send(() => orders, abortSignal);
}

// Rejects the lines without enough stock. With fetch(), the document would be sent in a FormData
export function saveOrder(order) {
    return send(() => {
        const findProduct = ({ product }) => PRODUCTS.find(({ name }) => name === product);
        const lines = order.lines.map(line => line.amount > findProduct(line).stock ? { amount: `Only ${findProduct(line).stock} left` } : null);
        if (lines.some(Boolean)) throw Object.assign(new Error("There is not enough stock."), { fields: { lines } });

        const total = order.lines.reduce((sum, line) => sum + line.amount * findProduct(line).price, 0);
        const saved = { ...order, id: Math.max(...orders.map(({ id }) => id)) + 1, total };
        orders = [saved, ...orders];
        return saved;
    });
}

export function getNotes(userId, abortSignal) {
    return send(() => notes.filter(note => String(note.userId) === userId), abortSignal);
}

export function addNote(userId, text) {
    return send(() => {
        const note = { id: Math.max(0, ...notes.map(({ id }) => id)) + 1, userId: Number(userId), text };
        notes = [...notes, note];
        return note;
    });
}

export function deleteNote(id) {
    return send(() => {
        notes = notes.filter(note => note.id !== id);
        return id;
    });
}

// Returns a page of entries. "next" is the ID to continue from, so new entries do not repeat or skip others
export function getActivity(text, lastId = Infinity, abortSignal) {
    const query = text.trim().toLowerCase();
    return send(() => {
        const found = activity.filter(({ id, person, action }) => id < lastId && `${person} ${action}`.toLowerCase().includes(query));
        const items = found.slice(0, PAGE_SIZE);
        return { items, next: found.length > PAGE_SIZE ? items.at(-1).id : null };
    }, abortSignal);
}
