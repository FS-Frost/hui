// hui-data: reads and saves data. Optional, load it after hui.js.
// With modules, import from "./hui-data.module.js".

/**
 * @template T
 * @typedef {(() => T | undefined) & {
 *     isLoading: () => boolean,
 *     error: () => any,
 *     reload: () => void
 * }} Resource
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
    /**
     * Loads data, and loads it again whenever its source changes. Only the answer to the last request is shown.
     * @template S, T
     * @param {() => S} getSource - Reads the signals the data depends on. Nothing is loaded while it returns null, undefined or false.
     * @param {(source: Exclude<S, null | undefined | false>, options: { signal: AbortSignal }) => T | Promise<T>} load - Pass the AbortSignal to fetch() to cancel old requests.
     * @param {{ keepPrevious?: boolean }} [options] - keepPrevious shows the previous data while the next one arrives, for example in a search.
     * @returns {Resource<T>}
     */
    function resource(getSource, load, { keepPrevious = false } = {}) {
        const source = computed(getSource);
        const data = signal(undefined);
        const isLoading = signal(false);
        const error = createErrorSignal();
        const reloadCount = signal(0);
        let previousReloadCount = 0;

        function show(nextData, nextError, isStillLoading) {
            replace(data, nextData);
            error.set(nextError);
            isLoading.set(isStillLoading);
        }

        effect(() => {
            const isReload = reloadCount() !== previousReloadCount;
            previousReloadCount = reloadCount.peek();

            const controller = new AbortController();
            onCleanup(() => controller.abort());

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

            show(isReload || keepPrevious ? data.peek() : undefined, null, true);

            // Inside an async function, an error thrown by load() is also a rejection
            const request = untracked(async () => load(/** @type {any} */ (currentSource), { signal: controller.signal }));
            request.then(
                (result) => { if (!controller.signal.aborted) show(result, null, false); },
                (reason) => { if (!controller.signal.aborted) show(data.peek(), reason, false); }
            );
        });

        return Object.assign(() => data(), {
            isLoading: () => isLoading(),
            error: () => error.read(),
            reload: () => reloadCount.update(count => count + 1)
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

    // An error that the page never shows goes to the console, so that it does not go unnoticed
    function createErrorSignal() {
        const error = signal(null);
        let isShown = false;

        return {
            read: () => {
                isShown = true;
                return error();
            },
            set: (reason) => {
                replace(error, reason);
                if (reason !== null && !isShown) console.error(reason);
            }
        };
    }

    // An API may return the same object twice: that is not a mistake to warn about
    function replace(target, value) {
        if (!Object.is(target.peek(), value)) target.set(value);
    }

    return { resource, action };
}

if (!globalThis.hui) throw new Error("hui: load hui.js before hui-data.js");
if (!globalThis.hui.resource) Object.assign(globalThis.hui, createHuiData(globalThis.hui));

var { resource, action } = /** @type {ReturnType<typeof createHuiData>} */ (globalThis.hui);
