// hui-list: long lists that only draw their visible rows. Optional, load it after hui.js.
// With modules, import from "./hui-list.module.js".

/**
 * @typedef {Object} VirtualListOptions
 * @property {number} rowHeight - The height of every row, in pixels. What does not fit is hidden.
 * @property {string} height - The height of the list, with its unit: "400px", "60vh".
 * @property {() => unknown} [resetOn] - Goes back to the first row when its value changes, for example a search.
 * @property {() => void} [onEnd] - Runs when the last rows are near, for example to load more: pagedResource().loadMore.
 */

/**
 * @param {ReturnType<typeof createHui> & {
 *     createItem: <T>(read: ReadonlySignal<T>) => Item<T>,
 *     createKeyReader: <T>(key: ItemKey<T>) => (item: T) => unknown
 * }} hui
 */
function createHuiList({ signal, computed, effect, onCleanup, untracked, flushUpdates, each, div, createItem, createKeyReader }) {
    /**
     * Shows a list of thousands of rows in a box with its own scroll. It works like each(), but only the rows
     * near the visible part exist: one that moves far away is removed, along with what the user wrote in it.
     * @template T
     * @param {Reactive<T[]>} items
     * @param {ItemKey<T>} key - The field that identifies each item, such as "id", or a function that returns something unique.
     * @param {(item: Item<T>) => Element} view - Returns the element of an item.
     * @param {VirtualListOptions} options
     */
    function virtualList(items, key, view, { rowHeight, height, resetOn, onEnd }) {
        if (!(rowHeight > 0)) throw new Error("hui: virtualList() needs the height of its rows in pixels, such as { rowHeight: 40 }");
        if (typeof height !== "string") throw new Error('hui: virtualList() needs its height with a unit, such as { height: "400px" }');

        const getKey = createKeyReader(key);
        const getItems = () => typeof items === "function" ? items() : items;
        const count = computed(() => getItems().length);
        const scrollTop = signal(0);
        const viewHeight = signal(window.innerHeight); // Until it is in the page and can be measured
        const isMeasured = signal(false);

        // One more screen on each side, so that scrolling fast does not show gaps
        const rowsPerView = computed(() => Math.ceil(viewHeight() / rowHeight) + 1);
        const first = computed(() => {
            const firstVisible = Math.min(Math.floor(scrollTop() / rowHeight), count() - rowsPerView());
            return Math.max(0, firstVisible - rowsPerView());
        });
        const last = computed(() => Math.min(count(), first() + rowsPerView() * 3));

        const rows = computed(() => getItems().slice(first(), last()).map((item, offset) => ({ item, index: first() + offset })));

        const content = div(
            each(rows, ({ item }) => getKey(item), row => {
                const item = createItem(computed(() => row().item));
                return div(view(item))
                    .$attr("role", "listitem")
                    .$attr("aria-posinset", () => row().index + 1)
                    .$attr("aria-setsize", count)
                    .$style("height", `${rowHeight}px`)
                    .$style("overflow", "hidden");
            }))
            .$style("box-sizing", "border-box")
            .$style("height", () => `${count() * rowHeight}px`)
            .$style("padding-top", () => `${first() * rowHeight}px`);

        const list = div(content)
            .$attr("role", "list")
            .$attr("tabindex", 0) // To scroll with the keyboard
            .$style("height", height)
            .$style("overflow-y", "auto")
            .$style("overflow-anchor", "none");

        /** Shows the rows of the new position. */
        function handleScroll() {
            const hasFocus = () => content.contains(/** @type {Document | ShadowRoot} */ (content.getRootNode()).activeElement);
            const hadFocus = hasFocus();
            scrollTop.set(list.scrollTop);
            flushUpdates(); // Before the browser paints

            // The row with the focus was removed: the keyboard continues in the list
            if (hadFocus && !hasFocus()) list.focus({ preventScroll: true });
        }

        effect(() => {
            const observer = new ResizeObserver(() => {
                if (list.clientHeight === 0) return; // Hidden
                viewHeight.set(list.clientHeight);
                isMeasured.set(true);
                handleScroll(); // Hiding it can also reset its position
            });
            observer.observe(list);
            list.addEventListener("scroll", handleScroll, { passive: true });
            onCleanup(() => {
                observer.disconnect();
                list.removeEventListener("scroll", handleScroll);
            });
        });

        if (resetOn) {
            const reason = computed(resetOn);
            let isFirstRun = true;
            effect(() => {
                reason();
                if (!isFirstRun) list.scrollTop = 0;
                isFirstRun = false;
                scrollTop.set(0); // The scroll event arrives later
            });
        }

        effect(() => {
            getItems(); // Runs again with other items, even if there are as many
            // Before it is measured it seems as high as the window, and would ask for rows that nobody needs
            if (onEnd && isMeasured() && count() > 0 && last() === count()) untracked(onEnd);
        });

        return list;
    }

    return { virtualList };
}

{
    const page = /** @type {any} */ (globalThis);
    if (!page.hui) throw new Error("hui: load hui.js before hui-list.js");
    if (!page.hui.virtualList) Object.assign(page.hui, createHuiList(page.hui));
    page.virtualList = page.hui.virtualList; // Not var, so that a script can declare that name for itself
}
