// hui: reactive HTML UI without a build step.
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
 * The value of an attribute. null, undefined and false remove it; true leaves it empty.
 * @typedef {Reactive<string | number | boolean | null | undefined>} AttributeValue
 */

/**
 * The classes and attributes of an element, as the first argument of its builder: div({ class: "p-4", title: "Menu" }, ...children).
 * It accepts any attribute. Events, values and styles have methods, such as $onClick(), $value() and $style().
 * @typedef {{
 *     class?: Reactive<string | false | null | undefined>,
 *     id?: AttributeValue,
 *     title?: AttributeValue,
 *     role?: AttributeValue,
 *     hidden?: AttributeValue,
 *     tabindex?: AttributeValue,
 *     lang?: AttributeValue,
 *     "aria-label"?: AttributeValue,
 *     "aria-labelledby"?: AttributeValue,
 *     "aria-describedby"?: AttributeValue,
 *     "aria-hidden"?: AttributeValue,
 *     "aria-live"?: AttributeValue,
 *     className?: never,
 *     htmlFor?: never,
 *     style?: never,
 *     [event: `on${string}`]: never,
 *     [method: `$${string}`]: never,
 *     [name: string]: AttributeValue
 * }} Attributes
 */

/** @typedef {{ disabled?: AttributeValue, name?: AttributeValue, required?: AttributeValue, value?: never, checked?: never }} FieldAttributes */

/** @typedef {{ href?: AttributeValue, target?: AttributeValue, rel?: AttributeValue, download?: AttributeValue }} AnchorAttributes */
/** @typedef {{ src?: AttributeValue, alt?: AttributeValue, width?: AttributeValue, height?: AttributeValue, loading?: AttributeValue }} ImgAttributes */
/** @typedef {{ type?: AttributeValue, disabled?: AttributeValue, name?: AttributeValue, value?: AttributeValue }} ButtonAttributes */
/** @typedef {{ novalidate?: AttributeValue, autocomplete?: AttributeValue, action?: AttributeValue, method?: AttributeValue }} FormAttributes */
/** @typedef {{ for?: AttributeValue }} LabelAttributes */
/** @typedef {FieldAttributes & { type?: AttributeValue, placeholder?: AttributeValue, min?: AttributeValue, max?: AttributeValue, step?: AttributeValue, minlength?: AttributeValue, maxlength?: AttributeValue, pattern?: AttributeValue, accept?: AttributeValue, multiple?: AttributeValue, readonly?: AttributeValue, autocomplete?: AttributeValue, autofocus?: AttributeValue, list?: AttributeValue }} InputAttributes */
/** @typedef {FieldAttributes & { placeholder?: AttributeValue, rows?: AttributeValue, cols?: AttributeValue, minlength?: AttributeValue, maxlength?: AttributeValue, readonly?: AttributeValue, autofocus?: AttributeValue }} TextareaAttributes */
/** @typedef {FieldAttributes & { multiple?: AttributeValue, size?: AttributeValue }} SelectAttributes */
/** @typedef {{ value?: AttributeValue, disabled?: AttributeValue }} OptionAttributes */
/** @typedef {{ colspan?: AttributeValue, rowspan?: AttributeValue, scope?: AttributeValue }} CellAttributes */

/**
 * What a builder receives: its classes and attributes, which are optional, and its children. A are the attributes of its own.
 * @template [A={}]
 * @typedef {[attributes?: (Attributes & A) | Child, ...children: Child[]]} Content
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
 * @property {(classes: AnimationClasses) => Built<E, M>} $animate - Animates it when it appears and when it leaves, with classes of your CSS.
 */

/**
 * The animations of an element. The classes are yours, and hui only decides when to add and remove them.
 * @typedef {Object} AnimationClasses
 * @property {string} [enter] - Added when it appears, and removed when its animation ends.
 * @property {string} [leave] - Added when when(), each() or a function stop showing it, which wait for the animation before removing it.
 */

/**
 * @template E, M
 * @typedef {E & M & SharedMethods<E, M>} Built
 */

/** @typedef {{ connect(element: HTMLElement, name: string): void }} FormConnection */
/** @typedef {{ $append: (...children: Child[]) => Container }} ContainerMethods */
/** @typedef {Built<HTMLElement, ContainerMethods>} Container */

// The next ones are internal: how hui remembers what depends on what

/**
 * The inside of a signal.
 * @template [T=unknown]
 * @typedef {Object} SignalNode
 * @property {T} value
 * @property {Set<ObserverNode>} observers - The computeds and effects that read it.
 */

/**
 * An owner: what is created inside it is disposed with it.
 * @typedef {Object} Scope
 * @property {Set<Scope>} children - The scopes created inside it.
 * @property {(() => void)[]} cleanups - The functions of onCleanup().
 * @property {Scope | null} owner - The scope that contains it.
 * @property {boolean} isDisposed
 * @property {((reason: unknown) => void) | null} [handleError] - Only in the scope of a guard(): shows its fallback.
 */

/**
 * The inside of a computed() or an effect(). createObserver() explains each field.
 * @typedef {Scope & SignalNode & {
 *     id: number,
 *     run: () => unknown,
 *     isEffect: boolean,
 *     state: number,
 *     isRunning: boolean,
 *     error: { reason: unknown } | null,
 *     sources: Set<SignalNode | ObserverNode>,
 *     target: Node | null
 * }} ObserverNode
 */

