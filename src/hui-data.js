// hui-data: reads and saves data. Optional, load it after hui.js.
// With modules, import from "./hui-data.module.js".

/**
 * @template T
 * @typedef {(() => T | undefined) & {
 *     isLoading: () => boolean,
 *     isRetrying: () => boolean,
 *     error: () => any,
 *     reload: () => void,
 *     preview: (change: (data: T) => T) => Preview
 * }} Resource
 */

/**
 * A change that is shown before the server confirms it.
 * @typedef {Object} Preview
 * @property {() => void} undo - Shows the data without the change.
 * @property {() => void} confirm - Keeps the change until newer data arrives.
 */

/**
 * A page of a long list. next is what loadPage() receives as "cursor" to load the following one; null if this is the last.
 * @template I
 * @typedef {{ items: I[], next?: any }} Page
 */

/**
 * @template I
 * @typedef {(() => I[] | undefined) & {
 *     isLoading: () => boolean,
 *     isLoadingMore: () => boolean,
 *     isRetrying: () => boolean,
 *     hasMore: () => boolean,
 *     error: () => any,
 *     loadMore: () => Promise<boolean>,
 *     reload: () => void
 * }} PagedResource
 */

/**
 * @typedef {Object} ResourceOptions
 * @property {boolean} [keepPrevious] - Shows the previous data while the next one arrives, for example in a search.
 * @property {number} [retries] - How many times to try again after an error. By default, 0.
 * @property {(error: any) => boolean} [shouldRetry] - Returns false for errors that would happen again, such as "not found".
 * @property {number} [delay] - Milliseconds to wait after the source changes, so that a search is not requested for each letter. The first load does not wait.
 * @property {string} [cache] - A name to remember the data. When the same source is needed again, the data is shown at once and updated behind. If several parts of the page need it at the same time, they share the request. Use a different name for each kind of data.
 */

/**
 * Loads the data again on its own, without anything changing on the page until it arrives: isLoading() stays false.
 * If it fails, the data stays and error() tells why. Nothing is requested while the tab is hidden or without connection.
 * @typedef {Object} FreshOptions
 * @property {boolean} [keepFresh] - When the user comes back to the tab, or the connection comes back.
 * @property {number} [refreshEvery] - Every so many milliseconds.
 */

/**
 * @template T
 * @template {any[]} A
 * @typedef {Object} Action
 * @property {(...args: A) => Promise<boolean>} run - Resolves to true if it finished without errors. It never rejects.
 * @property {ReadonlySignal<boolean>} isRunning
 * @property {() => any} error - The last error, or null.
 * @property {ReadonlySignal<T | undefined>} result - What the last successful run returned.
 */

/**
 * @template {any[]} A
 * @typedef {Object} ActionOptions
 * @property {boolean} [parallel] - Lets it run again before the previous run ends, for example to delete several rows.
 * @property {(...args: A) => Preview | Preview[]} [preview] - Shows the change at once, with preview() of a resource. It is undone if saving fails.
 */

