// hui-data: reads and saves data. Optional, load it after hui.js.
// With modules, import from "./hui-data.module.js".

/**
 * @template T
 * @typedef {(() => T | undefined) & {
 *     isLoading: () => boolean,
 *     isRetrying: () => boolean,
 *     error: () => any,
 *     reload: () => void
 * }} Resource
 */

/**
 * @typedef {Object} ResourceOptions
 * @property {boolean} [keepPrevious] - Shows the previous data while the next one arrives, for example in a search.
 * @property {number} [retries] - How many times to try again after an error. By default, 0.
 * @property {(error: any) => boolean} [shouldRetry] - Returns false for errors that would happen again, such as "not found".
 * @property {string} [cache] - A name to remember the data. When the same source is needed again, the data is shown at once and updated behind. If several parts of the page need it at the same time, they share the request. Use a different name for each kind of data.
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

/** @param {ReturnType<typeof createHui>} hui */
function createHuiData({ signal, computed, effect, onCleanup, untracked }) {
    const RETRY_DELAY = 500; // Milliseconds. It grows with each attempt, to give the server time to recover
    const MAX_CACHED_SOURCES = 50; // For each name: a search has a source for each text

    const caches = new Map(); // For each cache name, the data and the requests on their way of each source
    const cachedResources = new Set(); // The ones in use, to reload them

    /**
     * Loads data, and loads it again whenever its source changes. Only the answer to the last request is shown.
     * @template S, T
     * @param {() => S} getSource - Reads the signals the data depends on. Nothing is loaded while it returns null, undefined or false.
     * @param {(source: Exclude<S, null | undefined | false>, options: { signal: AbortSignal }) => T | Promise<T>} load - Pass the AbortSignal to fetch() to cancel old requests.
     * @param {ResourceOptions} [options]
     * @returns {Resource<T>}
     */
    function resource(getSource, load, { keepPrevious = false, retries = 0, shouldRetry = () => true, cache } = {}) {
        const source = computed(getSource);
        const data = signal(undefined);
        const isLoading = signal(false);
        const isRetrying = signal(false);
        const error = createErrorSignal();
        const reloadCount = signal(0);
        let previousReloadCount = 0;
        let previousSource;

        function reload() {
            // Those that share the data and are reloaded at the same time share a new request, not the current one
            if (cache !== undefined) getStore(cache).requests.delete(getKey(previousSource));
            reloadCount.update(count => count + 1);
        }

        function show(nextData, nextError, isStillLoading, isErrorShown = false) {
            replace(data, nextData);
            error.set(nextError, isErrorShown);
            isLoading.set(isStillLoading);
            isRetrying.set(false);
        }

        // A request lasts while someone needs it
        function startRequest(currentSource) {
            const controller = new AbortController();
            const request = { listeners: new Set(), isRetrying: false, controller, promise: null };

            const announceRetry = () => {
                request.isRetrying = true;
                for (const { showRetry } of request.listeners) showRetry();
            };
            request.promise = loadWithRetries(currentSource, controller.signal, announceRetry);
            return request;
        }

        async function loadWithRetries(currentSource, abortSignal, announceRetry) {
            for (let attempt = 1; ; attempt++) {
                try {
                    return await load(currentSource, { signal: abortSignal });
                } catch (reason) {
                    if (abortSignal.aborted || attempt > retries || !shouldRetry(reason)) throw reason;
                }
                announceRetry();
                await wait(RETRY_DELAY * attempt, abortSignal);
            }
        }

        effect(() => {
            const hasReloaded = reloadCount() !== previousReloadCount;
            previousReloadCount = reloadCount.peek();

            let currentSource;
            try {
                currentSource = source();
            } catch (reason) {
                show(undefined, reason, false);
                return;
            }

            if (currentSource === null || currentSource === undefined || currentSource === false) {
                show(undefined, null, false);
                return;
            }

            const isSameSource = hasReloaded && Object.is(currentSource, previousSource);
            previousSource = currentSource;

            // If the cache is cleared meanwhile, this answer goes to the old store, which nobody reads
            const store = cache === undefined ? null : getStore(cache);
            const key = store && getKey(currentSource);
            if (store) {
                const user = { cache, reload };
                cachedResources.add(user);
                onCleanup(() => cachedResources.delete(user));
            }

            const previousData = isSameSource || keepPrevious ? data.peek() : undefined;
            show(!isSameSource && store?.data.has(key) ? store.data.get(key) : previousData, null, true);

            const request = store?.requests.get(key) ?? untracked(() => startRequest(/** @type {any} */ (currentSource)));
            store?.requests.set(key, request);
            const forgetRequest = () => {
                if (store?.requests.get(key) === request) store.requests.delete(key);
            };

            let isNeeded = true;
            const listener = { showRetry: () => isRetrying.set(true), isErrorShown: error.isShown };
            request.listeners.add(listener);
            if (request.isRetrying) listener.showRetry();

            onCleanup(() => {
                isNeeded = false;
                request.listeners.delete(listener);
                if (request.listeners.size > 0) return;
                forgetRequest();
                request.controller.abort();
            });

            request.promise.then(
                (result) => {
                    if (!isNeeded) return;
                    // A newer request may have replaced this one
                    if (store?.requests.get(key) === request) remember(store.data, key, result);
                    forgetRequest();
                    show(result, null, false);
                },
                (reason) => {
                    if (!isNeeded) return;
                    forgetRequest();
                    show(data.peek(), reason, false, [...request.listeners].some(({ isErrorShown }) => isErrorShown()));
                }
            );
        });

        return Object.assign(() => data(), {
            isLoading: () => isLoading(),
            isRetrying: () => isRetrying(),
            error: () => error.read(),
            reload,
            toString: () => String(data) // Explains the mistake, as any signal
        });
    }

    /**
     * Wraps a function that saves something. While it runs, running it again is ignored: a double click saves once.
     * @template T
     * @template {any[]} A
     * @param {(...args: A) => T | Promise<T>} save
     * @returns {Action<T, A>}
     */
    function action(save) {
        const isRunning = signal(false);
        const result = signal(undefined);
        const error = createErrorSignal();

        async function run(/** @type {A} */ ...args) {
            if (isRunning.peek()) return false;
            isRunning.set(true);
            error.set(null);
            try {
                replace(result, await untracked(() => save(...args)));
                return true;
            } catch (reason) {
                error.set(reason);
                return false;
            } finally {
                isRunning.set(false);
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

    function getStore(name) {
        if (!caches.has(name)) caches.set(name, { data: new Map(), requests: new Map() });
        return caches.get(name);
    }

    function getKey(source) {
        return JSON.stringify(source);
    }

    function remember(data, key, value) {
        data.delete(key); // The most recent goes last
        data.set(key, value);
        if (data.size > MAX_CACHED_SOURCES) data.delete(data.keys().next().value);
    }

    function wait(time, abortSignal) {
        return new Promise((resolve, reject) => {
            const timer = setTimeout(resolve, time);
            abortSignal.addEventListener("abort", () => {
                clearTimeout(timer);
                reject(abortSignal.reason);
            }, { once: true });
        });
    }

    // An error that the page never shows goes to the console, so that it does not go unnoticed
    function createErrorSignal() {
        const error = signal(null);
        let isShown = false;

        return {
            read: () => {
                isShown = true;
                return error();
            },
            isShown: () => isShown,
            set: (reason, isShownElsewhere = false) => {
                replace(error, reason);
                if (reason !== null && !isShown && !isShownElsewhere) console.error(reason);
            }
        };
    }

    // An API may return the same object twice: that is not a mistake to warn about
    function replace(target, value) {
        if (!Object.is(target.peek(), value)) target.set(value);
    }

    return { resource, action, refresh, clearCache };
}

if (!globalThis.hui) throw new Error("hui: load hui.js before hui-data.js");
if (!globalThis.hui.resource) Object.assign(globalThis.hui, createHuiData(globalThis.hui));

var { resource, action } = /** @type {ReturnType<typeof createHuiData>} */ (globalThis.hui);

// Added in v2.1. Unlike var, this lets a script written for v2.0 declare its own names
/** @type {ReturnType<typeof createHuiData>["refresh"]} */
globalThis.refresh = globalThis.hui.refresh;
/** @type {ReturnType<typeof createHuiData>["clearCache"]} */
globalThis.clearCache = globalThis.hui.clearCache;
