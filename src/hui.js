// hui v2: reactive HTML UI without a build step.
// Load it with <script src="./hui.js"></script>, or import from "./hui.module.js".

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/**
 * A value, or a function that reads signals and returns it. Functions keep the page up to date.
 * @template T
 * @typedef {T | (() => T)} Reactive
 */

/**
 * Content accepted by the builders. Arrays are flattened; null, undefined and booleans are skipped.
 * @typedef {Node | string | number | bigint | boolean | null | undefined | any[] | (() => any)} Child
 */

/**
 * @template T
 * @typedef {(() => T) & { peek: () => T }} ReadonlySignal
 */

/**
 * @template T
 * @typedef {ReadonlySignal<T> & { set: (value: T) => void, update: (change: (value: T) => T) => void }} Signal
 */

/**
 * Methods shared by every builder. E is the DOM element and M the methods of its own.
 * @template E, M
 * @typedef {Object} SharedMethods
 * @property {(classes: Reactive<string>) => Built<E, M>} $class - Adds classes. With a function, it replaces the ones it added before.
 * @property {(id: Reactive<string>) => Built<E, M>} $id - Sets the id.
 * @property {(property: string, value: Reactive<string>) => Built<E, M>} $style - Sets a style, such as "color" or a variable "--size".
 * @property {(name: string, value: Reactive<string | number | boolean | null | undefined>) => Built<E, M>} $attr - Sets any attribute. null, undefined and false remove it; true leaves it empty.
 * @property {(event: string, handler: (event: any) => void) => Built<E, M>} $on - Listens to any event.
 */

/**
 * @template E, M
 * @typedef {E & M & SharedMethods<E, M>} Built
 */

/** @typedef {{ connect: (element: any, name: any) => void }} FormConnection */
/** @typedef {{ $append: (...children: Child[]) => Container }} ContainerMethods */
/** @typedef {Built<HTMLElement, ContainerMethods>} Container */