/** @param {ReturnType<typeof createHui>} hui */
function createHuiData({ signal, computed, effect, onCleanup, untracked }) {
    /**
     * Who is waiting for a request.
     * @typedef {Object} RequestListener
     * @property {() => void} showRetry - Runs when it is tried again.
     * @property {() => boolean} isErrorShown - If its part of the page shows the error.
     */

    /**
     * A request on its way. Those that share a cache name and a source share it.
     * @template [T=unknown]
     * @typedef {Object} SharedRequest
     * @property {Set<RequestListener>} listeners
     * @property {boolean} isRetrying
     * @property {number} startedAt - In the order of "clock".
     * @property {AbortController} controller
     * @property {Promise<T> | null} promise
     */

    /**
     * What is remembered for a cache name. The keys are the sources as text.
     * @typedef {{ data: Map<string, unknown>, requests: Map<string, SharedRequest> }} Store
     */

    const RETRY_DELAY = 500; // Milliseconds. It grows with each attempt, to give the server time to recover
    const MIN_FRESH_TIME = 5000; // Milliseconds. Coming back to the tab sooner does not load the data again
    const MAX_CACHED_SOURCES = 50; // For each name: a search has a source for each text

    /** @type {Map<string, Store>} */
    const caches = new Map(); // For each cache name, the data and the requests on their way of each source
    /** @type {Set<{ cache: string, reload: () => void }>} */
    const cachedResources = new Set(); // The ones in use, to reload them
    let clock = 0; // Orders the requests and the confirmed previews

    /**
     * Loads data, and loads it again whenever its source changes. Only the answer to the last request is shown.
     * @template S, T
     * @param {() => S} getSource - Reads the signals the data depends on. Nothing is loaded while it returns null, undefined or false.
     * @param {(source: Exclude<S, null | undefined | false>, options: { signal: AbortSignal }) => T | Promise<T>} load - Pass the AbortSignal to fetch() to cancel old requests.
     * @param {ResourceOptions & FreshOptions} [options]
     * @returns {Resource<T>}
     */
    function resource(getSource, load, { keepPrevious = false, retries = 0, shouldRetry = () => true, delay = 0, cache, keepFresh = false, refreshEvery = 0 } = {}) {
        const source = computed(getSource);
        const data = signal(/** @type {T | undefined} */ (undefined));
        const previews = signal(/** @type {{ change: (data: T) => T, confirmedAt: number }[]} */ ([]));
        const shownData = computed(() => {
            if (data() === undefined) return undefined;
            return previews().reduce((current, { change }) => change(current), data());
        });
        const isLoading = signal(false);
        const isRetrying = signal(false);
        const error = createErrorSignal();
        const reloadCount = signal(0);
        let previousReloadCount = 0;
        /** @type {S | undefined} */
        let previousSource;
        let isFirstRun = true;
        let isQuietReload = false; // The next run was not asked by anyone, so the page must not notice it
        let isWaiting = false; // For an answer
        let answeredAt = 0;

        /** Loads the data again, keeping the current one meanwhile. */
        function reload() {
            // Those that share the data and are reloaded at the same time share a new request, not the current one
            if (cache !== undefined) getStore(cache).requests.delete(getKey(previousSource));
            reloadCount.update(count => count + 1);
        }

        /**
         * Changes everything that the page can read, at the same time.
         * @param {T | undefined} nextData
         * @param {unknown} nextError - Null if there is none.
         * @param {boolean} isStillLoading
         * @param {boolean} [isErrorShown] - Another part of the page shows the error.
         */
        function show(nextData, nextError, isStillLoading, isErrorShown = false) {
            replace(data, nextData);
            error.set(nextError, isErrorShown);
            isLoading.set(isStillLoading);
            isRetrying.set(false);
        }

        /**
         * Loads the data again on its own, unless it is not needed: nothing was loaded, or a request is on its way.
         * @param {number} minTime - Milliseconds that must have passed since the last answer. After an error, it does not wait.
         */
        function refreshQuietly(minTime) {
            const isRecent = error.peek() === null && Date.now() - answeredAt < minTime;
            if (document.hidden || !navigator.onLine || answeredAt === 0 || isWaiting || isRecent) return;
            isQuietReload = true;
            reloadCount.update(count => count + 1);
        }

        /**
         * Shows a change before the server confirms it. The changes are applied over the data, in order, so undoing one keeps the others.
         * @param {(data: T) => T} change
         * @returns {Preview}
         */
        function preview(change) {
            const entry = { change, confirmedAt: Infinity };
            previews.update(list => [...list, entry]);
            return {
                undo: () => previews.update(list => list.filter(other => other !== entry)),
                confirm: () => { entry.confirmedAt = clock++; }
            };
        }

        /**
         * The data of a request that started after a change was confirmed already includes it.
         * @param {number} startedAt
         */
        function removeOldPreviews(startedAt) {
            if (previews.peek().some(({ confirmedAt }) => confirmedAt < startedAt)) {
                previews.update(list => list.filter(({ confirmedAt }) => confirmedAt > startedAt));
            }
        }

        /**
         * Starts a request, which lasts while someone needs it.
         * @param {Exclude<S, null | undefined | false>} currentSource
         * @returns {SharedRequest<T>}
         */
        function startRequest(currentSource) {
            const controller = new AbortController();
            /** @type {SharedRequest<T>} */
            const request = { listeners: new Set(), isRetrying: false, startedAt: clock++, controller, promise: null };

            const announceRetry = () => {
                request.isRetrying = true;
                for (const { showRetry } of request.listeners) showRetry();
            };
            const run = () => load(currentSource, { signal: controller.signal });
            request.promise = runWithRetries(run, { retries, shouldRetry }, controller.signal, announceRetry);
            return request;
        }

        /**
         * Waits for the request of a source, which may be shared with other resources.
         * @param {Exclude<S, null | undefined | false>} currentSource
         * @param {Store | null} store - Null without a cache name.
         * @param {string | null} key
         * @param {boolean} isQuiet - The page does not show that it is trying again.
         * @returns {() => void} Stops waiting, and cancels the request if nobody else needs it.
         */
        function joinRequest(currentSource, store, key, isQuiet) {
            const request = /** @type {SharedRequest<T> | undefined} */ (store?.requests.get(key)) ?? untracked(() => startRequest(currentSource));
            store?.requests.set(key, request);
            const forgetRequest = () => {
                if (store?.requests.get(key) === request) store.requests.delete(key);
            };

            let isNeeded = true;
            isWaiting = true;
            const listener = { showRetry: () => isRetrying.set(!isQuiet), isErrorShown: error.isShown };
            request.listeners.add(listener);
            if (request.isRetrying) listener.showRetry();

            request.promise.then(
                (result) => {
                    if (!isNeeded) return;
                    isWaiting = false;
                    answeredAt = Date.now();
                    // A newer request may have replaced this one
                    if (store?.requests.get(key) === request) remember(store.data, key, result);
                    forgetRequest();
                    removeOldPreviews(request.startedAt);
                    show(result, null, false);
                },
                (reason) => {
                    if (!isNeeded) return;
                    isWaiting = false;
                    answeredAt = Date.now();
                    forgetRequest();
                    show(data.peek(), reason, false, [...request.listeners].some(({ isErrorShown }) => isErrorShown()));
                }
            );

            return () => {
                isNeeded = false;
                isWaiting = false;
                request.listeners.delete(listener);
                if (request.listeners.size > 0) return;
                forgetRequest();
                request.controller.abort();
            };
        }

        effect(() => {
            const hasReloaded = reloadCount() !== previousReloadCount;
            previousReloadCount = reloadCount.peek();
            const mustWait = delay > 0 && !isFirstRun && !hasReloaded;
            isFirstRun = false;
            const isAutomatic = isQuietReload;
            isQuietReload = false;

            /** @type {S} */
            let currentSource;
            try {
                currentSource = source();
            } catch (reason) {
                show(undefined, reason, false);
                return;
            }

            if (currentSource === null || currentSource === undefined || currentSource === false) {
                answeredAt = 0;
                show(undefined, null, false);
                return;
            }

            const isSameSource = hasReloaded && Object.is(currentSource, previousSource);
            previousSource = currentSource;
            if (!isSameSource && previews.peek().length > 0) previews.set([]); // They were changes of other data

            // If the cache is cleared meanwhile, this answer goes to the old store, which nobody reads
            const store = cache === undefined ? null : getStore(cache);
            const key = store && getKey(currentSource);
            if (store) {
                const user = { cache, reload };
                cachedResources.add(user);
                onCleanup(() => cachedResources.delete(user));
            }

            const previousData = isSameSource || keepPrevious ? data.peek() : undefined;
            const isQuiet = isAutomatic && isSameSource && previousData !== undefined;
            if (!isQuiet) show(!isSameSource && store?.data.has(key) ? /** @type {T} */ (store.data.get(key)) : previousData, null, true);

            const neededSource = /** @type {Exclude<S, null | undefined | false>} */ (currentSource);
            /** @type {(() => void) | undefined} */
            let leave;
            const join = () => { leave = joinRequest(neededSource, store, key, isQuiet); };
            /** @type {number | undefined} */
            let timer;
            if (mustWait) timer = setTimeout(join, delay);
            else join();
            onCleanup(() => {
                clearTimeout(timer);
                leave?.();
            });
        });

        if (keepFresh || refreshEvery > 0) {
            effect(() => {
                const handleReturn = () => refreshQuietly(keepFresh ? MIN_FRESH_TIME : refreshEvery);
                const timer = refreshEvery > 0 ? setInterval(() => refreshQuietly(0), refreshEvery) : undefined;
                document.addEventListener("visibilitychange", handleReturn);
                window.addEventListener("online", handleReturn);
                onCleanup(() => {
                    clearInterval(timer);
                    document.removeEventListener("visibilitychange", handleReturn);
                    window.removeEventListener("online", handleReturn);
                });
            });
        }

        return Object.assign(() => shownData(), {
            preview,
            isLoading: () => isLoading(),
            isRetrying: () => isRetrying(),
            error: () => error.read(),
            reload,
            toString: () => String(data) // Explains the mistake, as any signal
        });
    }

    /**
     * Tries again after an error, waiting a little longer each time.
     * @template R
     * @param {() => R | Promise<R>} run
     * @param {{ retries: number, shouldRetry: (error: any) => boolean }} options
     * @param {AbortSignal} abortSignal
     * @param {() => void} [announceRetry] - Runs before each new attempt.
     * @returns {Promise<R>}
     */
    async function runWithRetries(run, { retries, shouldRetry }, abortSignal, announceRetry = () => {}) {
        for (let attempt = 1; ; attempt++) {
            try {
                return await run();
            } catch (reason) {
                if (abortSignal.aborted || attempt > retries || !shouldRetry(reason)) throw reason;
            }
            announceRetry();
            await wait(RETRY_DELAY * attempt, abortSignal);
        }
    }

    /**
     * Loads a long list in parts. It works like resource(), and loadMore() adds the next page.
     * When the source changes or the list is reloaded, it goes back to the first page. That is why it does not reload on its own.
     * @template S, I
     * @param {() => S} getSource - Reads the signals the list depends on. Nothing is loaded while it returns null, undefined or false.
     * @param {(source: Exclude<S, null | undefined | false>, options: { cursor: any, signal: AbortSignal }) => Promise<Page<I>> | Page<I>} loadPage - The cursor is undefined for the first page, and then the "next" of the previous one.
     * @param {ResourceOptions} [options]
     * @returns {PagedResource<I>}
     */
    function pagedResource(getSource, loadPage, options = {}) {
        const { retries = 0, shouldRetry = () => true } = options;
        /** @type {Resource<Page<I>>} */
        const firstPage = resource(getSource, (source, { signal }) => loadChecked(source, undefined, signal), { ...options, keepFresh: false, refreshEvery: 0 });
        const others = signal(/** @type {{ firstPage: Page<I> | undefined, pages: Page<I>[] }} */ ({ firstPage: undefined, pages: [] })); // The next pages, only valid after that first page
        const isLoadingMore = signal(false);
        const error = createErrorSignal();
        /** @type {AbortController | null} */
        let controller = null;
        const pages = computed(() => {
            const first = firstPage();
            if (!first) return [];
            return others().firstPage === first ? [first, ...others().pages] : [first];
        });
        const items = computed(() => pages().length > 0 ? pages().flatMap(page => page.items) : undefined);
        const next = computed(() => pages().at(-1)?.next ?? null);

        /**
         * Loads a page and explains the mistake if it is not one.
         * @param {Exclude<S, null | undefined | false>} source
         * @param {any} cursor - The "next" of the previous page. Its type depends on the API.
         * @param {AbortSignal} abortSignal
         * @returns {Promise<Page<I>>}
         */
        async function loadChecked(source, cursor, abortSignal) {
            const page = await loadPage(source, { cursor, signal: abortSignal });
            if (!Array.isArray(page?.items)) throw new Error("hui: loadPage() must return { items: [...], next }");
            return page;
        }

        // Another first page, or leaving the screen, cancels what was loading
        effect(() => {
            firstPage();
            firstPage.isLoading();
            onCleanup(() => {
                controller?.abort();
                controller = null;
                isLoadingMore.set(false);
                error.set(null);
            });
        });

        /**
         * Adds the next page. It is ignored if there is none, or while something is loading.
         * @returns {Promise<boolean>} True if the page was added.
         */
        async function loadMore() {
            const first = untracked(firstPage);
            const cursor = next.peek();
            if (cursor === null || controller || untracked(firstPage.isLoading)) return false;

            const current = controller = new AbortController();
            const source = /** @type {Exclude<S, null | undefined | false>} */ (untracked(getSource));
            isLoadingMore.set(true);
            error.set(null);
            try {
                const run = () => loadChecked(source, cursor, current.signal);
                const page = await untracked(() => runWithRetries(run, { retries, shouldRetry }, current.signal));
                if (controller !== current) return false;
                others.set({ firstPage: first, pages: [...pages.peek().slice(1), page] });
                return true;
            } catch (reason) {
                if (controller === current) error.set(reason);
                return false;
            } finally {
                if (controller === current) {
                    controller = null;
                    isLoadingMore.set(false);
                }
            }
        }

        return Object.assign(() => items(), {
            isLoading: () => firstPage.isLoading(),
            isLoadingMore: () => isLoadingMore(),
            isRetrying: () => firstPage.isRetrying(),
            hasMore: () => next() !== null,
            error: () => firstPage.error() ?? error.read(),
            loadMore,
            reload: firstPage.reload
        });
    }

    /**
     * Wraps a function that saves something. While it runs, running it again is ignored: a double click saves once.
     * @template T
     * @template {any[]} A
     * @param {(...args: A) => T | Promise<T>} save
     * @param {ActionOptions<A>} [options]
     * @returns {Action<T, A>}
     */
    function action(save, { preview, parallel = false } = {}) {
        const runCount = signal(0);
        const isRunning = computed(() => runCount() > 0);
        const result = signal(/** @type {T | undefined} */ (undefined));
        const error = createErrorSignal();

        /**
         * Saves, and keeps the error instead of throwing it.
         * @param {A} args
         * @returns {Promise<boolean>}
         */
        async function run(...args) {
            if (isRunning.peek() && !parallel) return false;
            runCount.update(count => count + 1);
            error.set(null);
            /** @type {Preview[]} */
            let previews = [];
            try {
                previews = [untracked(() => preview?.(...args)) ?? []].flat();
                replace(result, await untracked(() => save(...args)));
                for (const { confirm } of previews) confirm();
                return true;
            } catch (reason) {
                for (const { undo } of previews) undo();
                error.set(reason);
                return false;
            } finally {
                runCount.update(count => count - 1);
            }
        }

        return { run, isRunning, error: () => error.read(), result };
    }

    /**
     * Forgets the cached data with these names, and loads again what is on the page. Call it after saving.
     * @param {...string} names
     */
    function refresh(...names) {
        for (const name of names) caches.delete(name);
        for (const { cache, reload } of cachedResources) {
            if (names.includes(cache)) reload();
        }
    }

    /** Forgets all the cached data. Call it when the session ends, so that the next user never sees it. */
    function clearCache() {
        caches.clear();
    }

    /** @type {Map<Storage, Map<string, { value: Signal<any>, reload: () => void }>>} */
    const storedSignals = new Map(); // By storage and key, so that all the parts of the page share the same signal

    window.addEventListener("storage", ({ storageArea, key }) => {
        for (const [signalKey, { reload }] of storedSignals.get(storageArea) ?? []) {
            if (key === null || key === signalKey) reload(); // null: everything was removed
        }
    });

    /**
     * Creates a signal that is kept in the browser, and follows the changes of the other tabs.
     * The value must be valid as JSON. Do not keep passwords or other secrets in it: any script of the site can read them.
     * @template T
     * @param {string} key - The name in the storage. Using it again returns the same signal.
     * @param {T} initialValue - Used while there is nothing stored.
     * @param {{ storage?: Storage }} [options] - By default, localStorage. With sessionStorage, it lasts until the tab is closed.
     * @returns {Signal<T>}
     */
    function storedSignal(key, initialValue, { storage = window.localStorage } = {}) {
        if (!storedSignals.has(storage)) storedSignals.set(storage, new Map());
        const signals = storedSignals.get(storage);
        if (signals.has(key)) return signals.get(key).value;

        /** @returns {T} */
        const readStorage = () => {
            const text = storage.getItem(key);
            if (text === null) return initialValue;
            try {
                return JSON.parse(text);
            } catch {
                console.warn(`hui: what is stored in "${key}" is not valid, so its initial value is used`);
                return initialValue;
            }
        };

        const value = signal(readStorage());
        const setValue = value.set;
        value.set = (nextValue) => {
            setValue(nextValue);
            try {
                if (nextValue === undefined) storage.removeItem(key);
                else storage.setItem(key, JSON.stringify(nextValue));
            } catch (reason) {
                console.warn(`hui: "${key}" could not be stored, so it will be lost when the page is closed`, reason);
            }
        };

        const reload = () => {
            const nextValue = readStorage();
            if (!Object.is(value.peek(), nextValue)) setValue(nextValue); // Without storing it again
        };
        signals.set(key, { value, reload });
        return value;
    }

    /**
     * The data and requests of a cache name.
     * @param {string} name
     * @returns {Store}
     */
    function getStore(name) {
        if (!caches.has(name)) caches.set(name, { data: new Map(), requests: new Map() });
        return caches.get(name);
    }

    /**
     * Sources can be objects: two with the same content are the same source.
     * @param {unknown} source
     */
    function getKey(source) {
        return JSON.stringify(source);
    }

    /**
     * Keeps the most recent data of a cache, and forgets the oldest when there is too much.
     * @param {Map<string, unknown>} data
     * @param {string} key
     * @param {unknown} value
     */
    function remember(data, key, value) {
        data.delete(key); // The most recent goes last
        data.set(key, value);
        if (data.size > MAX_CACHED_SOURCES) data.delete(data.keys().next().value);
    }

    /**
     * Waits some milliseconds, unless the request is cancelled.
     * @param {number} time
     * @param {AbortSignal} abortSignal
     * @returns {Promise<void>}
     */
    function wait(time, abortSignal) {
        return new Promise((resolve, reject) => {
            const timer = setTimeout(resolve, time);
            abortSignal.addEventListener("abort", () => {
                clearTimeout(timer);
                reject(abortSignal.reason);
            }, { once: true });
        });
    }

    /**
     * A signal for an error. If the page never shows it, it goes to the console, so that it does not go unnoticed.
     * @returns {{ read: () => unknown, peek: () => unknown, isShown: () => boolean, set: (reason: unknown, isShownElsewhere?: boolean) => void }}
     */
    function createErrorSignal() {
        const error = signal(/** @type {unknown} */ (null));
        let isShown = false;

        return {
            read: () => {
                isShown = true;
                return error();
            },
            peek: error.peek,
            isShown: () => isShown,
            set: (reason, isShownElsewhere = false) => {
                replace(error, reason);
                if (reason !== null && !isShown && !isShownElsewhere) console.error(reason);
            }
        };
    }

    /**
     * Like set(), without a warning if it is the same object: an API may return it twice.
     * @template T
     * @param {Signal<T>} target
     * @param {T} value
     */
    function replace(target, value) {
        if (!Object.is(target.peek(), value)) target.set(value);
    }

    /**
     * A signal with what a server sends on its own, through a WebSocket, an EventSource or any other connection.
     * The connection lasts as long as the component that creates it. If connect() reads signals, it connects again
     * when they change, starting from the initial value.
     * @template T
     * @param {T} initialValue - Shown until the first value arrives.
     * @param {(set: (value: T) => void, update: (change: (value: T) => T) => void) => () => void} connect - Opens the connection, calls set(value) or update(change) with what arrives, and returns the function that closes it.
     * @returns {ReadonlySignal<T>}
     */
    function liveSignal(initialValue, connect) {
        const value = signal(initialValue);

        effect(() => {
            let isOpen = true;
            replace(value, initialValue);
            const close = connect(
                (nextValue) => { if (isOpen) value.set(nextValue); }, // A closed connection can still deliver something
                (change) => { if (isOpen) value.update(change); }
            );
            if (typeof close !== "function") throw new Error("hui: liveSignal() needs a function that returns how to close the connection: () => socket.close()");
            onCleanup(() => {
                isOpen = false;
                close();
            });
        });

        return computed(value);
    }

    return { resource, action, refresh, clearCache, pagedResource, storedSignal, liveSignal };
}

if (!globalThis.hui) throw new Error("hui: load hui.js before hui-data.js");
if (!globalThis.hui.resource) Object.assign(globalThis.hui, createHuiData(globalThis.hui));

var { resource, action } = /** @type {ReturnType<typeof createHuiData>} */ (globalThis.hui);

// Added in v2.1. Unlike var, this lets a script written for v2.0 declare its own names
/** @type {ReturnType<typeof createHuiData>["refresh"]} */
globalThis.refresh = globalThis.hui.refresh;
/** @type {ReturnType<typeof createHuiData>["clearCache"]} */
globalThis.clearCache = globalThis.hui.clearCache;
/** @type {ReturnType<typeof createHuiData>["pagedResource"]} */
globalThis.pagedResource = globalThis.hui.pagedResource;
/** @type {ReturnType<typeof createHuiData>["storedSignal"]} */
globalThis.storedSignal = globalThis.hui.storedSignal;
/** @type {ReturnType<typeof createHuiData>["liveSignal"]} */
globalThis.liveSignal = globalThis.hui.liveSignal;
