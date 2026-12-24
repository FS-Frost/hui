// hui-dev: a panel that explains what changes in the page and where an error comes from.
// Only for development. Load it after hui.js and before your app; it needs nothing else.
// With modules, import "./hui-dev.module.js" in the first line of your main file.

/**
 * A line of the code of the app.
 * @typedef {{ name: string, url: string, line: number }} Frame
 */

/**
 * What happened between a change and the update of the page.
 * @typedef {Object} Update
 * @property {{ node: SignalNode, previous: unknown, value: unknown }[]} changes - The signals that changed.
 * @property {Set<Node>} targets - The parts of the page that were updated.
 * @property {number} effectCount - The effects of the app that ran.
 * @property {{ reason: any, scope: Scope }[]} errors - The reason is what the code of the app threw: normally, an Error.
 */

/** @param {{ setInspector: (inspector: Inspector) => void }} hui */
function startHuiDev(hui) {
    const MAX_UPDATES = 50;
    const MAX_VALUE_LENGTH = 60;
    const STORAGE_KEY = "hui-dev";
    const LIBRARY_FILE = /\/hui(-\w+)?(\.module)?\.js(\?|$)/;
    const CORE_FILE = /\/hui(-dev)?(\.module)?\.js(\?|$)/;

    /** @type {WeakMap<SignalNode | Scope, Error>} */
    const createdAt = new WeakMap(); // For each signal, computed or effect, the code that created it
    /** @type {WeakSet<ObserverNode>} */
    const hasRun = new WeakSet();
    /** @type {Map<string, Promise<string[]>>} */
    const sources = new Map(); // The lines of each file, to read the names of the signals
    /** @type {Update | null} */
    let current = null;

    /** @type {any} */ (Error).stackTraceLimit = 50; // The default one, 10, would leave out the component

    // --- Where each thing was created ---

    /**
     * Reads the stack of an error. Chrome writes "at name (url:1:2)", and Firefox and Safari "name@url:1:2".
     * @param {string} [stack]
     * @returns {Frame[]}
     */
    function readFrames(stack = "") {
        return stack.split("\n").flatMap(/** @returns {Frame | Frame[]} */ (text) => {
            const found = text.match(/^\s*(?:at\s+(?:async\s+)?)?(?:(.*?)\s*[(@])?((?:https?|file):.*?):(\d+):\d+\)?\s*$/);
            if (!found) return [];
            const name = (found[1] ?? "").replace(/^(new|Object\.)\s*/, "").replace(/[/<]+$/, "");
            return { name: /^[\w$]+$/.test(name) ? name : "", url: found[2], line: Number(found[3]) };
        });
    }

    const getFrames = (/** @type {SignalNode | Scope} */ node) => readFrames(createdAt.get(node)?.stack);
    const getAppFrames = (/** @type {SignalNode | Scope} */ node) => getFrames(node).filter(({ url }) => !LIBRARY_FILE.test(url));
    const getPlace = (/** @type {Frame} */ { url, line }) => `${url.split("?")[0].split("/").pop()}:${line}`;

    /**
     * Downloads a file, normally from the cache of the browser, to read its lines.
     * @param {string} url
     * @returns {Promise<string[]>}
     */
    function readLines(url) {
        if (!sources.has(url)) {
            const lines = fetch(url).then(response => response.text()).then(text => text.split("\n"), () => /** @type {string[]} */ ([]));
            sources.set(url, lines);
        }
        return sources.get(url);
    }

    /**
     * The name of the variable or field that a line declares: "count" for "const count = signal(0);".
     * @param {Frame} frame
     * @returns {Promise<string>}
     */
    async function readName({ url, line }) {
        const text = (await readLines(url))[line - 1] ?? "";
        const patterns = [
            /(?:const|let|var)\s+([\w$]+)\s*=/,
            /([\w$]+)\s*[:=]\s*[\w$.]+\(/, // A field: { name: signal("") }
            /([\w$]+)\(/ // Without a name, the function that creates it
        ];
        return patterns.map(pattern => text.match(pattern)?.[1]).find(Boolean) ?? "";
    }

    /**
     * Such as "search (users.js:22)", or "users.isLoading (users.js:23)" for the ones inside a resource.
     * @param {SignalNode} node
     * @returns {Promise<string>}
     */
    async function describeSignal(node) {
        const own = getFrames(node).find(({ url }) => !CORE_FILE.test(url));
        const [appFrame] = getAppFrames(node);
        if (!own) return "a signal created before hui-dev.js was loaded";
        if (!appFrame) return `a signal of ${getPlace(own)}`;

        const name = await readName(appFrame) || appFrame.name || "signal";
        const innerName = own === appFrame || LIBRARY_FILE.test(own.url) === false ? "" : await readName(own);
        return `${name}${innerName && `.${innerName}`} (${getPlace(appFrame)})`;
    }

    /**
     * The components that contain something, from the inside out: "userRow (users.js:9) in usersPage (users.js:41)".
     * @param {Scope} scope
     * @returns {string}
     */
    function describeComponents(scope) {
        /** @type {Map<string, string>} */
        const components = new Map();
        for (let owner = scope; owner; owner = owner.owner) {
            for (const frame of getAppFrames(owner)) {
                if (frame.name && !components.has(frame.name)) components.set(frame.name, `${frame.name} (${getPlace(frame)})`);
            }
        }
        return [...components.values()].join(" in ") || "code without a name";
    }

    /**
     * A short text for a value.
     * @param {unknown} value
     * @returns {string}
     */
    function describeValue(value) {
        /** @type {string} */
        let text;
        try {
            if (value instanceof Error) text = `Error: ${value.message}`;
            else if (typeof value === "function" || value instanceof Node) text = Object.prototype.toString.call(value);
            else text = JSON.stringify(value) ?? String(value);
        } catch {
            text = "(a value that cannot be shown)"; // For example, one that contains itself
        }
        return text.length > MAX_VALUE_LENGTH ? `${text.slice(0, MAX_VALUE_LENGTH)}…` : text;
    }

    // --- What the core tells ---

    /** @returns {Update} */
    const getCurrent = () => current ??= { changes: [], targets: new Set(), effectCount: 0, errors: [] };

    hui.setInspector({
        created: (node) => { createdAt.set(node, new Error()); },

        changed: (node, previous, value) => { getCurrent().changes.push({ node, previous, value }); },

        ran: (node) => {
            const isFirstTime = !hasRun.has(node);
            hasRun.add(node);
            if (isFirstTime) return; // Created now, as part of the update of another
            if (node.target) getCurrent().targets.add(node.target);
            else getCurrent().effectCount++;
        },

        failed: (scope, reason) => {
            getCurrent().errors.push({ reason, scope });
            console.info(`hui-dev: the error above happened in ${describeComponents(scope)}`);
            queueMicrotask(finishUpdate); // The first time that something is shown, there is no update to wait for
        },

        flushed: finishUpdate
    });

    /** Closes the current update and adds it to the panel. */
    function finishUpdate() {
        if (!current) return;
        const update = current;
        current = null;
        showUpdate(update);
        if (highlightField.checked && !panel.hidden) highlight(update.targets);
    }

    // --- Panel ---

    // Plain DOM instead of hui, so that the panel does not appear in its own list. The shadow root isolates its styles
    const host = document.createElement("div");
    host.id = "hui-dev";
    const shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = `
        <style>
            :host { all: initial; }
            * { box-sizing: border-box; font: 12px/1.5 ui-monospace, Consolas, monospace; }
            [hidden] { display: none !important; }
            button { cursor: pointer; border: 0; border-radius: 6px; padding: 4px 8px; background: #334155; color: #f1f5f9; }
            #open { position: fixed; right: 12px; bottom: 12px; z-index: 2147483647; background: #4f46e5; }
            #open.failed { background: #be123c; }
            #panel { position: fixed; right: 12px; bottom: 12px; z-index: 2147483647; width: min(460px, calc(100vw - 24px)); height: min(340px, 60vh);
                display: flex; flex-direction: column; border-radius: 10px; background: #0f172a; color: #e2e8f0; box-shadow: 0 8px 30px #0006; }
            header { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 8px 12px; border-bottom: 1px solid #334155; }
            strong { font-weight: 700; margin-right: auto; }
            ol { flex: 1; overflow: auto; margin: 0; padding: 0; list-style: none; }
            li { padding: 6px 12px; border-bottom: 1px solid #1e293b; overflow-wrap: anywhere; }
            li:hover { background: #1e293b; }
            li p { margin: 0; }
            .name { color: #fde047; }
            .parts { color: #94a3b8; }
            .error { color: #fda4af; }
            .box { position: fixed; z-index: 2147483646; pointer-events: none; border: 2px solid #f59e0b; border-radius: 4px; transition: opacity .6s; }
        </style>
        <button id="open" type="button" title="Show what changes in the page">hui</button>
        <section id="panel" aria-label="hui-dev" hidden>
            <header>
                <strong>hui-dev</strong>
                <label><input id="highlight" type="checkbox" checked> Highlight</label>
                <button id="clear" type="button">Clear</button>
                <button id="close" type="button">Close</button>
            </header>
            <ol><li id="empty">Nothing has changed yet. Use the page and each change will appear here.</li></ol>
        </section>`;

    const get = (/** @type {string} */ id) => /** @type {HTMLInputElement} */ (shadow.getElementById(id)); // Only one is a field
    const [panel, openButton, highlightField, empty] = ["panel", "open", "highlight", "empty"].map(get);
    const list = shadow.querySelector("ol");

    /**
     * Opens or closes the panel, and remembers it for this tab.
     * @param {boolean} isOpen
     */
    function setOpen(isOpen) {
        panel.hidden = !isOpen;
        openButton.hidden = isOpen;
        openButton.classList.remove("failed");
        try {
            sessionStorage.setItem(STORAGE_KEY, isOpen ? "open" : "closed");
        } catch {
            // Without storage, it starts closed after reloading
        }
    }

    openButton.addEventListener("click", () => setOpen(true));
    get("close").addEventListener("click", () => setOpen(false));
    get("clear").addEventListener("click", () => list.replaceChildren(empty));

    /**
     * Adds a line of text to an update, and returns it.
     * @param {HTMLElement} item
     * @param {string} className
     * @param {string} text
     */
    function addLine(item, className, text) {
        const line = document.createElement("p");
        line.className = className;
        line.textContent = text;
        item.append(line);
        return line;
    }

    /**
     * Adds an update to the panel. The names arrive later, because they are read from the files.
     * @param {Update} update
     */
    function showUpdate({ changes, targets, effectCount, errors }) {
        if (changes.length + targets.size + effectCount + errors.length === 0) return;

        const item = document.createElement("li");
        for (const { node, previous, value } of changes) {
            const values = `${describeValue(previous)} → ${describeValue(value)}`;
            const line = addLine(item, "name", values);
            describeSignal(node).then(name => { line.textContent = `${name}: ${values}`; });
        }
        const parts = `${targets.size} ${targets.size === 1 ? "part" : "parts"} updated`;
        addLine(item, "parts", effectCount > 0 ? `${parts}, and ${effectCount} effect()` : parts);
        for (const { reason, scope } of errors) {
            addLine(item, "error", `${reason?.message ?? reason}, in ${describeComponents(scope)}`);
            openButton.classList.add("failed");
        }
        item.addEventListener("mouseenter", () => highlight(targets));

        empty.remove();
        list.prepend(item);
        while (list.children.length > MAX_UPDATES) list.lastElementChild.remove();
    }

    /**
     * Draws a box over each updated part for a moment, without touching the elements of the app.
     * @param {Set<Node>} targets
     */
    function highlight(targets) {
        shadow.querySelectorAll(".box").forEach(box => box.remove());
        for (const target of targets) {
            if (!target.isConnected) continue;

            // The mark of a dynamic content is a comment, just before it
            const isElement = target instanceof Element;
            const element = isElement ? target : target.nextSibling instanceof Element ? target.nextSibling : target.parentElement;
            const { left, top, width, height } = element.getBoundingClientRect();
            if (width === 0 || height === 0) continue;

            const box = document.createElement("div");
            box.className = "box";
            Object.assign(box.style, { left: `${left - 2}px`, top: `${top - 2}px`, width: `${width + 4}px`, height: `${height + 4}px` });
            shadow.append(box);
            setTimeout(() => { box.style.opacity = "0"; }, 300);
            setTimeout(() => box.remove(), 1000);
        }
    }

    try {
        setOpen(sessionStorage.getItem(STORAGE_KEY) === "open");
    } catch {
        setOpen(false);
    }
    if (document.body) document.body.append(host);
    else document.addEventListener("DOMContentLoaded", () => document.body.append(host));
}

if (!globalThis.hui) throw new Error("hui: load hui.js before hui-dev.js");
if (!document.getElementById("hui-dev")) startHuiDev(globalThis.hui);
