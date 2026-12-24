// hui-dev: a panel that explains what changes in the page, what each part reads, and where an error comes from.
// Only for development. Load it after hui.js and before your app; it needs nothing else.
// With modules, import "./hui-dev.module.js" in the first line of your main file.
// It only shows what happens: it never changes how the app behaves.

/**
 * A line of the code of the app.
 * @typedef {{ name: string, url: string, line: number }} Frame
 */

/**
 * What happened between a change and the update of the page.
 * @typedef {Object} Update
 * @property {{ node: SignalNode, previous: unknown, value: unknown }[]} changes - The signals that changed.
 * @property {Map<Node, ObserverNode>} targets - The parts of the page that were updated, and what updated them.
 * @property {number} effectCount - The effects of the app that ran.
 * @property {{ reason: any, scope: Scope }[]} errors - The reason is what the code of the app threw: normally, an Error.
 */

/**
 * The name of a signal.
 * @typedef {Object} SignalName
 * @property {string} text - Such as "search (users.js:22)".
 * @property {boolean} isInternal - hui uses it to work, and its changes are hidden by default.
 */

/** @typedef {"changes" | "requests" | "warnings"} TabName */

/**
 * What the panel remembers while the tab of the browser is open.
 * @typedef {Object} PanelSettings
 * @property {{ left: number, top: number, width: number, height: number } | null} box - Null until it is moved or resized.
 * @property {TabName} tab
 * @property {string} filter
 * @property {boolean} showsInternal
 * @property {boolean} highlights
 */

