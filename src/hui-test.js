// hui-test: uses a component like a person would, to test it. Optional, load it after hui.js, only in the page of your tests.
// With modules, import from "./hui-test.module.js".

/**
 * A component mounted for a test. A target is an element, or a CSS selector.
 * After each action the page is already updated, and an error of the component makes the action fail.
 * @typedef {Object} TestScreen
 * @property {HTMLElement} root - The element that contains the component.
 * @property {() => string} text - All its text, with single spaces.
 * @property {(selector: string, text?: string) => any} find - The first element with that selector and, if given, that text inside. It fails if there is none.
 * @property {(selector: string, text?: string) => any[]} findAll - All of them, or an empty array.
 * @property {(label: string) => any} field - The field with that label, or with that aria-label.
 * @property {(target: string | Element) => Promise<void>} click
 * @property {(target: string | Element, value: string | number) => Promise<void>} type - Replaces what a field contains. In a select, chooses the option with that value or text.
 * @property {(key: string) => Promise<void>} press - Presses a key where the focus is, such as "Escape". "Enter" in a field sends its form.
 * @property {() => Promise<void>} leave - Takes the focus away from the current field.
 * @property {<T>(check: () => T, options?: { timeout?: number }) => Promise<T>} waitFor - Waits until the function returns something true, for example when data arrives, and returns it.
 * @property {() => void} remove - Removes the component. Call it at the end of the test.
 */

