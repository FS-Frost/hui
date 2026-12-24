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
 * @property {number} [timeout] - Milliseconds that each attempt can take. After them, it is cancelled and fails with an error whose name is "TimeoutError". By default, there is no limit.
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
 * @property {() => void} cancel - Stops waiting for what is running, which only works with { cancelable: true }. The server may have saved it anyway.
 */

/**
 * @template {any[]} A
 * @typedef {Object} ActionOptions
 * @property {string[]} [refresh] - The names of the cached data that it changes. After saving, it is loaded again, like refresh().
 * @property {boolean} [parallel] - Lets it run again before the previous run ends, for example to delete several rows.
 * @property {(...args: A) => Preview | Preview[]} [preview] - Shows the change at once, with preview() of a resource. It is undone if saving fails.
 * @property {number} [timeout] - Milliseconds that saving can take. After them, it fails with an error whose name is "TimeoutError", although the server may have saved it anyway. By default, there is no limit.
 * @property {boolean} [cancelable] - Lets cancel() stop it. The function receives { signal } after its values, to pass it to fetch().
 */

/**
 * What setRequestDefaults() can change.
 * @typedef {Pick<ResourceOptions, "retries" | "shouldRetry" | "timeout">} RequestDefaults
 */

/**
 * What whenLoaded() can wait for: a resource() or a pagedResource().
 * @template [T=any]
 * @typedef {(() => T | undefined) & { isLoading: () => boolean, isRetrying: () => boolean, error: () => any, reload: () => void }} Loadable
 */

/**
 * What the view of whenLoaded() receives: the data, which is always there. It works like the item of each().
 * @template L
 * @typedef {L extends Loadable<infer T> ? Item<Exclude<T, undefined>> : never} LoadedData
 */

/**
 * What whenLoaded() shows while there is no data. What is missing is not shown: hui has no texts of its own.
 * @typedef {Object} LoadStates
 * @property {() => Child} [loading] - While the first data is on its way.
 * @property {(error: any, retry: () => void) => Child} [error] - When a request fails. If there is previous data, both are shown. retry() repeats only what failed.
 * @property {() => Child} [empty] - Instead of the view, if the data is an empty list. Only when waiting for one thing.
 * @property {() => Child} [retrying] - While a failed request is tried again on its own.
 * @property {number} [delay] - Milliseconds to wait before showing "loading", so that fast answers do not make it flicker. By default, 0.
 */