/** @param {{ setInspector: (inspector: Inspector) => void }} hui */
function startHuiDev(hui) {
    const MAX_ENTRIES = 50; // Of each kind
    const MAX_VALUE_LENGTH = 60;
    const MAX_FULL_LENGTH = 20000;
    const MAX_DIFFERENCES = 5;
    const MAX_COMPARISONS = 20000; // Comparing more would freeze the page
    const MAX_NAMED_PARTS = 200; // Naming a part is slow, and an update can have thousands
    const MAX_BOXES = 200;
    const MAX_READ_DEPTH = 4;
    const MIN_SIZE = { width: 300, height: 180 };
    const KEY_STEP = 20; // Pixels that an arrow key moves the panel
    const NARROW_SCREEN = window.matchMedia("(max-width: 640px)");
    const OPEN_KEY = "hui-dev";
    const SETTINGS_KEY = "hui-dev-panel";
    const LIBRARY_FILE = /\/hui(-\w+)?(\.module)?(\.min)?\.js(\?|$)/;
    const CORE_FILE = /\/hui(-dev|-core)?(\.module)?(\.min)?\.js(\?|$)/;
    const DATA_FILE = /\/hui-data\.js(\?|$)/;

    // Signals inside hui-data.js. The first ones are what the app created, so they take its name: "users", not "users.shownData"
    const MAIN_NAMES = ["shownData", "items", "value", "computed"];
    const DATA_NAMES = [...MAIN_NAMES, "data", "result", "others", "previews"];

    /** @type {WeakMap<object, Error>} */
    const createdAt = new WeakMap(); // For each signal, computed, effect or source of requests, the code that created it
    /** @type {WeakMap<object, Frame[]>} */
    const readFramesOf = new WeakMap(); // Reading a stack is slow
    /** @type {WeakMap<object, Promise<SignalName>>} */
    const signalNames = new WeakMap();
    /** @type {WeakMap<object, ObserverNode>} */
    const listOfRow = new WeakMap(); // For the signal of each row, the effect of its each()
    /** @type {WeakMap<Node, Set<ObserverNode>>} */
    const effectsOf = new WeakMap(); // What keeps each node of the page up to date
    /** @type {WeakMap<ObserverNode, number>} */
    const runCounts = new WeakMap();
    /** @type {Map<string, Promise<string[]>>} */
    const sources = new Map(); // The lines of each file, to read the names of the signals
    /** @type {Update | null} */
    let current = null;
    /** @type {number | null} */
    let flushStart = null;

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

    /**
     * The code that was running when something was created.
     * @param {object} node
     * @returns {Frame[]}
     */
    function getFrames(node) {
        const frames = readFramesOf.get(node) ?? readFrames(createdAt.get(node)?.stack);
        readFramesOf.set(node, frames);
        return frames;
    }

    const isAppFrame = (/** @type {Frame} */ { url }) => !LIBRARY_FILE.test(url);
    const getAppFrames = (/** @type {object} */ node) => getFrames(node).filter(isAppFrame);
    const getPlace = (/** @type {Frame} */ { url, line }) => `${url.split("?")[0].split("/").pop()}:${line}`;

    /**
     * Downloads a file, normally from the cache of the browser, to read its lines.
     * @param {string} url
     * @returns {Promise<string[]>}
     */
    function readLines(url) {
        const lines = sources.get(url)
            ?? fetch(url).then(response => response.text()).then(text => text.split("\n"), () => /** @type {string[]} */ ([]));
        sources.set(url, lines);
        return lines;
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
     * The name that the app gives to something: "users (users.js:23)".
     * @param {object} node
     * @returns {Promise<string>}
     */
    async function describeCreator(node) {
        const [frame] = getAppFrames(node);
        if (!frame) return "code without a name";
        return `${await readName(frame) || frame.name || "code without a name"} (${getPlace(frame)})`;
    }

    /**
     * Finds the name of a signal, only once.
     * @param {object} node
     * @returns {Promise<SignalName>}
     */
    function nameSignal(node) {
        const name = signalNames.get(node) ?? findSignalName(node);
        signalNames.set(node, name);
        return name;
    }

    /**
     * Such as "search (users.js:22)", or "users.isLoading (users.js:23)" for the ones inside a resource.
     * @param {object} node
     * @returns {Promise<SignalName>}
     */
    async function findSignalName(node) {
        const list = listOfRow.get(node);
        if (list) {
            const names = await Promise.all([...list.sources].map(nameSignal));
            return { text: `an item of ${names.map(({ text }) => text).join(" and ") || "a list"}`, isInternal: false };
        }

        const own = getFrames(node).find(({ url }) => !CORE_FILE.test(url));
        const [appFrame] = getAppFrames(node);
        if (!own) return { text: createdAt.has(node) ? "a signal without a known file" : "a signal created before hui-dev.js was loaded", isInternal: false };

        const isOfLibrary = !isAppFrame(own);
        const innerName = isOfLibrary ? await readName(own) : "";
        const isInternal = isOfLibrary && !(DATA_FILE.test(own.url) && (innerName === "" || DATA_NAMES.includes(innerName)));
        if (!appFrame) return { text: `${innerName || "a signal"} of ${getPlace(own)}`, isInternal };

        const name = await readName(appFrame) || appFrame.name || "signal";
        const field = innerName === "" || MAIN_NAMES.includes(innerName) ? "" : `.${innerName}`;
        return { text: `${name}${field} (${getPlace(appFrame)})`, isInternal };
    }

    /**
     * The components that contain something, from the inside out.
     * @param {Scope} scope
     * @returns {Frame[]}
     */
    function getComponents(scope) {
        /** @type {Map<string, Frame>} */
        const components = new Map();
        for (let owner = /** @type {Scope | null} */ (scope); owner; owner = owner.owner) {
            for (const frame of getAppFrames(owner)) {
                if (frame.name && !components.has(frame.name)) components.set(frame.name, frame);
            }
        }
        return [...components.values()];
    }

    /**
     * Such as "userRow (users.js:9) in usersPage (users.js:41)".
     * @param {Scope} scope
     * @returns {string}
     */
    function describeComponents(scope) {
        return getComponents(scope).map(frame => `${frame.name} (${getPlace(frame)})`).join(" in ") || "code without a name";
    }

    /**
     * The name of the closest component, or its line if it has none.
     * @param {Scope} scope
     * @returns {string}
     */
    function nameComponent(scope) {
        for (let owner = /** @type {Scope | null} */ (scope); owner; owner = owner.owner) {
            const named = getAppFrames(owner).find(({ name }) => name !== "");
            if (named) return named.name;
        }
        const [frame] = getAppFrames(scope);
        return frame ? getPlace(frame) : "code without a name";
    }

    // --- Values ---

    /**
     * Writes a value as text.
     * @param {unknown} value
     * @param {number} [maxLength]
     * @param {number} [indent] - Spaces, to write each field in a line.
     * @returns {string}
     */
    function describeValue(value, maxLength = MAX_VALUE_LENGTH, indent = 0) {
        /** @type {string} */
        let text;
        try {
            if (value instanceof Error) text = `Error: ${value.message}`;
            else if (typeof value === "function" || value instanceof Node) text = Object.prototype.toString.call(value);
            else text = JSON.stringify(value, null, indent) ?? String(value);
        } catch {
            text = "(a value that cannot be shown)"; // For example, one that contains itself
        }
        return text.length > maxLength ? `${text.slice(0, maxLength)}…` : text;
    }

    /**
     * Whether its fields can be compared. Reading the ones of other objects could run code of the app.
     * @param {unknown} value
     * @returns {value is Record<string, unknown>}
     */
    function isPlain(value) {
        if (typeof value !== "object" || value === null) return false;
        const prototype = Object.getPrototypeOf(value);
        return prototype === null || Object.getPrototypeOf(prototype) === null; // Also the ones of another frame
    }

    /**
     * Explains what is different between two values: "[0].completed: true → false", or "+1 item: {…}".
     * @param {unknown} previous
     * @param {unknown} value
     * @returns {string[]}
     */
    function findDifferences(previous, value) {
        /** @type {string[]} */
        const found = [];
        let count = 0;
        let comparisons = 0;

        /**
         * Keeps the first differences and counts the others.
         * @param {string} path
         * @param {string} text
         */
        function add(path, text) {
            if (count++ < MAX_DIFFERENCES) found.push(path === "" ? text : `${path}: ${text}`);
        }

        /**
         * Compares two lists of different length, or with the same items in another order.
         * @param {unknown[]} before
         * @param {unknown[]} after
         * @param {string} path
         * @returns {boolean} False if their items have to be compared one by one.
         */
        function compareMembers(before, after, path) {
            const old = new Set(before);
            const next = new Set(after);
            const added = after.filter(item => !old.has(item));
            const removed = before.filter(item => !next.has(item));
            if (before.length === after.length) {
                const isMoved = added.length + removed.length === 0 && before.some((item, index) => !Object.is(item, after[index]));
                if (isMoved) add(path, "the same items in another order");
                return isMoved;
            }

            const describe = (/** @type {string} */ sign, /** @type {unknown[]} */ items) =>
                `${sign}${items.length} ${items.length === 1 ? "item" : "items"}: ${describeValue(items.length === 1 ? items[0] : items)}`;
            if (added.length > 0 && removed.length > 0) add(path, `${before.length} → ${after.length} items`); // For example, another search
            else if (added.length > 0) add(path, describe("+", added));
            else if (removed.length > 0) add(path, describe("−", removed));
            else add(path, `${before.length} → ${after.length} items, some repeated`);
            return true;
        }

        /**
         * Compares two values, and what they contain.
         * @param {unknown} before
         * @param {unknown} after
         * @param {string} path
         * @param {number} depth
         */
        function compare(before, after, path, depth) {
            if (Object.is(before, after)) return;
            if (++comparisons > MAX_COMPARISONS || depth > 8) {
                add(path, `${describeValue(before)} → ${describeValue(after)}`);
            } else if (Array.isArray(before) && Array.isArray(after)) {
                if (compareMembers(before, after, path)) return;
                for (let index = 0; index < after.length && comparisons <= MAX_COMPARISONS; index++) {
                    compare(before[index], after[index], `${path}[${index}]`, depth + 1);
                }
            } else if (isPlain(before) && isPlain(after)) {
                for (const name of new Set([...Object.keys(before), ...Object.keys(after)])) {
                    const field = /^[\w$]+$/.test(name) ? `.${name}` : `[${JSON.stringify(name)}]`;
                    compare(before[name], after[name], path === "" ? field.replace(/^\./, "") : `${path}${field}`, depth + 1);
                }
            } else {
                add(path, `${describeValue(before)} → ${describeValue(after)}`);
            }
        }

        try {
            compare(previous, value, "", 0);
        } catch {
            return [`${describeValue(previous)} → ${describeValue(value)}`];
        }
        if (count > found.length) found.push(`and ${count - found.length} more`);
        return count > 0 ? found : ["another object with the same content"];
    }

    /**
     * Such as "0.4 ms", "35 ms" or "1.2 s".
     * @param {number} time - Milliseconds.
     */
    function describeTime(time) {
        if (time >= 1000) return `${(time / 1000).toFixed(1)} s`;
        return `${time < 10 ? time.toFixed(1) : Math.round(time)} ms`;
    }

    /** The time of day, such as "09:04:31". */
    function getClock() {
        const now = new Date();
        return [now.getHours(), now.getMinutes(), now.getSeconds()].map(part => String(part).padStart(2, "0")).join(":");
    }

    // --- What the core and the optional files tell ---

    /** @returns {Update} */
    const getCurrent = () => current ??= { changes: [], targets: new Map(), effectCount: 0, errors: [] };

    hui.setInspector({
        created: (node, list) => {
            createdAt.set(node, new Error());
            if (list) listOfRow.set(node, list);
            const { target } = /** @type {ObserverNode} */ (node);
            if (!target) return;
            const effects = effectsOf.get(target) ?? new Set();
            effectsOf.set(target, effects.add(/** @type {ObserverNode} */ (node)));
        },

        changed: (node, previous, value) => { getCurrent().changes.push({ node, previous, value }); },

        ran: (node) => {
            const count = runCounts.get(node) ?? 0;
            runCounts.set(node, count + 1);
            if (count === 0) return; // Created now, as part of the update of another
            if (node.target) getCurrent().targets.set(node.target, node);
            else getCurrent().effectCount++;
        },

        failed: (scope, reason) => {
            getCurrent().errors.push({ reason, scope });
            console.info(`hui-dev: the error above happened in ${describeComponents(scope)}`);
            queueMicrotask(finishUpdate); // The first time that something is shown, there is no update to wait for
        },

        flushing: () => { flushStart = performance.now(); },
        flushed: finishUpdate,
        warned: showWarning,
        requested: showRequest
    });

    /** Closes the current update and adds it to the panel. */
    function finishUpdate() {
        const time = flushStart === null ? null : performance.now() - flushStart;
        flushStart = null;
        if (!current) return;
        const update = current;
        current = null;
        showUpdate(update, time);
        if (highlightField.checked && !panel.hidden) highlight(update.targets.keys());
        if (inspected) showInspection();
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
            button[aria-pressed="true"], button[aria-selected="true"] { background: #4f46e5; }
            :focus-visible { outline: 2px solid #a5b4fc; outline-offset: 1px; }
            #open { position: fixed; right: 12px; bottom: 12px; z-index: 2147483647; background: #4f46e5; }
            #open.warned { background: #b45309; }
            #open.failed { background: #be123c; }
            #panel { position: fixed; right: 12px; bottom: 12px; z-index: 2147483647; width: min(500px, calc(100vw - 24px)); height: min(420px, 60vh);
                display: flex; flex-direction: column; border-radius: 10px; background: #0f172a; color: #e2e8f0; color-scheme: dark; box-shadow: 0 8px 30px #0006; }
            header { display: flex; align-items: center; gap: 6px; padding: 8px 12px 0; cursor: move; touch-action: none; }
            #move { margin-right: auto; padding: 4px; background: none; font-weight: 700; cursor: move; }
            #resize { position: absolute; left: -5px; top: -5px; width: 18px; height: 18px; padding: 0; cursor: nwse-resize; touch-action: none;
                background: none; border-left: 3px solid #64748b; border-top: 3px solid #64748b; border-radius: 10px 0 0 0; }
            .bar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; padding: 6px 12px; }
            #filter { flex: 1; min-width: 100px; padding: 3px 8px; border: 1px solid #475569; border-radius: 6px; background: #1e293b; color: #f1f5f9; }
            label { display: flex; align-items: center; gap: 4px; }
            #lists { flex: 1; min-height: 0; overflow: auto; border-top: 1px solid #334155; }
            ol { margin: 0; padding: 0; list-style: none; }
            li { padding: 6px 12px; border-bottom: 1px solid #1e293b; overflow-wrap: anywhere; }
            li:hover { background: #1e293b; }
            p { margin: 0; }
            summary { cursor: pointer; }
            pre { margin: 4px 0; padding: 6px; max-height: 200px; overflow: auto; border-radius: 6px; background: #020617; white-space: pre-wrap; }
            .name { color: #fde047; }
            .difference { display: block; padding-left: 14px; }
            .time, .parts, #note { color: #94a3b8; }
            .part { padding: 0 5px; margin: 1px 0; }
            .error { color: #fda4af; }
            .warning { color: #fcd34d; }
            #note { padding: 8px 12px; }
            #inspection { flex: none; max-height: 50%; overflow: auto; padding: 8px 12px; border-bottom: 1px solid #334155; background: #172554; overflow-wrap: anywhere; }
            #inspection ul { margin: 0; padding-left: 16px; }
            #inspection button { float: right; }
            #cover { position: fixed; inset: 0; z-index: 2147483645; cursor: crosshair; }
            .box { position: fixed; z-index: 2147483646; pointer-events: none; border: 2px solid #f59e0b; border-radius: 4px; transition: opacity .6s; }
            .box.pointed { border-color: #6366f1; background: #6366f133; transition: none; }
            @media (max-width: 640px) {
                #panel { left: 12px !important; right: 12px !important; top: auto !important; bottom: 12px !important; width: auto !important; height: 60vh !important; }
                #resize { display: none; }
                header, #move { cursor: default; }
            }
        </style>
        <div id="cover" hidden></div>
        <button id="open" type="button" title="Show what changes in the page">hui</button>
        <section id="panel" aria-label="hui-dev" hidden>
            <header>
                <button id="move" type="button" title="Drag to move, or use the arrow keys">hui-dev</button>
                <button id="inspect" type="button" aria-pressed="false" title="Choose something in the page to see what it reads">Inspect</button>
                <button id="pause" type="button" aria-pressed="false" title="Stop adding changes and requests">Pause</button>
                <button id="clear" type="button">Clear</button>
                <button id="close" type="button">Close</button>
            </header>
            <div class="bar" role="tablist">
                <button id="changes-tab" type="button" role="tab" aria-controls="lists">Changes</button>
                <button id="requests-tab" type="button" role="tab" aria-controls="lists">Requests</button>
                <button id="warnings-tab" type="button" role="tab" aria-controls="lists">Warnings</button>
            </div>
            <div class="bar">
                <input id="filter" type="search" placeholder="Filter" aria-label="Filter">
                <label title="Also show the signals that hui uses to work"><input id="internal" type="checkbox"> Internal</label>
                <label title="Draw a box over what is updated"><input id="highlight" type="checkbox"> Highlight</label>
            </div>
            <div id="inspection" hidden></div>
            <div id="lists" role="tabpanel">
                <ol id="changes"></ol>
                <ol id="requests"></ol>
                <ol id="warnings"></ol>
                <p id="note"></p>
            </div>
            <button id="resize" type="button" aria-label="Resize" title="Drag to resize, or use the arrow keys"></button>
        </section>`;

    const get = (/** @type {string} */ id) => /** @type {HTMLInputElement} */ (shadow.getElementById(id)); // Only some are fields
    const [panel, openButton, cover, inspectButton, pauseButton, filterField, internalField, highlightField, inspection, note] =
        ["panel", "open", "cover", "inspect", "pause", "filter", "internal", "highlight", "inspection", "note"].map(get);
    /** @type {TabName[]} */
    const tabNames = ["changes", "requests", "warnings"];
    const settings = readSettings();
    let isPaused = false;
    let isListScheduled = false;

    /**
     * Reads what the panel remembers.
     * @returns {PanelSettings}
     */
    function readSettings() {
        /** @type {PanelSettings} */
        const defaults = { box: null, tab: "changes", filter: "", showsInternal: false, highlights: true };
        try {
            return { ...defaults, ...JSON.parse(sessionStorage.getItem(SETTINGS_KEY) ?? "{}") };
        } catch {
            return defaults;
        }
    }

    /**
     * Keeps something for this tab of the browser.
     * @param {string} key
     * @param {string} value
     */
    function remember(key, value) {
        try {
            sessionStorage.setItem(key, value);
        } catch {
            // Without storage, the panel starts as the first time after reloading
        }
    }

    /**
     * Changes what the panel remembers.
     * @param {Partial<PanelSettings>} changes
     */
    function saveSettings(changes) {
        Object.assign(settings, changes);
        remember(SETTINGS_KEY, JSON.stringify(settings));
    }

    /**
     * Opens or closes the panel.
     * @param {boolean} isOpen
     */
    function setOpen(isOpen) {
        panel.hidden = !isOpen;
        openButton.hidden = isOpen;
        openButton.className = "";
        remember(OPEN_KEY, isOpen ? "open" : "closed");
        if (isOpen) placePanel();
        else setInspecting(false);
    }

    /**
     * Colors the button that opens the panel. An error matters more than a warning.
     * @param {"warned" | "failed"} state
     */
    function announce(state) {
        if (openButton.className !== "failed") openButton.className = state;
    }

    /**
     * Shows one of the lists.
     * @param {TabName} name
     */
    function setTab(name) {
        saveSettings({ tab: name });
        for (const other of tabNames) {
            get(other).hidden = other !== name;
            get(`${other}-tab`).setAttribute("aria-selected", String(other === name));
        }
        updateLists();
    }

    /** Updates the lists once, after the current code: the names of the signals arrive one by one. */
    function scheduleLists() {
        if (isListScheduled) return;
        isListScheduled = true;
        queueMicrotask(() => {
            isListScheduled = false;
            updateLists();
        });
    }

    /** Applies the filter and hides the internal changes. */
    function updateLists() {
        const filter = settings.filter.trim().toLowerCase();
        for (const name of tabNames) {
            const items = /** @type {HTMLElement[]} */ ([...get(name).children]);
            const relevant = items.filter(item => settings.showsInternal || item.dataset.internal === undefined);
            for (const item of items) item.hidden = !relevant.includes(item);
            // An update can change both the signals of the app and the internal ones
            const internalChanges = /** @type {HTMLElement[]} */ ([...get(name).querySelectorAll("details[data-internal]")]);
            for (const change of internalChanges) change.hidden = !settings.showsInternal;
            const shown = relevant.filter(item => item.textContent.toLowerCase().includes(filter));
            for (const item of relevant) item.hidden = !shown.includes(item);
            get(`${name}-tab`).textContent = `${name[0].toUpperCase()}${name.slice(1)} ${relevant.length}`;
            if (name === settings.tab) note.textContent = getNote(name, shown.length, relevant.length, settings.showsInternal ? 0 : internalChanges.length);
        }
    }

    /**
     * Explains why a list is empty, or what it does not show.
     * @param {TabName} name
     * @param {number} shownCount
     * @param {number} relevantCount - Without the internal ones.
     * @param {number} internalCount - The changes of hui that are not shown.
     * @returns {string}
     */
    function getNote(name, shownCount, relevantCount, internalCount) {
        const parts = [];
        if (relevantCount === 0) {
            parts.push({
                changes: "Nothing has changed yet. Use the page and each change will appear here.",
                requests: "There are no requests yet. The ones of resource(), action() and createForm() will appear here.",
                warnings: "There are no warnings."
            }[name]);
        }
        if (relevantCount > shownCount) parts.push(`${relevantCount - shownCount} hidden by the filter.`);
        if (internalCount > 0) parts.push(`${internalCount} internal ${internalCount === 1 ? "change" : "changes"} of hui hidden.`);
        if (isPaused && name !== "warnings") parts.push("Paused.");
        return parts.join(" ");
    }

    /**
     * Adds an entry on top of a list, and forgets the oldest ones.
     * @param {TabName} name
     * @param {HTMLElement} item
     */
    function addEntry(name, item) {
        get(name).prepend(item);
        trimList(name);
        scheduleLists();
    }

    /**
     * Forgets the oldest entries. The internal ones are counted apart, or they would push out the others.
     * @param {TabName} name
     */
    function trimList(name) {
        const items = /** @type {HTMLElement[]} */ ([...get(name).children]);
        for (const isInternal of [true, false]) {
            const same = items.filter(item => (item.dataset.internal !== undefined) === isInternal);
            for (const item of same.slice(MAX_ENTRIES)) item.remove();
        }
    }

    /**
     * Creates an element with a text.
     * @param {string} name
     * @param {string} className
     * @param {string} [text]
     * @returns {HTMLElement}
     */
    function create(name, className, text = "") {
        const element = document.createElement(name);
        element.className = className;
        element.textContent = text;
        return element;
    }

    // --- Changes ---

    /**
     * Adds an update to the panel. The names arrive later, because they are read from the files.
     * @param {Update} update
     * @param {number | null} time - How long it took. Null if it was not an update, but an error while creating something.
     */
    function showUpdate({ changes, targets, effectCount, errors }, time) {
        if (changes.length + targets.size + effectCount + errors.length === 0) return;
        if (isPaused && errors.length === 0) return;

        const item = create("li", "");
        item.append(create("p", "time", time === null ? getClock() : `${getClock()} · ${describeTime(time)}`));
        const names = changes.map((change) => {
            const line = createChange(change);
            item.append(line);
            const name = nameSignal(change.node);
            name.then(({ text, isInternal }) => {
                /** @type {Element} */ (line.querySelector(".name")).textContent = `${text}:`;
                if (isInternal) line.dataset.internal = "";
            });
            return name;
        });
        item.append(createParts(targets, effectCount));
        for (const { reason, scope } of errors) {
            item.append(create("p", "error", `${reason?.message ?? reason}, in ${describeComponents(scope)}`));
            announce("failed");
        }
        item.addEventListener("mouseenter", () => highlight(targets.keys()));
        addEntry("changes", item);

        Promise.all(names).then((all) => {
            if (all.length > 0 && errors.length === 0 && all.every(({ isInternal }) => isInternal)) item.dataset.internal = "";
            trimList("changes");
            scheduleLists();
        });
    }

    /**
     * Shows what is different in a signal. Opening it shows the whole values.
     * @param {{ previous: unknown, value: unknown }} change
     * @returns {HTMLElement}
     */
    function createChange({ previous, value }) {
        const line = create("details", "");
        const summary = create("summary", "");
        const differences = findDifferences(previous, value);
        summary.append(create("span", "name", "…"), ...differences.map(text => create("span", "difference", ` ${text}`)));
        const full = create("pre", "");
        line.append(summary, full);
        line.addEventListener("toggle", () => {
            full.textContent = `${describeValue(previous, MAX_FULL_LENGTH, 2)}\n→\n${describeValue(value, MAX_FULL_LENGTH, 2)}`;
        }, { once: true });
        return line;
    }

    /**
     * Counts the updated parts of each component. Pointing at one marks its parts in the page.
     * @param {Map<Node, ObserverNode>} targets
     * @param {number} effectCount
     * @returns {HTMLElement}
     */
    function createParts(targets, effectCount) {
        const effects = effectCount > 0 ? `, and ${effectCount} effect()` : "";
        const line = create("p", "parts", `${targets.size} ${targets.size === 1 ? "part" : "parts"} updated${effects}${targets.size > 0 ? ": " : ""}`);
        /** @type {Map<string, Node[]>} */
        const groups = new Map();
        let namedCount = 0;
        for (const [target, node] of targets) {
            const name = namedCount++ < MAX_NAMED_PARTS ? nameComponent(node) : "others";
            const nodes = groups.get(name) ?? [];
            nodes.push(target);
            groups.set(name, nodes);
        }
        for (const [name, nodes] of groups) {
            const button = create("button", "part", nodes.length > 1 ? `${name} ×${nodes.length}` : name);
            for (const event of ["mouseenter", "focus", "click"]) button.addEventListener(event, () => highlight(nodes));
            line.append(button, " ");
        }
        return line;
    }

    // --- Requests and warnings ---

    /**
     * Adds a request to the panel, and returns how to tell what happens to it.
     * @param {string} kind
     * @param {object} creator
     * @param {{ source?: unknown, isCached?: boolean }} [details]
     * @returns {RequestReport | undefined} Undefined while it is paused.
     */
    function showRequest(kind, creator, { source, isCached = false } = {}) {
        if (isPaused) return undefined;
        const start = performance.now();
        let retryCount = 0;
        let shareCount = 1;
        /** @type {string | null} */
        let state = null;
        /** @type {number | null} */
        let time = null;

        const item = create("li", "");
        const name = create("span", "name", "…");
        const title = create("p", "");
        title.append(name, ` ${kind}${source === undefined ? "" : ` ${describeValue(source)}`}`);
        const status = create("p", "parts");
        const error = create("p", "error");
        item.append(create("p", "time", getClock()), title, status, error);

        /** Writes the state of the request. */
        function update() {
            status.textContent = [
                state ?? (kind === "connection" ? "open" : "in progress"),
                time !== null && describeTime(time),
                retryCount > 0 && `${retryCount} ${retryCount === 1 ? "retry" : "retries"}`,
                isCached && "shown from the cache meanwhile",
                shareCount > 1 && `shared by ${shareCount}`
            ].filter(Boolean).join(" · ");
            scheduleLists();
        }

        describeCreator(creator).then((text) => {
            name.textContent = text;
            scheduleLists();
        });
        update();
        addEntry("requests", item);

        return {
            retried: (reason) => {
                if (state !== null) return;
                retryCount++;
                error.textContent = describeReason(reason);
                update();
            },
            shared: () => {
                shareCount++;
                update();
            },
            finished: (nextState, reason) => {
                if (state !== null) return;
                state = nextState;
                time = performance.now() - start;
                error.textContent = state === "failed" ? describeReason(reason) : "";
                update();
            }
        };
    }

    /**
     * The message of what the code of the app threw.
     * @param {any} reason
     * @returns {string}
     */
    function describeReason(reason) {
        return String(reason?.message ?? reason);
    }

    /** @type {Map<string, { item: HTMLElement, count: number }>} */
    const warnings = new Map(); // By text and place: the same one may come many times

    /**
     * Adds a warning of hui, which is also in the console.
     * @param {string} message
     */
    function showWarning(message) {
        const [frame] = readFrames(new Error().stack).filter(isAppFrame);
        const text = message.replace(/^hui: /, "");
        const key = `${text} ${frame ? getPlace(frame) : ""}`;
        let warning = warnings.get(key);
        if (!warning?.item.isConnected) {
            const item = create("li", "");
            item.append(create("p", "time"), create("p", "warning", text));
            if (frame) item.append(create("p", "parts", `${frame.name ? `${frame.name} ` : ""}(${getPlace(frame)})`));
            warning = { item, count: 0 };
            warnings.set(key, warning);
        }
        warning.count++;
        /** @type {Element} */ (warning.item.querySelector(".time")).textContent = warning.count > 1 ? `${getClock()} · ×${warning.count}` : getClock();
        announce("warned");
        addEntry("warnings", warning.item);
    }

    // --- Marks over the page ---

    /**
     * The element to mark for a part of the page. The mark of a dynamic content is a comment, just before it.
     * @param {Node} target
     * @returns {Element | null}
     */
    function getVisibleElement(target) {
        if (target instanceof Element) return target;
        return target.nextSibling instanceof Element ? target.nextSibling : target.parentElement;
    }

    /**
     * Draws a box over each part, without touching the elements of the app.
     * @param {Iterable<Node>} targets
     * @param {boolean} [isPointed] - What the user is choosing: its box stays until the next one.
     */
    function highlight(targets, isPointed = false) {
        shadow.querySelectorAll(".box").forEach(box => box.remove());

        // First all the positions and then all the boxes: mixing them would calculate the layout once for each part
        const areas = [];
        for (const target of targets) {
            if (areas.length === MAX_BOXES) break;
            const area = target.isConnected ? getVisibleElement(target)?.getBoundingClientRect() : null;
            const isVisible = area && area.width > 0 && area.height > 0 && area.bottom > 0 && area.top < window.innerHeight;
            if (isVisible) areas.push(area);
        }
        const boxes = areas.map(({ left, top, width, height }) => {
            const box = create("div", isPointed ? "box pointed" : "box");
            Object.assign(box.style, { left: `${left - 2}px`, top: `${top - 2}px`, width: `${width + 4}px`, height: `${height + 4}px` });
            return box;
        });
        shadow.append(...boxes);
        if (isPointed) return;
        setTimeout(() => boxes.forEach(box => { box.style.opacity = "0"; }), 300);
        setTimeout(() => boxes.forEach(box => box.remove()), 1000);
    }

    // --- Inspecting ---

    /** @type {{ element: Element, effects: ObserverNode[] } | null} */
    let inspected = null;
    let inspectionCount = 0;
    let isInspecting = false;

    /**
     * What keeps a node up to date now.
     * @param {Node} node
     * @returns {ObserverNode[]}
     */
    function getEffects(node) {
        return [...effectsOf.get(node) ?? []].filter(effect => !effect.isDisposed);
    }

    /**
     * The effect of the dynamic content that contains an element directly, if there is one.
     * Each content goes between two empty comments, and only the first one has an effect.
     * @param {Element} element
     * @returns {ObserverNode[]}
     */
    function getContentEffects(element) {
        let closedCount = 0;
        for (let node = element.previousSibling; node; node = node.previousSibling) {
            if (!(node instanceof Comment) || node.data !== "") continue;
            if (!effectsOf.has(node)) closedCount++;
            else if (closedCount > 0) closedCount--;
            else return getEffects(node);
        }
        return [];
    }

    /**
     * Finds the closest part of the page that can change: the element, the content inside it, or what contains it.
     * @param {Element} element
     * @returns {{ element: Element, effects: ObserverNode[] } | null} Null if everything there is fixed.
     */
    function findPart(element) {
        const own = [...getEffects(element), ...[...element.childNodes].flatMap(node => node instanceof Comment ? getEffects(node) : [])];
        if (own.length > 0) return { element, effects: own };
        for (let node = /** @type {Element | null} */ (element); node; node = node.parentElement) {
            const effects = node === element ? [] : getEffects(node);
            if (effects.length === 0) effects.push(...getContentEffects(node));
            if (effects.length > 0) return { element: node, effects };
        }
        return null;
    }

    /**
     * Starts or stops choosing something in the page. Meanwhile, a cover receives the clicks, so they do not reach the app.
     * @param {boolean} isOn
     */
    function setInspecting(isOn) {
        isInspecting = isOn;
        cover.hidden = !isOn;
        inspectButton.setAttribute("aria-pressed", String(isOn));
        if (!isOn) shadow.querySelectorAll(".pointed").forEach(box => box.remove());
    }

    /**
     * The element of the app under the pointer.
     * @param {MouseEvent} event
     * @returns {Element | undefined}
     */
    function getPointedElement({ clientX, clientY }) {
        return document.elementsFromPoint(clientX, clientY).find(element => element !== host);
    }

    /**
     * Handles what the user does over the cover, before the app can notice it.
     * @param {Event} event
     */
    function handleCover(event) {
        if (!isInspecting || event.composedPath()[0] !== cover) return;
        event.stopImmediatePropagation();
        if (event.type !== "pointermove" && event.type !== "click") {
            if (event.type === "mousedown") event.preventDefault(); // The focus stays where it was
            return;
        }

        const element = getPointedElement(/** @type {MouseEvent} */ (event));
        const part = element ? findPart(element) : null;
        if (event.type === "pointermove") {
            highlight(part ? [part.element] : [], true);
            return;
        }
        setInspecting(false);
        inspected = part;
        if (part) showInspection();
        else showInspectionLines([create("p", "", "Nothing here can change: neither this nor what contains it reads any signal.")]);
    }

    /**
     * Shows some lines above the lists, with a button to remove them.
     * @param {Node[]} lines
     */
    function showInspectionLines(lines) {
        const closeButton = create("button", "", "×");
        closeButton.setAttribute("aria-label", "Close the inspection");
        closeButton.addEventListener("click", () => {
            inspected = null;
            inspectionCount++;
            inspection.hidden = true;
        });
        const { scrollTop } = inspection;
        inspection.replaceChildren(closeButton, ...lines);
        inspection.hidden = false;
        inspection.scrollTop = scrollTop;
    }

    /** Explains the chosen part: its component, what it reads and how many times it was updated. It is called again after each update. */
    async function showInspection() {
        const count = ++inspectionCount;
        if (!inspected) return;
        const { element } = inspected;
        const effects = inspected.effects.filter(effect => !effect.isDisposed);
        const text = element.textContent.trim().replace(/\s+/g, " ");
        const title = create("p", "name", `<${element.localName}>${text ? ` ${describeValue(text, 40)}` : ""}`);
        if (effects.length === 0 || !element.isConnected) {
            showInspectionLines([title, create("p", "", "It is no longer in the page.")]);
            return;
        }

        const lines = [title, create("p", "", `Created by ${describeComponents(effects[0])}`)];
        for (const effect of effects) {
            const [frame] = getAppFrames(effect);
            const updates = (runCounts.get(effect) ?? 1) - 1;
            const kind = effect.target instanceof Element ? "Class, attribute or value" : "Content";
            lines.push(create("p", "parts", `${kind}${frame ? ` (${getPlace(frame)})` : ""} · updated ${updates} ${updates === 1 ? "time" : "times"} · ${effect.sources.size > 0 ? "reads:" : "reads no signals"}`));
            lines.push(await createReadList(effect, 0));
        }
        if (count === inspectionCount) showInspectionLines(lines); // Otherwise, there is a newer one
    }

    /**
     * Lists the signals that something reads, with their values, and what the computed ones read in turn.
     * @param {ObserverNode} observer
     * @param {number} depth
     * @returns {Promise<HTMLElement>}
     */
    async function createReadList(observer, depth) {
        const list = create("ul", "");
        for (const source of observer.sources) {
            const { text } = await nameSignal(source);
            const line = create("li", "");
            line.append(create("span", "name", text), ` = ${describeValue(source.value)}`);
            list.append(line);

            const own = getFrames(source).find(({ url }) => !CORE_FILE.test(url));
            const isOfLibrary = own && !isAppFrame(own); // What is inside a resource does not help
            const reader = listOfRow.get(source) ?? ("run" in source && !isOfLibrary ? source : null);
            if (reader && reader.sources.size > 0 && depth < MAX_READ_DEPTH) line.append(await createReadList(reader, depth + 1));
        }
        return list;
    }

    // --- Moving and resizing ---

    /** Puts the panel where it was left, inside the window. */
    function placePanel() {
        if (!settings.box) return;
        const width = Math.min(Math.max(settings.box.width, MIN_SIZE.width), window.innerWidth);
        const height = Math.min(Math.max(settings.box.height, MIN_SIZE.height), window.innerHeight);
        const left = Math.min(Math.max(settings.box.left, 0), window.innerWidth - width);
        const top = Math.min(Math.max(settings.box.top, 0), window.innerHeight - height);
        Object.assign(panel.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px`, right: "auto", bottom: "auto" });
    }

    /**
     * Lets the user drag something, or use the arrow keys on its button.
     * @param {HTMLElement} handle
     * @param {(box: NonNullable<PanelSettings["box"]>, x: number, y: number) => NonNullable<PanelSettings["box"]>} change - Receives the first box and how many pixels it was dragged.
     */
    function makeDraggable(handle, change) {
        /**
         * Applies a movement to the panel.
         * @param {NonNullable<PanelSettings["box"]>} box
         * @param {number} x
         * @param {number} y
         */
        function move(box, x, y) {
            saveSettings({ box: change(box, x, y) });
            placePanel();
        }

        /** The place and size of the panel now. */
        function getBox() {
            const { left, top, width, height } = panel.getBoundingClientRect();
            return { left, top, width, height };
        }

        handle.addEventListener("pointerdown", (event) => {
            const button = /** @type {Element} */ (event.target).closest("button");
            if (NARROW_SCREEN.matches || event.button !== 0 || (button && !["move", "resize"].includes(button.id))) return;
            const box = getBox();
            handle.setPointerCapture(event.pointerId);
            const handleMove = (/** @type {PointerEvent} */ next) => move(box, next.clientX - event.clientX, next.clientY - event.clientY);
            handle.addEventListener("pointermove", handleMove);
            handle.addEventListener("lostpointercapture", () => handle.removeEventListener("pointermove", handleMove), { once: true });
        });
        handle.addEventListener("keydown", (event) => {
            const [x, y] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key] ?? [0, 0];
            if (NARROW_SCREEN.matches || (x === 0 && y === 0)) return;
            event.preventDefault();
            move(getBox(), x * KEY_STEP, y * KEY_STEP);
        });
    }

    // --- Start ---

    openButton.addEventListener("click", () => setOpen(true));
    get("close").addEventListener("click", () => setOpen(false));
    get("clear").addEventListener("click", () => {
        get(settings.tab).replaceChildren();
        updateLists();
    });
    pauseButton.addEventListener("click", () => {
        isPaused = !isPaused;
        pauseButton.textContent = isPaused ? "Resume" : "Pause";
        pauseButton.setAttribute("aria-pressed", String(isPaused));
        updateLists();
    });
    inspectButton.addEventListener("click", () => setInspecting(!isInspecting));
    for (const name of tabNames) get(`${name}-tab`).addEventListener("click", () => setTab(name));

    filterField.value = settings.filter;
    filterField.addEventListener("input", () => {
        saveSettings({ filter: filterField.value });
        updateLists();
    });
    internalField.checked = settings.showsInternal;
    internalField.addEventListener("change", () => {
        saveSettings({ showsInternal: internalField.checked });
        updateLists();
    });
    highlightField.checked = settings.highlights;
    highlightField.addEventListener("change", () => saveSettings({ highlights: highlightField.checked }));

    makeDraggable(/** @type {HTMLElement} */ (panel.querySelector("header")), ({ left, top, ...size }, x, y) => ({ left: left + x, top: top + y, ...size }));
    makeDraggable(get("resize"), ({ left, top, width, height }, x, y) => {
        // From the top left corner: the opposite one stays in its place
        const nextWidth = Math.max(width - x, MIN_SIZE.width);
        const nextHeight = Math.max(height - y, MIN_SIZE.height);
        return { left: left + width - nextWidth, top: top + height - nextHeight, width: nextWidth, height: nextHeight };
    });
    window.addEventListener("resize", placePanel);

    // This file loads before the app, so these run before any listener of the app
    for (const type of ["pointerdown", "pointerup", "pointermove", "pointerover", "pointerout", "mousedown", "mouseup", "mousemove", "mouseover", "mouseout",
        "touchstart", "touchend", "click", "auxclick", "dblclick", "contextmenu"]) {
        window.addEventListener(type, handleCover, { capture: true });
    }
    window.addEventListener("keydown", (event) => {
        if (!isInspecting || event.key !== "Escape") return;
        event.stopImmediatePropagation();
        event.preventDefault();
        setInspecting(false);
    }, { capture: true });

    // Using the panel is not using the app: writing in the filter must not trigger its shortcuts, nor a click close its menus
    for (const type of ["keydown", "keyup", "keypress", "input", "change", "click", "pointerdown", "pointerup", "mousedown", "mouseup"]) {
        host.addEventListener(type, event => event.stopPropagation());
    }

    setTab(tabNames.includes(settings.tab) ? settings.tab : "changes");
    try {
        setOpen(sessionStorage.getItem(OPEN_KEY) === "open");
    } catch {
        setOpen(false);
    }
    if (document.body) document.body.append(host);
    else document.addEventListener("DOMContentLoaded", () => document.body.append(host));
}

{
    const { hui } = /** @type {any} */ (globalThis);
    if (!hui) throw new Error("hui: load hui.js before hui-dev.js");
    if (!document.getElementById("hui-dev")) startHuiDev(hui);
}