/** @param {ReturnType<typeof createHui>} hui */
function createHuiTest({ newApp, guard, flushUpdates }) {
    const DEFAULT_TIMEOUT = 2000; // Milliseconds
    let mountCount = 0;

    /**
     * Shows a component in the page and returns what a test needs to use it.
     * @param {() => Child} component
     * @returns {TestScreen}
     */
    function mountTest(component) {
        const root = document.createElement("div");
        root.id = `hui-test-${++mountCount}`;
        document.body.append(root);

        /** @type {{ reason: unknown } | null} */
        let failure = null;
        const removeApp = newApp(() => guard(component, (reason) => {
            failure = { reason };
            return null;
        }), `#${root.id}`);

        /** Applies the pending changes, and fails if the component failed. */
        function update() {
            flushUpdates();
            if (!failure) return;
            const { reason } = failure;
            failure = null;
            throw reason;
        }

        /** Waits for the code that runs right after an event, such as the errors of a form. */
        async function settle() {
            await new Promise(resolve => setTimeout(resolve));
            update();
        }

        /** Removes the component and its element. */
        function remove() {
            removeApp();
            root.remove();
            for (const popover of getPopovers()) popover.hidePopover();
            for (const dialog of getDialogs()) dialog.close();
        }

        /**
         * The menus and panels of hui-popover.js that are open, from the first to the last.
         * @returns {HTMLElement[]}
         */
        function getPopovers() {
            const popovers = /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll("[popover]"));
            return [...popovers].filter(popover => popover.matches(":popover-open"));
        }

        /** The component, and what is open over the page: dialogs, menus and panels. */
        function getAreas() {
            const areas = [root, ...getDialogs(), ...getPopovers()];
            return areas.filter(area => !areas.some(other => other !== area && other.contains(area)));
        }

        /**
         * Closes the menus and panels that a click closes: the ones that do not contain it. Their button closes them on its own.
         * @param {Element} element - What is clicked.
         */
        function closePopovers(element) {
            for (const popover of getPopovers().reverse()) {
                if (!popover.contains(element) && !element.closest(`[aria-controls="${popover.id}"]`)) popover.hidePopover();
            }
        }

        /**
         * The dialogs of openDialog() that are open, from the first to the last.
         * @returns {HTMLDialogElement[]}
         */
        function getDialogs() {
            const dialogs = /** @type {NodeListOf<HTMLDialogElement>} */ (document.querySelectorAll("body > dialog"));
            return [...dialogs].filter(dialog => dialog.open);
        }

        /**
         * The text of the component and of what is open over it.
         * @returns {string}
         */
        function readAll() {
            return getAreas().map(readText).filter(Boolean).join(" ");
        }

        /**
         * The elements with a selector and a text.
         * @param {string} selector
         * @param {string} [text]
         * @returns {Element[]}
         */
        function findAll(selector, text = "") {
            update();
            return getAreas().flatMap(area => [...area.querySelectorAll(selector)]).filter(element => readText(element).includes(text) && !element.closest("[inert]"));
        }

        /**
         * The first element with a selector and a text. If there is none, it tells what the page shows.
         * @param {string} selector
         * @param {string} [text]
         * @returns {Element}
         */
        function find(selector, text = "") {
            const [element] = findAll(selector, text);
            if (element) return element;
            throw new Error(`hui-test: there is no "${selector}"${text && ` with "${text}"`} in: ${readAll()}`);
        }

        /**
         * The field with a label or an aria-label.
         * @param {string} name
         * @returns {Element}
         */
        function field(name) {
            const byLabel = findAll("label", name).map(label => /** @type {HTMLLabelElement} */ (label).control);
            const byAttribute = findAll("[aria-label]").filter(element => element.getAttribute("aria-label")?.includes(name));
            const element = [...byLabel, ...byAttribute].find(Boolean);
            if (element) return element;
            throw new Error(`hui-test: there is no field "${name}" in: ${readAll()}`);
        }

        /**
         * The element of a target. It can be any element, but these two have all the properties that are used.
         * @param {string | Element} target
         */
        const getElement = (target) => /** @type {HTMLInputElement | HTMLSelectElement} */ (typeof target === "string" ? find(target) : target);

        /**
         * Sends the same events as a real click, in the same order.
         * @param {string | Element} target
         */
        async function click(target) {
            const element = getElement(target);
            if (element.disabled) throw new Error(`hui-test: "${readText(element)}" is disabled, so it cannot be clicked`);

            const options = { bubbles: true, cancelable: true, composed: true };
            element.dispatchEvent(new PointerEvent("pointerdown", options));
            const mustFocus = element.dispatchEvent(new MouseEvent("mousedown", options));
            if (mustFocus) moveFocus(element);
            element.dispatchEvent(new PointerEvent("pointerup", options));
            closePopovers(element);
            element.dispatchEvent(new MouseEvent("mouseup", options));
            element.click();
            await settle();
        }

        /**
         * Replaces the value of a field, and tells the component.
         * @param {string | Element} target
         * @param {string | number} value
         */
        async function type(target, value) {
            const element = getElement(target);
            if (element.disabled) throw new Error("hui-test: the field is disabled, so nothing can be written in it");
            moveFocus(element);

            if (element instanceof HTMLSelectElement) {
                const option = [...element.options].find(option => option.value === String(value) || option.text === String(value));
                if (!option) throw new Error(`hui-test: the list has no option "${value}"`);
                option.selected = true;
            } else {
                element.value = String(value);
            }
            element.dispatchEvent(new InputEvent("input", { bubbles: true }));
            element.dispatchEvent(new Event("change", { bubbles: true }));
            await settle();
        }

        /**
         * Presses a key where the focus is.
         * @param {string} key
         */
        async function press(key) {
            const element = /** @type {HTMLElement} */ (document.activeElement ?? document.body);
            const isAllowed = element.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
            const isSending = key === "Enter" && element instanceof HTMLInputElement;
            if (isAllowed && isSending) element.form?.requestSubmit();
            if (isAllowed && key === "Escape") await closeLast();
            element.dispatchEvent(new KeyboardEvent("keyup", { key, bubbles: true }));
            await settle();
        }

        /** What the browser does with Escape: closes the menu, panel or dialog in front, unless the dialog prevents it. */
        async function closeLast() {
            const popover = getPopovers().at(-1);
            if (popover) return popover.hidePopover();

            const dialog = getDialogs().at(-1);
            if (!dialog?.dispatchEvent(new Event("cancel", { cancelable: true }))) return;

            const isClosed = new Promise(resolve => dialog.addEventListener("close", resolve, { once: true }));
            dialog.close();
            await isClosed; // The browser sends this event a little later
        }

        /** Takes the focus away, as when the user leaves the field. */
        async function leave() {
            moveFocus(null);
            await settle();
        }

        /**
         * Repeats a check until it returns something true. If time runs out, it fails with the last error.
         * @template T
         * @param {() => T} check
         * @param {{ timeout?: number }} [options]
         * @returns {Promise<T>}
         */
        async function waitFor(check, { timeout = DEFAULT_TIMEOUT } = {}) {
            const start = Date.now();
            for (;;) {
                update();
                /** @type {T | undefined} */
                let result;
                /** @type {unknown} */
                let reason = null;
                try {
                    result = check();
                } catch (error) {
                    reason = error; // For example, find() before the element exists
                }
                if (result) return result;
                if (Date.now() - start >= timeout) {
                    throw reason ?? new Error(`hui-test: it did not happen in ${timeout} ms: ${check}. The page shows: ${readAll()}`);
                }
                await new Promise(resolve => setTimeout(resolve, 10));
            }
        }

        const text = () => {
            update();
            return readAll();
        };

        try {
            update();
        } catch (reason) {
            remove();
            throw reason;
        }
        return { root, text, find, findAll, field, click, type, press, leave, waitFor, remove };
    }

    /**
     * The text of an element, with single spaces.
     * @param {Element} element
     * @returns {string}
     */
    function readText(element) {
        return element.textContent.replace(/\s+/g, " ").trim();
    }

    /**
     * Moves the focus. If the window is not in front, the browser does not send its events, so they are sent here.
     * @param {Element | null} element - Null to take the focus away.
     */
    function moveFocus(element) {
        const previous = /** @type {HTMLElement | null} */ (document.activeElement);
        /** @type {HTMLElement | null} */
        const next = element?.closest("a[href], button, input, select, textarea, [tabindex]") ?? null;
        if (next === previous) return;

        /**
         * Runs a change of focus, and sends the events that the browser did not.
         * @param {HTMLElement | null} target
         * @param {string[]} names
         * @param {() => void} change
         */
        const sendIfMissing = (target, names, change) => {
            const missing = new Set(names);
            const controller = new AbortController();
            for (const name of names) target?.addEventListener(name, () => missing.delete(name), { signal: controller.signal });
            change();
            controller.abort();
            for (const name of missing) target?.dispatchEvent(new FocusEvent(name, { bubbles: name.startsWith("focus") }));
        };

        if (previous !== document.body) sendIfMissing(previous, ["blur", "focusout"], () => previous?.blur());
        if (next) sendIfMissing(next, ["focus", "focusin"], () => next.focus({ preventScroll: true }));
    }

    return { mountTest };
}

{
    const page = /** @type {any} */ (globalThis);
    if (!page.hui) throw new Error("hui: load hui.js before hui-test.js");
    if (!page.hui.mountTest) Object.assign(page.hui, createHuiTest(page.hui));
    page.mountTest = page.hui.mountTest; // Not var, so that a script can declare that name for itself
}