/** @param {ReturnType<typeof createHui> & { getInspector: () => Inspector | null, createItem: <T>(read: ReadonlySignal<T>) => Item<T> }} hui */
function createHuiData({ signal, computed, effect, onCleanup, untracked, when, getInspector, createItem }) {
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
     * @property {RequestReport} [report] - Only with hui-dev.js.
     * @property {Promise<T> | null} promise
     */

    /**
     * What is remembered for a cache name. The keys are the sources as text.
     * @typedef {{ data: Map<string, unknown>, requests: Map<string, SharedRequest> }} Store
     */

    const RETRY_DELAY = 500; // Milliseconds. It grows with each attempt, to give the server time to recover
    const MIN_FRESH_TIME = 5000; // Milliseconds. Coming back to the tab sooner does not load the data again
    const REQUEST_ERROR_EVENT = "hui-request-error"; // hui-forms.js sends it too, and works without this file
    const MAX_CACHED_SOURCES = 50; // For each name: a search has a source for each text

    /** @type {Map<string, Store>} */
    const caches = new Map(); // For each cache name, the data and the requests on their way of each source
    /** @type {Set<{ cache: string, reload: () => void }>} */
    const cachedResources = new Set(); // The ones in use, to reload them
    /** @type {WeakMap<Function, () => void>} */
    const retryFunctions = new WeakMap(); // For each pagedResource(), how to repeat what failed: it may be only the last page
    const NO_DEFAULTS = { retries: 0, shouldRetry: () => true, timeout: 0 };
    /** @type {Required<RequestDefaults>} */
    let requestDefaults = NO_DEFAULTS;
    let clock = 0; // Orders the requests and the confirmed previews

    /**
     * Remembers where something that starts requests was created, for the panel of hui-dev.js.
     * @returns {object} What identifies it.
     */
    function createCreator() {
        const creator = {};
        getInspector()?.created(creator);
        return creator;
    }

    /**
     * Tells hui-dev.js how a request ends.
     * @param {RequestReport | undefined} report - Undefined without hui-dev.js.
     * @param {Promise<unknown>} promise
     * @param {AbortSignal} abortSignal
     */
    function reportEnd(report, promise, abortSignal) {
        if (!report) return;
        abortSignal.addEventListener("abort", () => report.finished("cancelled"));
        promise.then(() => report.finished("done"), reason => report.finished("failed", reason));
    }

    /**
     * Explains a problem in the console, and in the panel of hui-dev.js if it is loaded.
     * @param {string} message
     * @param {...unknown} values - What it is about.
     */
    function warn(message, ...values) {
        console.warn(message, ...values);
        getInspector()?.warned(message);
    }

    /**
     * Loads data, and loads it again whenever its source changes. Only the answer to the last request is shown.
     * @template S, T
     * @param {() => S} getSource - Reads the signals the data depends on. Nothing is loaded while it returns null, undefined or false.
     * @param {(source: Exclude<S, null | undefined | false>, options: { signal: AbortSignal }) => T | Promise<T>} load - Pass the AbortSignal to fetch() to cancel old requests.
     * @param {ResourceOptions & FreshOptions} [options]
     * @returns {Resource<T>}
     */
    function resource(getSource, load, { keepPrevious = false, delay = 0, cache, keepFresh = false, refreshEvery = 0, ...requestOptions } = {}) {
        const creator = createCreator();
        const source = computed(getSource);
        const data = signal(/** @type {T | undefined} */ (undefined));
        const previews = signal(/** @type {{ change: (data: T) => T, confirmedAt: number }[]} */ ([]));
        const shownData = computed(() => {
            if (data() === undefined) return undefined;
            return previews().reduce((current, { change }) => change(current), /** @type {T} */ (data()));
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
         * @param {boolean} isCached - The data of the cache is shown meanwhile.
         * @returns {SharedRequest<T>}
         */
        function startRequest(currentSource, isCached) {
            const controller = new AbortController();
            /** @type {SharedRequest<T>} */
            const request = { listeners: new Set(), isRetrying: false, startedAt: clock++, controller, promise: null };
            request.report = getInspector()?.requested("load", creator, { source: currentSource, isCached });

            const announceRetry = (/** @type {unknown} */ reason) => {
                request.isRetrying = true;
                request.report?.retried(reason);
                for (const { showRetry } of request.listeners) showRetry();
            };
            const run = (/** @type {AbortSignal} */ signal) => load(currentSource, { signal });
            const promise = request.promise = runWithRetries(run, requestOptions, controller.signal, announceRetry);
            reportEnd(request.report, promise, controller.signal);
            promise.catch(async (reason) => {
                if (controller.signal.aborted) return; // Nobody needs it
                await null; // First, the parts of the page that wait for it show the error
                announceError(reason);
            });
            return request;
        }

        /**
         * Waits for the request of a source, which may be shared with other resources.
         * @param {Exclude<S, null | undefined | false>} currentSource
         * @param {Store | null} store - Null without a cache name.
         * @param {string} key - Of the source. Empty without a cache name.
         * @param {boolean} isQuiet - The page does not show that it is trying again.
         * @returns {() => void} Stops waiting, and cancels the request if nobody else needs it.
         */
        function joinRequest(currentSource, store, key, isQuiet) {
            const current = /** @type {SharedRequest<T> | undefined} */ (store?.requests.get(key));
            current?.report?.shared();
            const request = current ?? untracked(() => startRequest(currentSource, Boolean(store?.data.has(key))));
            store?.requests.set(key, request);
            const forgetRequest = () => {
                if (store?.requests.get(key) === request) store.requests.delete(key);
            };

            let isNeeded = true;
            isWaiting = true;
            const listener = { showRetry: () => isRetrying.set(!isQuiet), isErrorShown: error.isShown };
            request.listeners.add(listener);
            if (request.isRetrying) listener.showRetry();

            /** @type {Promise<T>} */ (request.promise).then(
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
            const key = store ? getKey(currentSource) : "";
            if (cache !== undefined) {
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
     * @param {(signal: AbortSignal) => R | Promise<R>} run
     * @param {RequestDefaults} options - What is missing is taken from setRequestDefaults().
     * @param {AbortSignal} abortSignal
     * @param {(reason: unknown) => void} [announceRetry] - Runs before each new attempt, with the error of the last one.
     * @returns {Promise<R>}
     */
    async function runWithRetries(run, options, abortSignal, announceRetry = () => {}) {
        const { retries = requestDefaults.retries, shouldRetry = requestDefaults.shouldRetry, timeout = requestDefaults.timeout } = options;
        for (let attempt = 1; ; attempt++) {
            try {
                return await (timeout > 0 ? runWithLimit(run, timeout, abortSignal) : run(abortSignal));
            } catch (reason) {
                if (abortSignal.aborted || attempt > retries || !shouldRetry(reason)) throw reason;
                announceRetry(reason);
            }
            await wait(RETRY_DELAY * attempt, abortSignal);
        }
    }

    /**
     * Runs something that stops being waited for when it is cancelled or its time ends, even if it ignores its signal.
     * @template R
     * @param {(signal: AbortSignal) => R | Promise<R>} run
     * @param {number} timeout - Milliseconds. With 0, there is no limit.
     * @param {AbortSignal} abortSignal - Cancels it.
     * @returns {Promise<R>}
     */
    function runWithLimit(run, timeout, abortSignal) {
        const controller = new AbortController();
        /** @type {number | undefined} */
        let timer;
        /** @type {() => void} */
        let cancel;

        return /** @type {Promise<R>} */ (new Promise((resolve, reject) => {
            const stop = (/** @type {unknown} */ reason) => {
                reject(reason);
                controller.abort(reason);
            };
            cancel = () => stop(abortSignal.reason);
            abortSignal.addEventListener("abort", cancel);
            if (timeout > 0) timer = setTimeout(() => stop(new DOMException(`There was no answer in ${timeout} ms`, "TimeoutError")), timeout);
            // resolve(promise) would ignore a later reject(), so the promise is followed instead
            Promise.resolve(run(controller.signal)).then(resolve, reject);
        })).finally(() => {
            clearTimeout(timer);
            abortSignal.removeEventListener("abort", cancel);
        });
    }

    /**
     * Tells onRequestError() that a request failed.
     * @param {unknown} reason
     */
    function announceError(reason) {
        document.dispatchEvent(new CustomEvent(REQUEST_ERROR_EVENT, { detail: reason }));
    }

    /**
     * Runs a function each time that a request of the app fails: of resource(), pagedResource(), action() or createForm().
     * The page still shows the error where it belongs. It does not run for what was cancelled, nor while it is tried again.
     * @param {(error: any) => void} handler - For example, asks to log in again if the session ended.
     * @returns {() => void} Stops listening.
     */
    function onRequestError(handler) {
        const listener = (/** @type {Event} */ event) => handler(/** @type {CustomEvent} */ (event).detail);
        document.addEventListener(REQUEST_ERROR_EVENT, listener);
        return () => document.removeEventListener(REQUEST_ERROR_EVENT, listener);
    }

    /**
     * Shows something once its data is loaded. Meanwhile, shows the state of the request.
     * The view runs once: when the data is loaded again, only what reads it changes.
     * @template T
     * @overload
     * @param {Loadable<T>} source
     * @param {(data: Item<T>) => Child} view - Receives the data: data() is all of it, and data.name a function that reads a field.
     * @param {LoadStates} [states]
     * @returns {Node[]}
     */
    /**
     * Shows something once the data of several resources is loaded. Meanwhile, shows the state of the requests.
     * @template {[] | Loadable[]} L
     * @overload
     * @param {L} source
     * @param {(...data: { [K in keyof L]: LoadedData<L[K]> }) => Child} view - Receives the data of each one.
     * @param {LoadStates} [states]
     * @returns {Node[]}
     */
    /**
     * Shows something once its data is loaded. Meanwhile, shows the state of the request.
     * The view runs once: when the data is loaded again, only what reads it changes.
     * @param {Loadable | Loadable[]} source - A resource, or an array to wait for several.
     * @param {(...data: any[]) => Child} view - Receives the data of each one.
     * @param {LoadStates} [states]
     * @returns {Node[]}
     */
    function whenLoaded(source, view, { loading, error, empty, retrying, delay = 0 } = {}) {
        const loads = /** @type {Loadable[]} */ (Array.isArray(source) ? source : [source]);
        if (loads.some(load => typeof load?.isLoading !== "function")) {
            throw new Error("hui: whenLoaded() needs a resource, not its data: whenLoaded(users, ...), without the parentheses of users()");
        }

        const hasData = () => loads.every(load => load() !== undefined);
        const isEmpty = () => {
            const data = Array.isArray(source) ? undefined : loads[0]();
            return Array.isArray(data) && data.length === 0;
        };
        const showView = () => view(...loads.map(load => createItem(Object.assign(() => load(), { peek: () => untracked(load) }))));
        const content = when(hasData, empty ? () => when(isEmpty, empty, showView) : showView, loading && (() =>
            when(() => loads.some(load => load.isLoading()), () => showLater(loading, delay))
        ));

        /** Repeats what failed. */
        function retry() {
            for (const load of loads) {
                if (untracked(load.error) !== null) (retryFunctions.get(load) ?? load.reload)();
            }
        }

        // Without a view for the errors nobody reads them, so they go to the console
        const failure = error && computed(() => loads.map(load => load.error()).find(reason => reason !== null) ?? null);
        return /** @type {Node[]} */ ([
            failure && when(() => failure() !== null, () => /** @type {any} */ (() => {
                const reason = failure();
                return untracked(() => error(reason, retry));
            })),
            content,
            retrying && when(() => loads.some(load => load.isRetrying()), retrying)
        ].filter(Boolean));
    }

    /**
     * Shows something only if it is still needed after some time.
     * @param {() => Child} view
     * @param {number} delay - Milliseconds.
     * @returns {Child}
     */
    function showLater(view, delay) {
        if (delay <= 0) return view();
        const isVisible = signal(false);
        const timer = setTimeout(() => isVisible.set(true), delay);
        onCleanup(() => clearTimeout(timer));
        return when(isVisible, view);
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
        const creator = createCreator();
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
                const run = (/** @type {AbortSignal} */ signal) => loadChecked(source, cursor, signal);
                const report = getInspector()?.requested("load more", creator, { source });
                const request = untracked(() => runWithRetries(run, options, current.signal, reason => report?.retried(reason)));
                reportEnd(report, request, current.signal);
                const page = await request;
                if (controller !== current) return false;
                others.set({ firstPage: first, pages: [...pages.peek().slice(1), page] });
                return true;
            } catch (reason) {
                if (controller === current) {
                    error.set(reason);
                    announceError(reason);
                }
                return false;
            } finally {
                if (controller === current) {
                    controller = null;
                    isLoadingMore.set(false);
                }
            }
        }

        const pagedList = Object.assign(() => items(), {
            isLoading: () => firstPage.isLoading(),
            isLoadingMore: () => isLoadingMore(),
            isRetrying: () => firstPage.isRetrying(),
            hasMore: () => next() !== null,
            error: () => firstPage.error() ?? error.read(),
            loadMore,
            reload: firstPage.reload
        });
        retryFunctions.set(pagedList, () => { untracked(firstPage.error) === null ? loadMore() : firstPage.reload(); });
        return pagedList;
    }

    /**
     * Wraps a function that can be cancelled: it receives { signal } after its values.
     * @template T
     * @template {any[]} A
     * @overload
     * @param {(...args: [...A, { signal: AbortSignal }]) => T | Promise<T>} save
     * @param {ActionOptions<A> & { cancelable: true }} options
     * @returns {Action<T, A>}
     */
    /**
     * Wraps a function that saves something. While it runs, running it again is ignored: a double click saves once.
     * @template T
     * @template {any[]} A
     * @overload
     * @param {(...args: A) => T | Promise<T>} save
     * @param {ActionOptions<A>} [options]
     * @returns {Action<T, A>}
     */
    /**
     * Wraps a function that saves something. While it runs, running it again is ignored: a double click saves once.
     * @param {(...args: any[]) => any} save
     * @param {ActionOptions<any[]>} [options]
     * @returns {Action<any, any[]>}
     */
    function action(save, { refresh: names = [], preview, parallel = false, timeout = 0, cancelable = false } = {}) {
        /** @type {Set<AbortController>} */
        const controllers = new Set(); // One for each run
        const creator = createCreator();
        const runCount = signal(0);
        const isRunning = computed(() => runCount() > 0);
        const result = signal(/** @type {any} */ (undefined));
        const error = createErrorSignal();

        /**
         * Saves, and keeps the error instead of throwing it.
         * @param {any[]} args
         * @returns {Promise<boolean>}
         */
        async function run(...args) {
            if (isRunning.peek() && !parallel) return false;
            const controller = new AbortController();
            controllers.add(controller);
            runCount.update(count => count + 1);
            error.set(null);
            /** @type {Preview[]} */
            let previews = [];
            const report = getInspector()?.requested("save", creator, { source: args.length > 1 ? args : args[0] });
            try {
                previews = [untracked(() => preview?.(...args)) ?? []].flat();
                const start = (/** @type {AbortSignal} */ signal) => cancelable ? save(...args, { signal }) : save(...args);
                const mustLimit = cancelable || timeout > 0;
                replace(result, await untracked(() => mustLimit ? runWithLimit(start, timeout, controller.signal) : start(controller.signal)));
                for (const { confirm } of previews) confirm();
                report?.finished("done");
                refresh(...names);
                return true;
            } catch (reason) {
                for (const { undo } of previews) undo();
                report?.finished(controller.signal.aborted ? "cancelled" : "failed", reason);
                if (controller.signal.aborted) return false; // The user cancelled it: it is not an error
                error.set(reason);
                announceError(reason);
                return false;
            } finally {
                controllers.delete(controller);
                runCount.update(count => count - 1);
            }
        }

        /** Stops waiting for what is running. */
        function cancel() {
            if (!cancelable) throw new Error("hui: to use cancel(), create the action with action(save, { cancelable: true })");
            for (const controller of controllers) controller.abort();
        }

        return { run, isRunning, error: () => error.read(), result, cancel };
    }

    /**
     * Chooses the options that every resource() and pagedResource() uses, unless it has its own. Call it once, when the app starts.
     * Saving is not affected: action() and createForm() never try again on their own.
     * @param {RequestDefaults} defaults - What is missing goes back to its normal value.
     */
    function setRequestDefaults(defaults) {
        const wrongName = Object.keys(defaults).find(name => !Object.hasOwn(NO_DEFAULTS, name));
        if (wrongName !== undefined) throw new Error(`hui: setRequestDefaults() does not accept "${wrongName}", only: ${Object.keys(NO_DEFAULTS).join(", ")}`);
        requestDefaults = { ...NO_DEFAULTS, ...defaults };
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
        for (const [signalKey, { reload }] of (storageArea && storedSignals.get(storageArea)) ?? []) {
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
        const signals = storedSignals.get(storage) ?? new Map();
        storedSignals.set(storage, signals);
        if (signals.has(key)) return signals.get(key).value;

        /** @returns {T} */
        const readStorage = () => {
            const text = storage.getItem(key);
            if (text === null) return initialValue;
            try {
                return JSON.parse(text);
            } catch {
                warn(`hui: what is stored in "${key}" is not valid, so its initial value is used`);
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
                warn(`hui: "${key}" could not be stored, so it will be lost when the page is closed`, reason);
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
        const store = caches.get(name) ?? { data: new Map(), requests: new Map() };
        caches.set(name, store);
        return store;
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
        if (data.size > MAX_CACHED_SOURCES) data.delete([...data.keys()][0]);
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
        const creator = createCreator();

        effect(() => {
            let isOpen = true;
            replace(value, initialValue);
            const close = connect(
                (nextValue) => { if (isOpen) value.set(nextValue); }, // A closed connection can still deliver something
                (change) => { if (isOpen) value.update(change); }
            );
            if (typeof close !== "function") throw new Error("hui: liveSignal() needs a function that returns how to close the connection: () => socket.close()");
            const report = getInspector()?.requested("connection", creator);
            onCleanup(() => {
                isOpen = false;
                report?.finished("closed");
                close();
            });
        });

        return computed(value);
    }

    return { resource, action, refresh, clearCache, setRequestDefaults, pagedResource, storedSignal, liveSignal, whenLoaded, onRequestError };
}

{
    const page = /** @type {any} */ (globalThis);
    if (!page.hui) throw new Error("hui: load hui.js before hui-data.js");
    if (!page.hui.resource) Object.assign(page.hui, createHuiData(page.hui));
    // Not var, so that a script can declare those names for itself
    for (const name of ["refresh", "clearCache", "setRequestDefaults", "pagedResource", "storedSignal", "liveSignal", "whenLoaded", "onRequestError"]) page[name] = page.hui[name];
}

// eslint-disable-next-line no-unused-vars -- global, for the scripts of the page
var { resource, action } = /** @type {ReturnType<typeof createHuiData>} */ (/** @type {any} */ (globalThis).hui);