/**
 * How hui-dev.js follows a request. Only its first end counts.
 * @typedef {Object} RequestReport
 * @property {(reason: unknown) => void} retried - It failed, and will be tried again.
 * @property {() => void} shared - Another part of the page waits for the same request.
 * @property {(state: "done" | "failed" | "cancelled" | "closed", reason?: unknown) => void} finished
 */

/**
 * What the core and the optional files tell to hui-dev.js.
 * @typedef {Object} Inspector
 * @property {(node: object, list?: ObserverNode | null) => void} created - A signal, a scope, or anything that starts requests. The list is the effect of each(), for the signal of a row.
 * @property {(node: SignalNode, previous: unknown, value: unknown) => void} changed
 * @property {(node: ObserverNode) => void} ran
 * @property {(scope: Scope, reason: unknown) => void} failed
 * @property {() => void} flushing - An update of the page starts.
 * @property {() => void} flushed - It has ended.
 * @property {(message: string) => void} warned
 * @property {(kind: "load" | "load more" | "save" | "check" | "connection", creator: object, details?: { source?: unknown, isCached?: boolean }) => RequestReport | undefined} requested - The creator was passed to created() before. isCached: old data is shown meanwhile.
 */

/**
 * A row of each().
 * @template T
 * @typedef {Object} Row
 * @property {SignalNode<T>} node - The signal that its view receives.
 * @property {Scope} scope
 * @property {Element | Comment} element
 * @property {Record<string, unknown> | null} copy - The fields of the item, to notice if they change.
 * @property {boolean} hasFailed - Its view failed, and the element is only a mark.
 */

/**
 * An element while its methods are being added.
 * @typedef {HTMLElement & Record<string, any>} UnfinishedElement
 */