/** Creates the library. The internals live inside this function, so that no app can overwrite them by accident. */
function createHui() {
    // ---------------------------------------------------------------------------
    // Signals
    // ---------------------------------------------------------------------------

    // How it works: reading a signal inside a computed or effect subscribes it (track), and changing the signal marks
    // its readers as outdated (markOutdated). Right after the current code, flushUpdates() runs the outdated effects.
    // See docs.html#internals

    // State of a computed or effect
    const CLEAN = 0; // Up to date
    const CHECK = 1; // A computed it reads may have changed
    const DIRTY = 2; // Something it reads has changed

    const MAX_UPDATE_ROUNDS = 100;

    let currentObserver = null; // Computed or effect that is reading signals
    let currentOwner = null; // Effect, row or app that disposes what is created inside it
    let nextNodeId = 0;
    const pendingEffects = new Set();
    let isUpdateScheduled = false;

    /**
     * What hui-dev.js needs to know. Without it, this is null and costs nothing.
     * @type {{ created: (node: any) => void, changed: (node: any, previous: any, value: any) => void, ran: (node: any) => void, failed: (scope: any, reason: any) => void, flushed: () => void } | null}
     */
    let inspector = null;

    /**
     * Creates a value that updates whatever reads it.
     * Replace the value with set() or update(): changing an object or array in place goes unnoticed.
     * @template T
     * @param {T} initialValue
     * @returns {Signal<T>}
     */
    function signal(initialValue) {
        const node = { value: initialValue, observers: new Set() };
        inspector?.created(node);
        let hasWarned = false;

        const read = () => {
            track(node);
            return node.value;
        };

        read.peek = () => node.value;

        read.set = (value) => {
            if (Object.is(node.value, value)) {
                if (typeof value === "object" && value !== null && !hasWarned) {
                    hasWarned = true;
                    console.warn("hui: a signal received the same object it already had, so the page will not change. If you modified it in place, pass a copy instead: list.update(items => [...items, item])", value);
                }
                return;
            }
            inspector?.changed(node, node.value, value);
            node.value = value;
            for (const observer of node.observers) markOutdated(observer, DIRTY);
        };

        read.update = (change) => read.set(change(node.value));

        return explainText(read);
    }

    /**
     * Creates a value calculated from signals. It is only recalculated when they change.
     * @template T
     * @param {() => T} calculate
     * @returns {ReadonlySignal<T>}
     */
    function computed(calculate) {
        const node = createObserver(calculate, false);

        const getValue = () => {
            if (node.error) throw node.error.reason;
            return node.value;
        };

        const read = () => {
            refresh(node);
            track(node);
            return getValue();
        };

        read.peek = () => {
            refresh(node);
            return getValue();
        };

        return explainText(read);
    }

    /** Makes a signal warn when it is used as text. "Hi " + name is an easy mistake: it shows the current value, but that text never changes. */
    function explainText(read) {
        let hasWarned = false;
        read.toString = () => {
            if (!hasWarned) {
                hasWarned = true;
                console.warn("hui: a signal was used as text, so that text will not change. Pass the signal itself, p(\"Hi \", name), or a function that reads it, p(() => `Hi ${name()}`)");
            }
            return String(read.peek());
        };
        return read;
    }

    /**
     * Runs a function now, and again whenever the signals it reads change.
     * @param {() => void} run
     * @returns {() => void} Stops the effect.
     */
    function effect(run) {
        return createEffect(run, null);
    }

    /** An effect that knows which node of the page it keeps up to date, so that hui-dev.js can point at it. */
    function createEffect(run, target) {
        const node = createObserver(run, true, target);
        refresh(node);
        return () => dispose(node);
    }

    /**
     * Runs a function when the current component is removed, or before the current effect runs again.
     * @param {() => void} cleanup
     */
    function onCleanup(cleanup) {
        if (!currentOwner) throw new Error("hui: onCleanup() must be called inside a component or an effect");
        currentOwner.cleanups.push(cleanup);
    }

    /**
     * Reads signals without subscribing to them.
     * @template T
     * @param {() => T} read
     * @returns {T}
     */
    function untracked(read) {
        return runAs(null, currentOwner, read);
    }

    /**
     * Applies the pending changes to the page now. They are otherwise applied together,
     * right after the current code finishes.
     */
    function flushUpdates() {
        isUpdateScheduled = false;

        for (let round = 0; pendingEffects.size > 0; round++) {
            if (round === MAX_UPDATE_ROUNDS) {
                pendingEffects.clear();
                throw new Error("hui: endless update. An effect may be setting a signal that it also reads");
            }

            // Outer effects go first, since they may dispose the inner ones
            const effects = [...pendingEffects].sort((a, b) => a.id - b.id);
            pendingEffects.clear();
            effects.forEach(refresh);
        }
        inspector?.flushed();
    }

    /**
     * Creates an owner: whatever is created inside it, such as effects and rows, is disposed with it.
     * It belongs to the current owner, so the scopes form a tree like the one of the page.
     */
    function createScope() {
        const scope = { children: new Set(), cleanups: [], owner: currentOwner, isDisposed: false };
        currentOwner?.children.add(scope);
        return scope;
    }

    /**
     * Creates the node of a computed() or an effect(): a scope that also remembers which signals it reads.
     * Creating it does not run it: that is done by refresh().
     * - run: the function of the app.
     * - isEffect: an effect runs by itself after a change; a computed waits until someone reads it.
     * - target: the node of the page that it keeps up to date, or null. Only hui-dev.js uses it.
     * - id: the order of creation. The outer effects have lower numbers, and run first.
     * - state: CLEAN, CHECK or DIRTY.
     * - value, error: what the last run returned or threw.
     * - sources: the signals that it read in its last run.
     * - observers: who reads it, if it is a computed.
     */
    function createObserver(run, isEffect, target = null) {
        const node = Object.assign(createScope(), {
            id: nextNodeId++,
            run,
            isEffect,
            state: DIRTY,
            isRunning: false,
            value: undefined,
            error: null,
            sources: new Set(),
            observers: new Set(),
            target
        });
        inspector?.created(node);
        return node;
    }

    /** Runs a function with an observer, which will subscribe to the signals it reads, and an owner, for what it creates. Then, it restores the previous ones. */
    function runAs(observer, owner, run) {
        const previousObserver = currentObserver;
        const previousOwner = currentOwner;
        currentObserver = observer;
        currentOwner = owner;
        try {
            return run();
        } finally {
            currentObserver = previousObserver;
            currentOwner = previousOwner;
        }
    }

    /** Subscribes the current observer to a signal or computed that it is reading. */
    function track(source) {
        if (!currentObserver) return;
        if (currentObserver.isEffect && currentObserver.isDisposed) return; // Stopped while running
        source.observers.add(currentObserver);
        currentObserver.sources.add(source);
    }

    /**
     * Tells a node that something it reads has changed (DIRTY), or may have (CHECK), and tells those that read it.
     * Effects wait in a queue, which is emptied right after the current code.
     */
    function markOutdated(node, state) {
        if (node.state >= state) return;

        const wasClean = node.state === CLEAN;
        node.state = state;
        if (!wasClean) return;

        if (node.isEffect) {
            pendingEffects.add(node);
            if (!isUpdateScheduled) {
                isUpdateScheduled = true;
                queueMicrotask(flushUpdates);
            }
        } else {
            for (const observer of node.observers) markOutdated(observer, CHECK);
        }
    }

    /**
     * Brings a computed or effect up to date. In the CHECK state, it first refreshes the computeds that it reads,
     * and runs only if one of them really changed.
     */
    function refresh(node) {
        if (node.isRunning) {
            if (node.isEffect) return;
            throw new Error("hui: a computed() cannot read itself");
        }
        if (node.isEffect && node.isDisposed) return;

        if (node.state === CHECK) {
            for (const source of node.sources) {
                if (source.run) refresh(source); // Marks this node as DIRTY if its value changes
                if (node.state === DIRTY) break;
            }
        }

        const mustRun = node.state === DIRTY;
        node.state = CLEAN;
        if (mustRun) runObserver(node);
    }

    /** Runs a computed or effect: disposes what its last run created, forgets its signals and reads them again. */
    function runObserver(node) {
        if (node.isEffect) inspector?.ran(node);
        clearScope(node);
        unsubscribe(node);

        const previousValue = node.value;
        const previousError = node.error;
        node.error = null;
        node.isRunning = true;
        try {
            node.value = runAs(node, node, node.run);
        } catch (reason) {
            node.error = { reason };
            // An error in one part of the page must not stop the others
            if (node.isEffect) reportError(node, reason);
        } finally {
            node.isRunning = false;
        }

        if (node.isEffect || (Object.is(previousValue, node.value) && !previousError && !node.error)) return;
        for (const observer of node.observers) {
            if (observer.state === CHECK) observer.state = DIRTY;
        }
    }

    /** Logs an error, and passes it to the closest guard(). */
    function reportError(scope, reason) {
        console.error(reason);
        inspector?.failed(scope, reason);
        for (let owner = scope; owner; owner = owner.owner) {
            if (owner.handleError) return owner.handleError(reason);
        }
    }

    /** Forgets the signals that a node reads. */
    function unsubscribe(node) {
        for (const source of node.sources) source.observers.delete(node);
        node.sources.clear();
    }

    /** Disposes everything inside a scope, and runs its cleanups. The scope can be used again. */
    function clearScope(scope) {
        for (const child of scope.children) dispose(child, false);
        scope.children.clear();

        for (const cleanup of scope.cleanups.splice(0)) {
            try {
                runAs(null, null, cleanup);
            } catch (reason) {
                console.error(reason);
            }
        }
    }

    /** Closes a scope for good, with everything inside it. mustDetach is false when its owner is being emptied anyway. */
    function dispose(scope, mustDetach = true) {
        if (scope.isDisposed) return;
        scope.isDisposed = true;
        if (mustDetach) scope.owner?.children.delete(scope);
        clearScope(scope);

        if (!scope.run) return;
        unsubscribe(scope);
        scope.state = DIRTY; // A disposed computed is recalculated if it is still read
        pendingEffects.delete(scope);
    }

    // ---------------------------------------------------------------------------
    // Dynamic content
    // ---------------------------------------------------------------------------

    /**
     * Shows a list, keeping the element of each item while its key stays in the list.
     * The view runs once per key and receives a signal: read it as item().name inside a function
     * so that the element changes with its item.
     * @template T
     * @param {Reactive<T[]>} items
     * @param {(item: T) => unknown} getKey - Returns a unique key, such as an ID.
     * @param {(item: ReadonlySignal<T>) => Element} view - Returns the element of an item.
     * @returns {Node}
     */
    function each(items, getKey, view) {
        let rows = new Map();
        let hasWarned = false;

        /** Creates the element of an item, with a scope of its own. If the view fails, a comment takes its place. */
        function createRow(item) {
            const scope = createScope();
            const node = { value: item, observers: new Set() };
            try {
                const element = runAs(null, scope, () => view(createRowSignal(node)));
                if (!(element instanceof Element)) throw new Error("hui: the view of each() must return one element");
                return { node, scope, element, copy: copyFields(item), hasFailed: false };
            } catch (reason) {
                reportError(scope, reason);
                return { node, scope, element: document.createComment("error"), copy: null, hasFailed: true };
            }
        }

        /** Gives a new item to an existing row, which keeps its element. */
        function updateRow(row, item) {
            if (Object.is(row.node.value, item)) {
                warnIfChanged(row, item);
                return row;
            }

            // A view that failed gets another chance with the new item
            if (row.hasFailed) {
                const nextRow = createRow(item);
                row.element.replaceWith(nextRow.element);
                dispose(row.scope);
                return nextRow;
            }

            row.node.value = item;
            row.copy = copyFields(item);
            for (const observer of row.node.observers) markOutdated(observer, DIRTY);
            return row;
        }

        /** Warns if an item was modified in place, which hui cannot notice. */
        function warnIfChanged({ copy }, item) {
            if (hasWarned || !copy) return;
            const changedField = Object.keys(item).find(name => !Object.is(item[name], copy[name]));
            if (changedField === undefined) return;

            hasWarned = true;
            console.warn(`hui: "${changedField}" was changed inside an item of each(), so its row will not change. Replace the item instead: list.update(items => items.map(item => item.id === id ? { ...item, ${changedField}: value } : item))`, item);
        }

        // Rows outlive each update, so they belong to the list and not to its effect
        const listScope = createScope();

        return createRegion((start, end) => {
            const list = typeof items === "function" ? items() : items;

            runAs(null, listScope, () => {
                const activeElement = document.activeElement;
                const parent = end.parentNode;
                const nextRows = new Map();

                for (const item of list) {
                    const key = getKey(item);
                    if (nextRows.has(key)) {
                        console.error(new Error(`hui: each() found a repeated key: ${String(key)}`));
                        continue;
                    }

                    const row = rows.get(key);
                    nextRows.set(key, row ? updateRow(row, item) : createRow(item));
                }

                for (const [key, row] of rows) {
                    if (nextRows.has(key)) continue;
                    dispose(row.scope);
                    row.element.remove();
                }

                let next = start.nextSibling;
                for (const { element } of nextRows.values()) {
                    if (element === next) next = next.nextSibling;
                    else parent.insertBefore(element, next);
                }

                rows = nextRows;

                // Moving an element takes the focus away from it
                if (activeElement !== document.activeElement && parent.contains(activeElement)) {
                    activeElement.focus({ preventScroll: true });
                }
            });
        });
    }

    /** Copies the fields of an item, to notice if they change. Only of plain objects: reading the fields of others could run code of the app. */
    function copyFields(item) {
        const isPlain = typeof item === "object" && item !== null && Object.getPrototypeOf(item) === Object.prototype;
        return isPlain ? { ...item } : null;
    }

    /** Creates the signal that a row receives. Writing item.name instead of item().name is an easy mistake, so it is explained. */
    function createRowSignal(node) {
        const read = () => {
            track(node);
            return node.value;
        };
        read.peek = () => node.value;
        explainText(read);

        return new Proxy(read, {
            get(target, property) {
                const item = node.value;
                const isField = typeof item === "object" && item !== null && Object.hasOwn(item, property);
                if (isField && property !== "peek") {
                    throw new Error(`hui: each() passes a signal to its view. Read the item first: item().${String(property)}`);
                }
                return target[property];
            }
        });
    }

    /**
     * Shows a view while a condition is met. The view is kept until the condition changes.
     * @param {() => unknown} condition
     * @param {() => Child} view
     * @param {() => Child} [otherwise]
     * @returns {Node}
     */
    function when(condition, view, otherwise = () => null) {
        const isMet = computed(() => Boolean(condition()));
        return createContent(() => {
            const currentView = isMet() ? view : otherwise;
            return untracked(currentView);
        });
    }

    /**
     * Shows another content if a view fails, now or later, instead of leaving a gap. The rest of the page keeps working.
     * Errors of event handlers and requests are not included: they do not affect what is shown.
     * @param {() => Child} view
     * @param {(error: any, retry: () => void) => Child} fallback - Call retry to show the view again.
     * @returns {Node}
     */
    function guard(view, fallback) {
        const failure = signal(null);
        const retry = () => failure.set(null);

        return createContent(() => {
            const currentFailure = failure();
            if (currentFailure) {
                currentOwner.handleError = null; // An error of the fallback belongs to the outer guard
                return untracked(() => fallback(currentFailure.reason, retry));
            }

            currentOwner.handleError = (reason) => {
                if (!failure.peek()) failure.set({ reason });
            };
            return untracked(view);
        });
    }

    /** Creates two marks, which are empty comments, and an effect that keeps up to date what is between them. */
    function createRegion(update) {
        const start = document.createComment("");
        const end = document.createComment("");
        const region = document.createDocumentFragment();
        region.append(start, end);
        createEffect(() => update(start, end), start);
        return region;
    }

    /** Creates a region that shows what a function returns. It replaces its nodes, except if it only has to change a text. */
    function createContent(getContent) {
        return createRegion((start, end) => {
            const nodes = [];
            for (let node = start.nextSibling; node !== end; node = node.nextSibling) nodes.push(node);

            const next = document.createDocumentFragment();
            try {
                const content = getContent();

                const isText = typeof content === "string" || typeof content === "number";
                if (isText && nodes.length === 1 && nodes[0] instanceof Text) {
                    nodes[0].data = String(content);
                    return;
                }

                appendChildren(next, [content]);
            } catch (reason) {
                nodes.forEach(node => node.remove());
                throw reason;
            }

            const restoreFocus = captureFocus(nodes);
            const nextNodes = [...next.childNodes];
            nodes.forEach(node => node.remove());
            end.before(next);
            restoreFocus?.(nextNodes);
        });
    }

    /** Adds children to an element. Functions and signals become a region; null, undefined and booleans are skipped. */
    function appendChildren(parent, children) {
        for (const child of children.flat(Infinity)) {
            if (child === null || child === undefined || typeof child === "boolean") continue;

            if (typeof child === "function") parent.append(createContent(child));
            else parent.append(child instanceof Node ? child : String(child));
        }
    }

    /**
     * Remembers the focused element inside some nodes that are about to be replaced.
     * The returned function focuses its equivalent in the new nodes: the one in the same position.
     */
    function captureFocus(nodes) {
        const active = document.activeElement;
        const rootIndex = nodes.findIndex(node => node.contains(active));
        if (rootIndex === -1) return null;

        const path = [];
        for (let node = active; node !== nodes[rootIndex]; node = node.parentNode) {
            path.unshift([...node.parentNode.childNodes].indexOf(node));
        }

        const isField = active.matches("input, select, textarea");
        const { selectionStart, selectionEnd, selectionDirection } = active;

        return (nextNodes) => {
            const target = path.reduce((node, index) => node?.childNodes[index], nextNodes[rootIndex]);
            if (!(target instanceof HTMLElement) || target.tagName !== active.tagName || target.type !== active.type) return;

            // Another text means another action
            if (!isField && target.textContent !== active.textContent) return;

            target.focus({ preventScroll: true });

            // Only text fields have a cursor position
            if (typeof selectionStart === "number") {
                target.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
            }
        };
    }

    // ---------------------------------------------------------------------------
    // Element methods
    // ---------------------------------------------------------------------------

    /** Applies a value to an element now or, if it is a function, every time its signals change. */
    function bind(element, value, apply) {
        if (typeof value === "function") createEffect(() => apply(value()), element);
        else apply(value);
    }

    /** Creates an HTML element with the shared methods, such as $class(). */
    function createElement(tagName) {
        return addSharedMethods(document.createElement(tagName));
    }

    /** Adds the methods that every builder has. */
    function addSharedMethods(element) {
        element.$class = (classes) => {
            let current = [];
            bind(element, classes, (value) => {
                const next = String(value ?? "").split(/\s+/).filter(name => name !== "");
                element.classList.remove(...current.filter(name => !next.includes(name)));
                element.classList.add(...next);
                current = next;
            });
            return element;
        };

        element.$style = (property, value) => {
            bind(element, value, (text) => {
                if (property.startsWith("--")) element.style.setProperty(property, text);
                else element.style[property] = text;
            });
            return element;
        };

        element.$attr = (name, value) => {
            bind(element, value, (content) => {
                if (content === null || content === undefined || content === false) element.removeAttribute(name);
                else element.setAttribute(name, content === true ? "" : String(content));
            });
            return element;
        };

        element.$on = (event, handler) => {
            element.addEventListener(event, handler);
            return element;
        };

        addProperties(element, { $id: "id" });

        return element;
    }

    /** Creates an element that accepts children. */
    function createParent(tagName, children) {
        return addAppend(createElement(tagName), children);
    }

    /** Adds $append(), and appends the first children. */
    function addAppend(element, children) {
        element.$append = (...children) => {
            appendChildren(element, children);
            return element;
        };

        return element.$append(...children);
    }

    /** Adds methods that set a property of the element: { $href: "href" }. */
    function addProperties(element, properties) {
        for (const [method, property] of Object.entries(properties)) {
            element[method] = (value) => {
                bind(element, value, (content) => { element[property] = content; });
                return element;
            };
        }
        return element;
    }

    const handlerLists = new WeakMap(); // For each element, the functions of each event

    /** Adds a handler to an event. It keeps the previous ones, for example the one of a component that wraps the element. */
    function addHandler(element, property, handler, finish = () => {}) {
        const lists = handlerLists.get(element) ?? {};
        handlerLists.set(element, lists);
        if (lists[property]) {
            lists[property].push(handler);
            return;
        }

        const list = lists[property] = [handler];
        element[property] = (event) => {
            let result;
            for (const currentHandler of list) {
                try {
                    if (currentHandler?.call(element, event) === false) result = false; // Cancels the default action
                } catch (reason) {
                    globalThis.reportError(reason); // An error does not stop the others
                }
            }
            finish(event);
            return result;
        };
    }

    /** Adds methods that listen to an event: { $onClick: "onclick" }. */
    function addHandlers(element, handlers, finish) {
        for (const [method, property] of Object.entries(handlers)) {
            element[method] = (handler) => {
                addHandler(element, property, handler, finish);
                return element;
            };
        }
        return element;
    }

    /** Adds the events of a field. After them, a field whose value is a signal shows it again, in case a handler rejected or corrected what was typed. */
    function addFieldHandlers(element, handlers) {
        return addHandlers(element, handlers, (event) => {
            if (!event.isComposing) syncField(element);
        });
    }

    /** Adds $field(), which connects a field with a form of hui-forms.js. */
    function addField(element) {
        element.$field = (form, name) => {
            form.connect(element, name);
            return element;
        };
        return element;
    }

    const fieldSources = new WeakMap(); // Functions that show again the current value of a field

    /** Shows again the value of the signals of a field. */
    function syncField(element) {
        fieldSources.get(element)?.forEach(show => show());
    }

    /** Like bind(), and remembers the value for syncField(). */
    function bindField(element, value, show) {
        bind(element, value, show);
        if (typeof value !== "function") return;

        const sources = fieldSources.get(element) ?? [];
        sources.push(() => show(untracked(value)));
        fieldSources.set(element, sources);
    }

    /** Adds $value(). */
    function addValue(element) {
        element.$value = (value) => {
            bindField(element, value, content => showText(element, String(content ?? "")));
            return element;
        };
        return element;
    }

    /** Adds $checked(). */
    function addChecked(element) {
        element.$checked = (value) => {
            bindField(element, value, (isChecked) => { element.checked = Boolean(isChecked); });
            return element;
        };
        return element;
    }

    /** Changes the text of a field without moving the cursor or getting in the way of the user. */
    function showText(element, text) {
        if (element.value === text) return; // Setting the same text would move the cursor

        // While a number is being typed, "-" or "1.0" are not mistakes to correct
        if (element.type === "number" && document.activeElement === element) {
            const isSameNumber = element.value !== "" && text !== "" && Number(element.value) === Number(text);
            if (isSameNumber || element.validity.badInput) return;
        }

        const { selectionStart } = element;
        const removedLength = element.value.length - text.length;
        element.value = text;

        if (typeof selectionStart === "number" && document.activeElement === element) {
            const position = Math.max(0, selectionStart - Math.max(0, removedLength));
            element.setSelectionRange(position, position);
        }
    }

    // ---------------------------------------------------------------------------
    // Builders
    // ---------------------------------------------------------------------------

    const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

    /**
     * Creates any element, including SVG and custom elements, for the ones without a builder.
     * @param {string} name - For example "fieldset", "svg" or "my-element".
     * @param {...Child} children
     * @returns {Container}
     */
    function tag(name, ...children) {
        const element = document.createElement(name);
        const isHtml = !(element instanceof HTMLUnknownElement);
        return addAppend(addSharedMethods(isHtml ? element : document.createElementNS(SVG_NAMESPACE, name)), children);
    }

    /**
     * Creates a generic container.
     * @param {...Child} children
     * @returns {Container}
     */
    function div(...children) {
        return createParent("div", children);
    }

    /**
     * Creates a header container.
     * @param {...Child} children
     * @returns {Container}
     */
    function header(...children) {
        return createParent("header", children);
    }

    /**
     * Creates a navigation container.
     * @param {...Child} children
     * @returns {Container}
     */
    function nav(...children) {
        return createParent("nav", children);
    }

    /**
     * Creates the main content container.
     * @param {...Child} children
     * @returns {Container}
     */
    function main(...children) {
        return createParent("main", children);
    }

    /**
     * Creates a section container.
     * @param {...Child} children
     * @returns {Container}
     */
    function section(...children) {
        return createParent("section", children);
    }

    /**
     * Creates a sidebar container.
     * @param {...Child} children
     * @returns {Container}
     */
    function aside(...children) {
        return createParent("aside", children);
    }

    /**
     * Creates a footer container.
     * @param {...Child} children
     * @returns {Container}
     */
    function footer(...children) {
        return createParent("footer", children);
    }

    /**
     * Creates an unordered list.
     * @param {...Child} children
     * @returns {Container}
     */
    function ul(...children) {
        return createParent("ul", children);
    }

    /**
     * Creates an ordered list.
     * @param {...Child} children
     * @returns {Container}
     */
    function ol(...children) {
        return createParent("ol", children);
    }

    /**
     * Creates a list item.
     * @param {...Child} children
     * @returns {Container}
     */
    function li(...children) {
        return createParent("li", children);
    }

    /**
     * Creates a preformatted text block.
     * @param {...Child} children
     * @returns {Container}
     */
    function pre(...children) {
        return createParent("pre", children);
    }

    /**
     * Creates a code fragment.
     * @param {...Child} children
     * @returns {Container}
     */
    function code(...children) {
        return createParent("code", children);
    }

    /**
     * Creates a strong text fragment.
     * @param {...Child} children
     * @returns {Container}
     */
    function strong(...children) {
        return createParent("strong", children);
    }

    /**
     * Creates an inline container.
     * @param {...Child} children
     * @returns {Container}
     */
    function span(...children) {
        return createParent("span", children);
    }

    /**
     * Creates a level 1 heading.
     * @param {...Child} children
     * @returns {Container}
     */
    function h1(...children) {
        return createParent("h1", children);
    }

    /**
     * Creates a level 2 heading.
     * @param {...Child} children
     * @returns {Container}
     */
    function h2(...children) {
        return createParent("h2", children);
    }

    /**
     * Creates a level 3 heading.
     * @param {...Child} children
     * @returns {Container}
     */
    function h3(...children) {
        return createParent("h3", children);
    }

    /**
     * Creates a level 4 heading.
     * @param {...Child} children
     * @returns {Container}
     */
    function h4(...children) {
        return createParent("h4", children);
    }

    /**
     * Creates a paragraph.
     * @param {...Child} children
     * @returns {Container}
     */
    function p(...children) {
        return createParent("p", children);
    }

    /**
     * @typedef {Object} AnchorMethods
     * @property {(...children: Child[]) => Anchor} $append - Adds children at the end.
     * @property {(url: Reactive<string>) => Anchor} $href - Sets the address of the link.
     * @property {(target: Reactive<string>) => Anchor} $target - Sets where the link opens, such as "_blank".
     *
     * @typedef {Built<HTMLAnchorElement, AnchorMethods>} Anchor
     */

    /**
     * Creates a link.
     * @param {...Child} children
     * @returns {Anchor}
     */
    function a(...children) {
        return addProperties(createParent("a", children), { $href: "href", $target: "target" });
    }

    /**
     * @typedef {Object} ImgMethods
     * @property {(url: Reactive<string>) => Img} $src - Sets the address of the image.
     * @property {(text: Reactive<string>) => Img} $alt - Describes the image for those who cannot see it.
     *
     * @typedef {Built<HTMLImageElement, ImgMethods>} Img
     */

    /**
     * Creates an image.
     * @returns {Img}
     */
    function img() {
        return addProperties(createElement("img"), { $src: "src", $alt: "alt" });
    }

    /**
     * @typedef {Object} ButtonMethods
     * @property {(...children: Child[]) => Button} $append - Adds children at the end.
     * @property {(handler: (event: MouseEvent) => void) => Button} $onClick - Runs when it is clicked. Repeating it adds another handler.
     *
     * @typedef {Built<HTMLButtonElement, ButtonMethods>} Button
     */

    /**
     * Creates a button.
     * @param {...Child} children
     * @returns {Button}
     */
    function button(...children) {
        return addHandlers(createParent("button", children), { $onClick: "onclick" });
    }

    /**
     * @typedef {Object} FormMethods
     * @property {(...children: Child[]) => Form} $append - Adds children at the end.
     * @property {(handler: (event: SubmitEvent) => void) => Form} $onSubmit - Runs when the form is sent, which does not reload the page.
     *
     * @typedef {Built<HTMLFormElement, FormMethods>} Form
     */

    /**
     * Creates a form. Its submit handler replaces the page load that browsers do by default.
     * @param {...Child} children
     * @returns {Form}
     */
    function form(...children) {
        const element = createParent("form", children);

        element.$onSubmit = (handler) => {
            addHandler(element, "onsubmit", handler, event => event.preventDefault());
            return element;
        };

        return element;
    }

    /**
     * @typedef {Object} LabelMethods
     * @property {(...children: Child[]) => Label} $append - Adds children at the end.
     * @property {(fieldId: Reactive<string>) => Label} $for - Sets the id of the field it describes.
     *
     * @typedef {Built<HTMLLabelElement, LabelMethods>} Label
     */

    /**
     * Creates a form label.
     * @param {...Child} children
     * @returns {Label}
     */
    function label(...children) {
        return addProperties(createParent("label", children), { $for: "htmlFor" });
    }

    /**
     * @typedef {Object} InputMethods
     * @property {(form: FormConnection, name: string) => Input} $field - Connects it with a form of createForm().
     * @property {(value: Reactive<string | number>) => Input} $value - Sets the value. With a signal, the field always shows it.
     * @property {(text: Reactive<string>) => Input} $placeholder - Sets the text shown while it is empty.
     * @property {(type: Reactive<string>) => Input} $type - Sets the type, such as "email" or "checkbox".
     * @property {(isChecked: Reactive<boolean>) => Input} $checked - Marks or unmarks a checkbox. With a signal, it always shows it.
     * @property {(handler: (event: any) => void) => Input} $onInput - Runs with each change, while the user writes.
     * @property {(handler: (event: any) => void) => Input} $onChange - Runs when the user finishes changing the value.
     * @property {(handler: (event: KeyboardEvent) => void) => Input} $onKeyDown - Runs when a key is pressed.
     *
     * @typedef {Built<HTMLInputElement, InputMethods>} Input
     */

    /**
     * Creates an input field.
     * @returns {Input}
     */
    function input() {
        const element = addValue(createElement("input"));
        addProperties(addChecked(element), { $placeholder: "placeholder", $type: "type" });
        return addFieldHandlers(addField(element), { $onInput: "oninput", $onChange: "onchange", $onKeyDown: "onkeydown" });
    }

    /**
     * @typedef {Object} TextareaMethods
     * @property {(form: FormConnection, name: string) => Textarea} $field - Connects it with a form of createForm().
     * @property {(value: Reactive<string | number>) => Textarea} $value - Sets the value. With a signal, the field always shows it.
     * @property {(text: Reactive<string>) => Textarea} $placeholder - Sets the text shown while it is empty.
     * @property {(handler: (event: any) => void) => Textarea} $onInput - Runs with each change, while the user writes.
     * @property {(handler: (event: any) => void) => Textarea} $onChange - Runs when the user finishes changing the value.
     * @property {(handler: (event: KeyboardEvent) => void) => Textarea} $onKeyDown - Runs when a key is pressed.
     *
     * @typedef {Built<HTMLTextAreaElement, TextareaMethods>} Textarea
     */

    /**
     * Creates a multi-line text field.
     * @returns {Textarea}
     */
    function textarea() {
        const element = addValue(createElement("textarea"));
        addProperties(element, { $placeholder: "placeholder" });
        return addFieldHandlers(addField(element), { $onInput: "oninput", $onChange: "onchange", $onKeyDown: "onkeydown" });
    }

    /**
     * @typedef {Object} SelectMethods
     * @property {(form: FormConnection, name: string) => Select} $field - Connects it with a form of createForm().
     * @property {(...children: Child[]) => Select} $append - Adds children at the end.
     * @property {(value: Reactive<string | number>) => Select} $value - Sets the value. With a signal, the field always shows it.
     * @property {(handler: (event: any) => void) => Select} $onChange - Runs when the user finishes changing the value.
     *
     * @typedef {Built<HTMLSelectElement, SelectMethods>} Select
     */

    /**
     * Creates a drop-down list. Its children are option() elements.
     * @param {...Child} children
     * @returns {Select}
     */
    function select(...children) {
        const element = addValue(createParent("select", children));
        const setValue = element.$value;

        element.$value = (value) => {
            setValue(value);

            // The option of the current value may be added later, for example after loading the list
            if (typeof value === "function") {
                const observer = new MutationObserver(() => { element.value = String(untracked(value) ?? ""); });
                observer.observe(element, { childList: true, subtree: true });
            }
            return element;
        };

        return addFieldHandlers(addField(element), { $onChange: "onchange" });
    }

    /**
     * @typedef {Object} OptionMethods
     * @property {(...children: Child[]) => Option} $append - Adds children at the end.
     * @property {(value: Reactive<string | number>) => Option} $value - Sets the value. With a signal, the field always shows it.
     *
     * @typedef {Built<HTMLOptionElement, OptionMethods>} Option
     */

    /**
     * Creates an option of a select().
     * @param {...Child} children
     * @returns {Option}
     */
    function option(...children) {
        return addProperties(createParent("option", children), { $value: "value" });
    }

    /**
     * Creates a table.
     * @param {...Child} children
     * @returns {Container}
     */
    function table(...children) {
        return createParent("table", children);
    }

    /**
     * Creates a table header group.
     * @param {...Child} children
     * @returns {Container}
     */
    function thead(...children) {
        return createParent("thead", children);
    }

    /**
     * Creates a table body group.
     * @param {...Child} children
     * @returns {Container}
     */
    function tbody(...children) {
        return createParent("tbody", children);
    }

    /**
     * Creates a table row.
     * @param {...Child} children
     * @returns {Container}
     */
    function tr(...children) {
        return createParent("tr", children);
    }

    /**
     * Creates a table header cell.
     * @param {...Child} children
     * @returns {Container}
     */
    function th(...children) {
        return createParent("th", children);
    }

    /**
     * @typedef {Object} TableCellMethods
     * @property {(...children: Child[]) => TableCell} $append - Adds children at the end.
     * @property {(columns: Reactive<number>) => TableCell} $colSpan - Sets how many columns the cell takes.
     *
     * @typedef {Built<HTMLTableCellElement, TableCellMethods>} TableCell
     */

    /**
     * Creates a table cell.
     * @param {...Child} children
     * @returns {TableCell}
     */
    function td(...children) {
        return addProperties(createParent("td", children), { $colSpan: "colSpan" });
    }

    /**
     * @typedef {Object} DialogMethods
     * @property {(...children: Child[]) => Dialog} $append - Adds children at the end.
     *
     * @typedef {Built<HTMLDialogElement, DialogMethods>} Dialog
     */

    /**
     * Creates a native dialog. Open it with showModal() and close it with close().
     * @param {...Child} children
     * @returns {Dialog}
     */
    function dialog(...children) {
        return createParent("dialog", children);
    }

    // ---------------------------------------------------------------------------
    // Apps
    // ---------------------------------------------------------------------------

    const mountedApps = new Map();

    /**
     * Mounts a component in the page. The component runs only once: use signals to change what it shows.
     * @param {() => Child} component - The root component function.
     * @param {string} selector - The CSS selector for the root element. Defaults to "#app".
     * @returns {() => void} Removes the app from the page.
     */
    function newApp(component, selector = "#app") {
        const root = document.querySelector(selector);
        if (!root) {
            console.warn(`hui: root element "${selector}" not found`);
            return () => {};
        }

        mountedApps.get(root)?.();

        const scope = runAs(null, null, createScope);
        const content = document.createDocumentFragment();
        try {
            runAs(null, scope, () => appendChildren(content, [component()]));
        } catch (reason) {
            // An error in one app must not stop the others
            console.error(reason);
            dispose(scope);
            content.replaceChildren();
        }
        root.replaceChildren(content);

        /** Removes the app, with its effects and cleanups. */
        function unmount() {
            if (scope.isDisposed) return;
            dispose(scope);
            root.replaceChildren();
            mountedApps.delete(root);
        }

        mountedApps.set(root, unmount);
        return unmount;
    }

    /**
     * Removed in v2.
     * @deprecated Use signals.
     */
    function render() {
        throw new Error("hui: render() was removed in v2. Keep your state in signal() and the page updates itself, or load hui-v1.js instead. See docs.html#migration");
    }

    const publicNames = {
        signal, computed, effect, onCleanup, untracked, flushUpdates, each, when, newApp,
        tag, guard,
        div, header, nav, main, section, aside, footer, ul, ol,
        li, pre, code, strong, span, h1, h2, h3, h4,
        p, a, img, button, form, label, input, textarea, select,
        option, table, thead, tbody, tr, th, td, dialog, render
    };

    // Only for hui-dev.js, so it is not listed with the public names
    Object.defineProperty(publicNames, "setInspector", { value: (nextInspector) => { inspector = nextInspector; } });
    return publicNames;
}

// If a page loads hui twice, the first copy wins: signals only work within the same copy
globalThis.hui ??= createHui();

var {
    signal, computed, effect, onCleanup, untracked, flushUpdates, each, when, newApp,
    tag,
    div, header, nav, main, section, aside, footer, ul, ol,
    li, pre, code, strong, span, h1, h2, h3, h4,
    p, a, img, button, form, label, input, textarea, select,
    option, table, thead, tbody, tr, th, td, dialog, render
} = /** @type {ReturnType<typeof createHui>} */ (globalThis.hui);

// Added in v2.1. Unlike var, this lets a script written for v2.0 declare its own "guard"
/** @type {ReturnType<typeof createHui>["guard"]} */
globalThis.guard = globalThis.hui.guard;