/** @typedef {(event: Event) => unknown} Handler */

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
    const MAX_LEAVE_TIME = 5000; // Milliseconds. An animation that never ends must not leave its element in the page

    /** @type {ObserverNode | null} */
    let currentObserver = null; // Computed or effect that is reading signals
    /** @type {Scope | null} */
    let currentOwner = null; // Effect, row or app that disposes what is created inside it
    let nextNodeId = 0;
    /** @type {Set<ObserverNode>} */
    const pendingEffects = new Set();
    let isUpdateScheduled = false;

    /**
     * What hui-dev.js needs to know. Without it, this is null and costs nothing.
     * @type {Inspector | null}
     */
    let inspector = null;

    /**
     * Explains a mistake in the console, and in the panel of hui-dev.js if it is loaded.
     * @param {string} message
     * @param {...unknown} values - What it is about.
     */
    function warn(message, ...values) {
        console.warn(message, ...values);
        inspector?.warned(message);
    }

    /**
     * Creates a value that updates whatever reads it.
     * Replace the value with set() or update(): changing an object or array in place goes unnoticed.
     * @template T
     * @param {T} initialValue
     * @returns {Signal<T>}
     */
    function signal(initialValue) {
        /** @type {SignalNode<T>} */
        const node = { value: initialValue, observers: new Set() };
        inspector?.created(node);
        let hasWarned = false;

        const read = () => {
            track(node);
            return node.value;
        };

        read.peek = () => node.value;

        read.set = (/** @type {T} */ value) => {
            if (Object.is(node.value, value)) {
                if (typeof value === "object" && value !== null && !hasWarned) {
                    hasWarned = true;
                    warn("hui: a signal received the same object it already had, so the page will not change. If you modified it in place, pass a copy instead: list.update(items => [...items, item])", value);
                }
                return;
            }
            inspector?.changed(node, node.value, value);
            node.value = value;
            for (const observer of node.observers) markOutdated(observer, DIRTY);
        };

        read.update = (/** @type {(value: T) => T} */ change) => read.set(change(node.value));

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
            return /** @type {T} */ (node.value);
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

    /**
     * Makes a signal warn when it is used as text. "Hi " + name is an easy mistake: it shows the current value, but that text never changes.
     * @template {{ (): unknown, peek: () => unknown }} R
     * @param {R} read
     * @returns {R}
     */
    function explainText(read) {
        let hasWarned = false;
        read.toString = () => {
            if (!hasWarned) {
                hasWarned = true;
                warn("hui: a signal was used as text, so that text will not change. Pass the signal itself, p(\"Hi \", name), or a function that reads it, p(() => `Hi ${name()}`)");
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

    /**
     * An effect that knows which node of the page it keeps up to date, so that hui-dev.js can point at it.
     * @param {() => void} run
     * @param {Node | null} target
     * @returns {() => void} Stops the effect.
     */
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
        inspector?.flushing();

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
     * @returns {Scope}
     */
    function createScope() {
        /** @type {Scope} */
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
     * @param {() => unknown} run
     * @param {boolean} isEffect
     * @param {Node | null} [target]
     * @returns {ObserverNode}
     */
    function createObserver(run, isEffect, target = null) {
        /** @type {ObserverNode} */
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

    /**
     * Runs a function with an observer, which will subscribe to the signals it reads, and an owner, for what it creates. Then, it restores the previous ones.
     * @template T
     * @param {ObserverNode | null} observer
     * @param {Scope | null} owner
     * @param {() => T} run
     * @returns {T}
     */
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

    /**
     * Subscribes the current observer to a signal or computed that it is reading.
     * @param {SignalNode | ObserverNode} source
     */
    function track(source) {
        if (!currentObserver) return;
        if (currentObserver.isEffect && currentObserver.isDisposed) return; // Stopped while running
        source.observers.add(currentObserver);
        currentObserver.sources.add(source);
    }

    /**
     * Tells a node that something it reads has changed (DIRTY), or may have (CHECK), and tells those that read it.
     * Effects wait in a queue, which is emptied right after the current code.
     * @param {ObserverNode} node
     * @param {number} state - CHECK or DIRTY.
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
     * @param {ObserverNode} node
     */
    function refresh(node) {
        if (node.isRunning) {
            if (node.isEffect) return;
            throw new Error("hui: a computed() cannot read itself");
        }
        if (node.isEffect && node.isDisposed) return;

        if (node.state === CHECK) {
            for (const source of node.sources) {
                if ("run" in source) refresh(source); // Marks this node as DIRTY if its value changes
                if (/** @type {number} */ (node.state) === DIRTY) break;
            }
        }

        const mustRun = node.state === DIRTY;
        node.state = CLEAN;
        if (mustRun) runObserver(node);
    }

    /**
     * Runs a computed or effect: disposes what its last run created, forgets its signals and reads them again.
     * @param {ObserverNode} node
     */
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

    /**
     * Logs an error, and passes it to the closest guard().
     * @param {Scope} scope - Where it happened.
     * @param {unknown} reason
     */
    function reportError(scope, reason) {
        console.error(reason);
        inspector?.failed(scope, reason);
        for (let owner = /** @type {Scope | null} */ (scope); owner; owner = owner.owner) {
            if (owner.handleError) {
                owner.handleError(reason);
                return;
            }
        }
    }

    /**
     * Forgets the signals that a node reads.
     * @param {ObserverNode} node
     */
    function unsubscribe(node) {
        for (const source of node.sources) source.observers.delete(node);
        node.sources.clear();
    }

    /**
     * Disposes everything inside a scope, and runs its cleanups. The scope can be used again.
     * @param {Scope} scope
     */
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

    /**
     * Closes a scope for good, with everything inside it. mustDetach is false when its owner is being emptied anyway.
     * @param {Scope | ObserverNode} scope
     * @param {boolean} [mustDetach]
     */
    function dispose(scope, mustDetach = true) {
        if (scope.isDisposed) return;
        scope.isDisposed = true;
        if (mustDetach) scope.owner?.children.delete(scope);
        clearScope(scope);

        if (!("run" in scope)) return;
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
        /** @type {Map<unknown, Row<T>>} */
        let rows = new Map();
        let hasWarned = false;
        /** @type {ObserverNode | null} */
        let listEffect = null; // Only for hui-dev.js: which list each row belongs to

        /**
         * Creates the element of an item, with a scope of its own. If the view fails, a comment takes its place.
         * @param {T} item
         * @returns {Row<T>}
         */
        function createRow(item) {
            const scope = createScope();
            /** @type {SignalNode<T>} */
            const node = { value: item, observers: new Set() };
            inspector?.created(node, listEffect);
            try {
                const element = runAs(null, scope, () => view(createRowSignal(node)));
                if (!(element instanceof Element)) throw new Error("hui: the view of each() must return one element");
                return { node, scope, element, copy: copyFields(item), hasFailed: false };
            } catch (reason) {
                reportError(scope, reason);
                return { node, scope, element: document.createComment("error"), copy: null, hasFailed: true };
            }
        }

        /**
         * Gives a new item to an existing row, which keeps its element.
         * @param {Row<T>} row
         * @param {T} item
         * @returns {Row<T>} The same row, or another one if its view had failed.
         */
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

        /**
         * Warns if an item was modified in place, which hui cannot notice.
         * @param {Row<T>} row
         * @param {T} item
         */
        function warnIfChanged({ copy }, item) {
            if (hasWarned || !copy) return;
            const fields = /** @type {Record<string, unknown>} */ (item);
            const changedField = Object.keys(fields).find(name => !Object.is(fields[name], copy[name]));
            if (changedField === undefined) return;

            hasWarned = true;
            warn(`hui: "${changedField}" was changed inside an item of each(), so its row will not change. Replace the item instead: list.update(items => items.map(item => item.id === id ? { ...item, ${changedField}: value } : item))`, item);
        }

        // Rows outlive each update, so they belong to the list and not to its effect
        const listScope = createScope();
        inspector?.created(listScope);

        return createRegion((start, end) => {
            listEffect = currentObserver;
            const list = typeof items === "function" ? items() : items;

            runAs(null, listScope, () => {
                const activeElement = /** @type {HTMLElement} */ (document.activeElement);
                const parent = /** @type {ParentNode} */ (end.parentNode);
                /** @type {typeof rows} */
                const nextRows = new Map();

                for (const item of list) {
                    const key = getKey(item);
                    if (nextRows.has(key)) {
                        const error = new Error(`hui: each() found a repeated key: ${String(key)}`);
                        console.error(error);
                        inspector?.warned(error.message);
                        continue;
                    }

                    const row = rows.get(key);
                    nextRows.set(key, row ? updateRow(row, item) : createRow(item));
                }

                const oldRows = [...rows].filter(([key]) => !nextRows.has(key)).map(([, row]) => row);
                for (const { scope } of oldRows) dispose(scope);
                removeNodes(oldRows.map(({ element }) => element));

                let next = start.nextSibling;
                for (const { element } of nextRows.values()) {
                    while (next && leavingNodes.has(next)) next = next.nextSibling;
                    if (next && element === next) next = next.nextSibling;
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

    /**
     * Copies the fields of an item, to notice if they change. Only of plain objects: reading the fields of others could run code of the app.
     * @param {unknown} item
     * @returns {Record<string, unknown> | null}
     */
    function copyFields(item) {
        const isPlain = typeof item === "object" && item !== null && Object.getPrototypeOf(item) === Object.prototype;
        return isPlain ? { ...item } : null;
    }

    /**
     * Creates the signal that a row receives. Writing item.name instead of item().name is an easy mistake, so it is explained.
     * @template T
     * @param {SignalNode<T>} node
     * @returns {ReadonlySignal<T>}
     */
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
                return /** @type {any} */ (target)[property];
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
        const failure = signal(/** @type {{ reason: unknown } | null} */ (null));
        const retry = () => failure.set(null);

        return createContent(() => {
            const owner = /** @type {Scope} */ (currentOwner);
            const currentFailure = failure();
            if (currentFailure) {
                owner.handleError = null; // An error of the fallback belongs to the outer guard
                return untracked(() => fallback(currentFailure.reason, retry));
            }

            owner.handleError = (reason) => {
                if (!failure.peek()) failure.set({ reason });
            };
            return untracked(view);
        });
    }

    /**
     * Creates two marks, which are empty comments, and an effect that keeps up to date what is between them.
     * @param {(start: Comment, end: Comment) => void} update
     * @returns {DocumentFragment}
     */
    function createRegion(update) {
        const start = document.createComment("");
        const end = document.createComment("");
        const region = document.createDocumentFragment();
        region.append(start, end);
        createEffect(() => update(start, end), start);
        return region;
    }

    /**
     * Creates a region that shows what a function returns. It replaces its nodes, except if it only has to change a text.
     * @param {() => Child} getContent
     * @returns {DocumentFragment}
     */
    function createContent(getContent) {
        return createRegion((start, end) => {
            /** @type {ChildNode[]} */
            const nodes = [];
            for (let node = start.nextSibling; node && node !== end; node = node.nextSibling) {
                if (!leavingNodes.has(node)) nodes.push(node);
            }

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
                removeNodes(nodes);
                throw reason;
            }

            const restoreFocus = captureFocus(nodes);
            const nextNodes = [...next.childNodes];
            removeNodes(nodes);
            end.before(next);
            restoreFocus?.(nextNodes);
        });
    }

    /**
     * Adds children to an element. Functions and signals become a region; null, undefined and booleans are skipped.
     * @param {Element | DocumentFragment} parent
     * @param {Child[]} children
     */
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
     * @param {Node[]} nodes
     * @returns {((nextNodes: Node[]) => void) | null} Null if none of them contains the focus.
     */
    function captureFocus(nodes) {
        // It can be any element, but only the ones with text have a selection
        const active = /** @type {HTMLInputElement} */ (document.activeElement);
        const rootIndex = nodes.findIndex(node => node.contains(active));
        if (rootIndex === -1) return null;

        /** @type {number[]} */
        const path = [];
        for (let node = /** @type {ChildNode} */ (active); node !== nodes[rootIndex];) {
            const parent = /** @type {ParentNode & ChildNode} */ (node.parentNode);
            path.unshift([...parent.childNodes].indexOf(node));
            node = parent;
        }

        const isField = active.matches("input, select, textarea");
        const { selectionStart, selectionEnd, selectionDirection } = active;

        return (nextNodes) => {
            const target = /** @type {HTMLInputElement} */ (path.reduce((node, index) => node?.childNodes[index], nextNodes[rootIndex]));
            if (!(target instanceof HTMLElement) || target.tagName !== active.tagName || target.type !== active.type) return;

            // Another text means another action
            if (!isField && target.textContent !== active.textContent) return;

            target.focus({ preventScroll: true });

            // Only text fields have a cursor position
            if (typeof selectionStart === "number") {
                target.setSelectionRange(selectionStart, selectionEnd, selectionDirection ?? undefined);
            }
        };
    }

    // ---------------------------------------------------------------------------
    // Animations
    // ---------------------------------------------------------------------------

    /** @type {WeakMap<Node, AnimationClasses>} */
    const animations = new WeakMap(); // The ones of $animate()
    /** @type {WeakSet<Node>} */
    const leavingNodes = new WeakSet(); // Still in the page until their animation ends, but no longer part of its content

    /** Whether the user can see animations, and wants to. */
    function canAnimate() {
        return !document.hidden && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }

    /**
     * Separates the names of some classes.
     * @param {unknown} classes
     * @returns {string[]}
     */
    function splitClasses(classes) {
        return String(classes || "").split(/\s+/).filter(name => name !== "");
    }

    /** @type {Map<Element, () => void>} */
    const endedEntries = new Map(); // What to do with the elements whose entry ended, all together in the next frame

    /**
     * Animates an element that was just created. The class starts the animation when the element gets into the page,
     * and is removed when it ends: otherwise, moving the element would start it again.
     * @param {Element} element
     * @param {string} classes
     */
    function animateEntry(element, classes) {
        if (!canAnimate()) return;
        const names = splitClasses(classes);
        element.classList.add(...names);

        const handleEnd = (/** @type {Event} */ event) => {
            if (event.target !== element) return; // The animation of something inside it
            if (endedEntries.size === 0) requestAnimationFrame(finishEntries);
            endedEntries.set(element, () => {
                element.classList.remove(...names);
                element.removeEventListener("animationend", handleEnd);
                element.removeEventListener("animationcancel", handleEnd);
            });
        };
        element.addEventListener("animationend", handleEnd);
        element.addEventListener("animationcancel", handleEnd);
    }

    /** Removes the entering classes, except from the elements that still have another animation: they will end later. */
    function finishEntries() {
        const running = document.getAnimations().filter(({ playState }) => playState === "running");
        const busy = new Set(running.map(({ effect }) => /** @type {KeyframeEffect} */ (effect).target));
        for (const [element, finish] of endedEntries) {
            if (!busy.has(element)) finish();
        }
        endedEntries.clear();
    }

    /**
     * Removes nodes from the page, after their leaving animation if they have one. Meanwhile they do not respond:
     * their signals are already disposed, and "inert" ignores clicks, the keyboard and screen readers.
     * @param {ChildNode[]} nodes
     */
    function removeNodes(nodes) {
        /** @type {Element[]} */
        const animated = [];
        for (const node of nodes) {
            const { enter, leave } = animations.get(node) ?? {};
            if (!leave || !(node instanceof Element) || !node.isConnected || !canAnimate()) {
                node.remove();
                continue;
            }
            node.setAttribute("inert", "");
            node.classList.remove(...splitClasses(enter));
            node.classList.add(...splitClasses(leave));
            animated.push(node);
        }

        if (animated.length === 0) return;

        // Asking for all the animations once is much faster than asking each element for its own
        const root = /** @type {Document | ShadowRoot} */ (animated[0].getRootNode());
        /** @type {Map<Element, Animation[]>} */
        const running = new Map(animated.map(/** @returns {[Element, Animation[]]} */ node => [node, []]));
        for (const animation of root.getAnimations()) {
            const { target, pseudoElement } = /** @type {KeyframeEffect} */ (animation.effect);
            if (target && !pseudoElement && Number.isFinite(getEndTime(animation))) running.get(target)?.push(animation);
        }
        for (const [node, own] of running) removeAfter(node, own);
    }

    /**
     * The duration of an animation with its delay and repetitions, in milliseconds.
     * @param {Animation} animation
     */
    function getEndTime(animation) {
        return Number(animation.effect?.getComputedTiming().endTime ?? 0);
    }

    /**
     * Removes an element once its animations end. They may be paused, for example, so there is a limit of time.
     * @param {Element} element
     * @param {Animation[]} running
     */
    function removeAfter(element, running) {
        if (running.length === 0) {
            element.remove();
            return;
        }

        leavingNodes.add(element);
        const maxTime = Math.min(MAX_LEAVE_TIME, Math.max(...running.map(getEndTime)) + 100);
        const finish = () => {
            clearTimeout(timer);
            element.remove();
        };
        const timer = setTimeout(finish, maxTime);
        Promise.allSettled(running.map(animation => animation.finished)).then(finish);
    }

    // ---------------------------------------------------------------------------
    // Element methods
    // ---------------------------------------------------------------------------

    /**
     * Applies a value to an element now or, if it is a function, every time its signals change.
     * @template T
     * @param {Element} element
     * @param {Reactive<T>} value
     * @param {(value: T) => void} apply
     */
    function bind(element, value, apply) {
        if (typeof value === "function") createEffect(() => apply(/** @type {() => T} */ (value)()), element);
        else apply(value);
    }

    /**
     * Creates an HTML element with the shared methods, such as $class().
     * @template {UnfinishedElement} B - The builder that it will be, such as Button. Whoever calls it adds the methods that are missing.
     * @param {keyof HTMLElementTagNameMap} tagName
     * @returns {B}
     */
    function createElement(tagName) {
        return addSharedMethods(/** @type {B} */ (document.createElement(tagName)));
    }

    /**
     * Adds the methods that every builder has.
     * @template {UnfinishedElement} B
     * @param {B} element
     * @returns {B} The same element.
     */
    function addSharedMethods(element) {
        const built = /** @type {UnfinishedElement} */ (element);
        built.$class = (/** @type {Reactive<string>} */ classes) => {
            /** @type {string[]} */
            let current = [];
            bind(element, classes, (value) => {
                const next = splitClasses(value);
                element.classList.remove(...current.filter(name => !next.includes(name)));
                element.classList.add(...next);
                current = next;
            });
            return element;
        };

        built.$style = (/** @type {string} */ property, /** @type {Reactive<string>} */ value) => {
            bind(element, value, (text) => {
                if (property.startsWith("--")) element.style.setProperty(property, text);
                else /** @type {any} */ (element.style)[property] = text;
            });
            return element;
        };

        built.$attr = (/** @type {string} */ name, /** @type {Reactive<string | number | boolean | null | undefined>} */ value) => {
            bind(element, value, (content) => {
                if (content === null || content === undefined || content === false) element.removeAttribute(name);
                else element.setAttribute(name, content === true ? "" : String(content));
            });
            return element;
        };

        built.$on = (/** @type {string} */ event, /** @type {Handler} */ handler) => {
            element.addEventListener(event, handler);
            return element;
        };

        built.$animate = (/** @type {AnimationClasses} */ classes) => {
            animations.set(element, classes);
            if (classes.enter) animateEntry(element, classes.enter);
            return element;
        };

        addProperties(element, { $id: "id" });

        return element;
    }

    /** @type {Record<string, string>} */
    const ATTRIBUTE_NAMES = { className: "class", htmlFor: "for" }; // The ones that JavaScript calls differently
    /** @type {Record<string, string[]>} */
    const EVENT_METHODS = {
        button: ["$onClick"],
        form: ["$onSubmit"],
        input: ["$onInput", "$onChange", "$onKeyDown"],
        textarea: ["$onInput", "$onChange", "$onKeyDown"],
        select: ["$onChange"]
    };

    /**
     * Finds what to write instead of a name that is not a class or an attribute.
     * @param {string} tagName - In lower case.
     * @param {string} name
     * @returns {string | null} Null if the name is correct.
     */
    function findCorrection(tagName, name) {
        if (Object.hasOwn(ATTRIBUTE_NAMES, name)) return `"${ATTRIBUTE_NAMES[name]}"`;
        if (name === "style") return ".$style(property, value)";
        if (name.startsWith("$")) return `.${name}() after the element`;

        // A function here is a value that changes, so hui would run the handler right away
        if (/^on[a-z]/i.test(name)) {
            const method = EVENT_METHODS[tagName]?.find(method => method.toLowerCase() === `$${name.toLowerCase()}`);
            return method ? `.${method}(handler)` : `.$on("${name.slice(2).toLowerCase()}", handler)`;
        }

        // As attributes, they are only the initial value: they would stop changing once the user writes
        const isFieldValue = name === "value" && ["input", "textarea", "select"].includes(tagName);
        if (isFieldValue || (name === "checked" && tagName === "input")) return `${tagName}().$${name}(value)`;
        return null;
    }

    /**
     * Applies the classes and attributes that a builder received, if its first argument is an object with them.
     * @param {UnfinishedElement} element
     * @param {Content<any>} content - What the builder received.
     * @returns {Child[]} The rest: its children.
     */
    function takeAttributes(element, content) {
        const [attributes, ...children] = content;
        const prototype = typeof attributes === "object" && attributes !== null ? Object.getPrototypeOf(attributes) : undefined;
        if (prototype !== Object.prototype && prototype !== null) return content;

        const tagName = element.localName;
        for (const [name, value] of Object.entries(attributes)) {
            const correction = findCorrection(tagName, name);
            if (correction) throw new Error(`hui: "${name}" cannot go in the attributes of <${tagName}>. Use ${correction} instead`);

            if (name !== "class") element.$attr(name, value);
            else if (value) element.$class(value);
        }
        return children;
    }

    /**
     * Creates an element that accepts children.
     * @template {UnfinishedElement} B
     * @param {keyof HTMLElementTagNameMap} tagName
     * @param {Content<any>} content
     * @returns {B}
     */
    function createParent(tagName, content) {
        return addContent(createElement(tagName), content);
    }

    /**
     * Adds the classes, the attributes and the children that a builder received.
     * @template {UnfinishedElement} B
     * @param {B} element
     * @param {Content<any>} content
     * @returns {B} The same element.
     */
    function addContent(element, content) {
        return addAppend(element, takeAttributes(element, content));
    }

    /**
     * Creates an element without children, such as an input.
     * @template {UnfinishedElement} B
     * @param {keyof HTMLElementTagNameMap} tagName
     * @param {Attributes} [attributes]
     * @returns {B}
     */
    function createEmpty(tagName, attributes) {
        /** @type {B} */
        const element = createElement(tagName);
        takeAttributes(element, [attributes]);
        return element;
    }

    /**
     * Adds $append(), and appends the first children.
     * @template {UnfinishedElement} B
     * @param {B} element
     * @param {Child[]} children
     * @returns {B} The same element.
     */
    function addAppend(element, children) {
        /** @type {UnfinishedElement} */ (element).$append = (/** @type {Child[]} */ ...children) => {
            appendChildren(element, children);
            return element;
        };

        return element.$append(...children);
    }

    /**
     * Adds methods that set a property of the element: { $href: "href" }.
     * @template {UnfinishedElement} B
     * @param {B} element
     * @param {Record<string, string>} properties - For each method, the property that it sets.
     * @returns {B} The same element.
     */
    function addProperties(element, properties) {
        for (const [method, property] of Object.entries(properties)) {
            /** @type {any} */ (element)[method] = (/** @type {Reactive<unknown>} */ value) => {
                bind(element, value, (content) => { /** @type {any} */ (element)[property] = content; });
                return element;
            };
        }
        return element;
    }

    /** @type {WeakMap<HTMLElement, Record<string, Handler[]>>} */
    const handlerLists = new WeakMap(); // For each element, the functions of each event

    /**
     * Adds a handler to an event. It keeps the previous ones, for example the one of a component that wraps the element.
     * @param {HTMLElement} element
     * @param {string} property - Such as "onclick".
     * @param {Handler} handler
     * @param {(event: Event) => void} [finish] - Runs after all the handlers. Only the one of the first call is used.
     */
    function addHandler(element, property, handler, finish = () => {}) {
        const lists = handlerLists.get(element) ?? {};
        handlerLists.set(element, lists);
        if (lists[property]) {
            lists[property].push(handler);
            return;
        }

        const list = lists[property] = [handler];
        /** @type {any} */ (element)[property] = (/** @type {Event} */ event) => {
            /** @type {false | undefined} */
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

    /**
     * Adds methods that listen to an event: { $onClick: "onclick" }.
     * @template {UnfinishedElement} B
     * @param {B} element
     * @param {Record<string, string>} handlers - For each method, the property of its event.
     * @param {(event: Event) => void} [finish] - Runs after the handlers.
     * @returns {B} The same element.
     */
    function addHandlers(element, handlers, finish) {
        for (const [method, property] of Object.entries(handlers)) {
            /** @type {any} */ (element)[method] = (/** @type {Handler} */ handler) => {
                addHandler(element, property, handler, finish);
                return element;
            };
        }
        return element;
    }

    /**
     * Adds the events of a field. After them, a field whose value is a signal shows it again, in case a handler rejected or corrected what was typed.
     * @template {UnfinishedElement} B
     * @param {B} element
     * @param {Record<string, string>} handlers
     * @returns {B} The same element.
     */
    function addFieldHandlers(element, handlers) {
        return addHandlers(element, handlers, (event) => {
            if (!(/** @type {InputEvent} */ (event).isComposing)) syncField(element);
        });
    }

    /**
     * Adds $field(), which connects a field with a form of hui-forms.js.
     * @template {UnfinishedElement} B
     * @param {B} element
     * @returns {B} The same element.
     */
    function addField(element) {
        /** @type {UnfinishedElement} */ (element).$field = (/** @type {FormConnection} */ form, /** @type {string} */ name) => {
            form.connect(element, name);
            return element;
        };
        return element;
    }

    /** @type {WeakMap<HTMLElement, (() => void)[]>} */
    const fieldSources = new WeakMap(); // Functions that show again the current value of a field

    /**
     * Shows again the value of the signals of a field.
     * @param {HTMLElement} element
     */
    function syncField(element) {
        fieldSources.get(element)?.forEach(show => show());
    }

    /**
     * Like bind(), and remembers the value for syncField().
     * @template T
     * @param {HTMLElement} element
     * @param {Reactive<T>} value
     * @param {(value: T) => void} show
     */
    function bindField(element, value, show) {
        bind(element, value, show);
        if (typeof value !== "function") return;

        const sources = fieldSources.get(element) ?? [];
        sources.push(() => show(untracked(/** @type {() => T} */ (value))));
        fieldSources.set(element, sources);
    }

    /**
     * Adds $value().
     * @template {UnfinishedElement} B
     * @param {B} element
     * @returns {B} The same element.
     */
    function addValue(element) {
        /** @type {UnfinishedElement} */ (element).$value = (/** @type {Reactive<string | number>} */ value) => {
            bindField(element, value, content => showText(/** @type {any} */ (element), String(content ?? "")));
            return element;
        };
        return element;
    }

    /**
     * Adds $checked().
     * @template {UnfinishedElement} B
     * @param {B} element
     * @returns {B} The same element.
     */
    function addChecked(element) {
        /** @type {UnfinishedElement} */ (element).$checked = (/** @type {Reactive<boolean>} */ value) => {
            bindField(element, value, (isChecked) => { /** @type {UnfinishedElement} */ (element).checked = Boolean(isChecked); });
            return element;
        };
        return element;
    }

    /**
     * Changes the text of a field without moving the cursor or getting in the way of the user.
     * @param {HTMLInputElement | HTMLTextAreaElement} element - Or another one with a value, such as a select, which has no cursor.
     * @param {string} text
     */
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
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function tag(name, ...content) {
        const element = document.createElement(name);
        const isHtml = !(element instanceof HTMLUnknownElement);
        const built = /** @type {Container} */ (isHtml ? element : document.createElementNS(SVG_NAMESPACE, name));
        return addContent(addSharedMethods(built), content);
    }

    /**
     * Creates a generic container.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function div(...content) {
        return createParent("div", content);
    }

    /**
     * Creates a header container.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function header(...content) {
        return createParent("header", content);
    }

    /**
     * Creates a navigation container.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function nav(...content) {
        return createParent("nav", content);
    }

    /**
     * Creates the main content container.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function main(...content) {
        return createParent("main", content);
    }

    /**
     * Creates a section container.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function section(...content) {
        return createParent("section", content);
    }

    /**
     * Creates a sidebar container.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function aside(...content) {
        return createParent("aside", content);
    }

    /**
     * Creates a footer container.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function footer(...content) {
        return createParent("footer", content);
    }

    /**
     * Creates an unordered list.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function ul(...content) {
        return createParent("ul", content);
    }

    /**
     * Creates an ordered list.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function ol(...content) {
        return createParent("ol", content);
    }

    /**
     * Creates a list item.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function li(...content) {
        return createParent("li", content);
    }

    /**
     * Creates a preformatted text block.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function pre(...content) {
        return createParent("pre", content);
    }

    /**
     * Creates a code fragment.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function code(...content) {
        return createParent("code", content);
    }

    /**
     * Creates a strong text fragment.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function strong(...content) {
        return createParent("strong", content);
    }

    /**
     * Creates an inline container.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function span(...content) {
        return createParent("span", content);
    }

    /**
     * Creates a level 1 heading.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function h1(...content) {
        return createParent("h1", content);
    }

    /**
     * Creates a level 2 heading.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function h2(...content) {
        return createParent("h2", content);
    }

    /**
     * Creates a level 3 heading.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function h3(...content) {
        return createParent("h3", content);
    }

    /**
     * Creates a level 4 heading.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function h4(...content) {
        return createParent("h4", content);
    }

    /**
     * Creates a paragraph.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function p(...content) {
        return createParent("p", content);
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
     * @param {Content<AnchorAttributes>} content - Its classes and attributes, which are optional, and its children.
     * @returns {Anchor}
     */
    function a(...content) {
        return addProperties(createParent("a", content), { $href: "href", $target: "target" });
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
     * @param {Attributes & ImgAttributes} [attributes] - Its classes and attributes.
     * @returns {Img}
     */
    function img(attributes) {
        return addProperties(createEmpty("img", attributes), { $src: "src", $alt: "alt" });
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
     * @param {Content<ButtonAttributes>} content - Its classes and attributes, which are optional, and its children.
     * @returns {Button}
     */
    function button(...content) {
        return addHandlers(createParent("button", content), { $onClick: "onclick" });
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
     * @param {Content<FormAttributes>} content - Its classes and attributes, which are optional, and its children.
     * @returns {Form}
     */
    function form(...content) {
        /** @type {Form} */
        const element = createParent("form", content);

        element.$onSubmit = (handler) => {
            addHandler(element, "onsubmit", /** @type {Handler} */ (handler), event => event.preventDefault());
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
     * @param {Content<LabelAttributes>} content - Its classes and attributes, which are optional, and its children.
     * @returns {Label}
     */
    function label(...content) {
        return addProperties(createParent("label", content), { $for: "htmlFor" });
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
     * @param {Attributes & InputAttributes} [attributes] - Its classes and attributes.
     * @returns {Input}
     */
    function input(attributes) {
        /** @type {Input} */
        const element = addValue(createEmpty("input", attributes));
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
     * @param {Attributes & TextareaAttributes} [attributes] - Its classes and attributes.
     * @returns {Textarea}
     */
    function textarea(attributes) {
        /** @type {Textarea} */
        const element = addValue(createEmpty("textarea", attributes));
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
     * @param {Content<SelectAttributes>} content - Its classes and attributes, which are optional, and its children.
     * @returns {Select}
     */
    function select(...content) {
        /** @type {Select} */
        const element = addValue(createParent("select", content));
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
     * @param {Content<OptionAttributes>} content - Its classes and attributes, which are optional, and its children.
     * @returns {Option}
     */
    function option(...content) {
        return addProperties(createParent("option", content), { $value: "value" });
    }

    /**
     * Creates a table.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function table(...content) {
        return createParent("table", content);
    }

    /**
     * Creates a table header group.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function thead(...content) {
        return createParent("thead", content);
    }

    /**
     * Creates a table body group.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function tbody(...content) {
        return createParent("tbody", content);
    }

    /**
     * Creates a table row.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function tr(...content) {
        return createParent("tr", content);
    }

    /**
     * Creates a table header cell.
     * @param {Content<CellAttributes>} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function th(...content) {
        return createParent("th", content);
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
     * @param {Content<CellAttributes>} content - Its classes and attributes, which are optional, and its children.
     * @returns {TableCell}
     */
    function td(...content) {
        return addProperties(createParent("td", content), { $colSpan: "colSpan" });
    }

    /**
     * @typedef {Object} DialogMethods
     * @property {(...children: Child[]) => Dialog} $append - Adds children at the end.
     *
     * @typedef {Built<HTMLDialogElement, DialogMethods>} Dialog
     */

    /**
     * Creates a native dialog. Open it with showModal() and close it with close().
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Dialog}
     */
    function dialog(...content) {
        return createParent("dialog", content);
    }

    // ---------------------------------------------------------------------------
    // Apps
    // ---------------------------------------------------------------------------

    /** @type {Map<Element, () => void>} */
    const mountedApps = new Map();

    /**
     * Mounts a component in the page. The component runs only once: use signals to change what it shows.
     * @param {() => Child} component - The root component function.
     * @param {string} selector - The CSS selector for the root element. Defaults to "#app".
     * @returns {() => void} Removes the app from the page.
     */
    function newApp(component, selector = "#app") {
        const found = document.querySelector(selector);
        if (!found) {
            warn(`hui: root element "${selector}" not found`);
            return () => {};
        }
        const root = found; // So that unmount() knows that it is not null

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

    const publicNames = {
        signal, computed, effect, onCleanup, untracked, flushUpdates, each, when, newApp,
        tag, guard,
        div, header, nav, main, section, aside, footer, ul, ol,
        li, pre, code, strong, span, h1, h2, h3, h4,
        p, a, img, button, form, label, input, textarea, select,
        option, table, thead, tbody, tr, th, td, dialog
    };

    // Only for hui-dev.js and for the optional files that report to it, so they are not listed with the public names
    Object.defineProperty(publicNames, "setInspector", { value: (/** @type {Inspector | null} */ nextInspector) => { inspector = nextInspector; } });
    Object.defineProperty(publicNames, "getInspector", { value: () => inspector });
    return publicNames;
}

// If a page loads hui twice, the first copy wins: signals only work within the same copy
/** @type {any} */ (globalThis).hui ??= createHui();

/* eslint-disable no-unused-vars -- global, for the scripts of the page */
var {
    signal, computed, effect, onCleanup, untracked, flushUpdates, each, when, newApp,
    tag,
    div, header, nav, main, section, aside, footer, ul, ol,
    li, pre, code, strong, span, h1, h2, h3, h4,
    p, a, img, button, form, label, input, textarea, select,
    option, table, thead, tbody, tr, th, td, dialog
} = /** @type {ReturnType<typeof createHui>} */ (/** @type {any} */ (globalThis).hui);

// Not var, so that a script can declare that name for itself
/** @type {any} */ (globalThis).guard = /** @type {any} */ (globalThis).hui.guard;
