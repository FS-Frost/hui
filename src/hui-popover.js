// hui-popover: menus and panels that open next to a button. Optional, load it after hui.js.
// With modules, import from "./hui-popover.module.js".
// It uses the popover of the browser, so it needs Chrome or Edge 114, Safari 17, or Firefox 125.

/**
 * @typedef {Object} PopoverOptions
 * @property {"start" | "end"} [align] - The side of the button that it is aligned with. By default, "start": the left one, in languages written from left to right.
 */

/** @param {ReturnType<typeof createHui>} hui */
function createHuiPopover({ effect, listen, onCleanup, untracked, div }) {
    const ITEMS = "button, a[href], [role^='menuitem']";
    const FOCUSABLE = "input, select, textarea, button, a[href], summary, [tabindex]";
    let popoverCount = 0;

    /**
     * Makes a button open a menu: a list of actions, which are buttons or links. It closes when one is chosen, with Escape, with a click outside,
     * or when the screen of the router changes. The arrows, Home, and End move through it.
     * @template {HTMLElement} E
     * @param {E} opener - The button.
     * @param {() => Child} view - Returns the content, or a div() to give it classes. It runs each time that the menu opens.
     * @param {PopoverOptions} [options]
     * @returns {E} The same button.
     */
    function menu(opener, view, options) {
        const { open } = connect(opener, view, options, true);
        opener.addEventListener("keydown", (event) => {
            if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
            event.preventDefault(); // It would scroll the page
            open(event.key === "ArrowUp");
        });
        return opener;
    }

    /**
     * Makes a button open a panel with any content, such as the filters of a list. It stays open while it is used,
     * and closes with close(), Escape, a click outside, or when the screen of the router changes.
     * @template {HTMLElement} E
     * @param {E} opener - The button.
     * @param {(close: () => void) => Child} view - Returns the content, or a div() to give it classes. It runs each time that the panel opens.
     * @param {PopoverOptions} [options]
     * @returns {E} The same button.
     */
    function popover(opener, view, options) {
        connect(opener, view, options, false);
        return opener;
    }

    /**
     * What menus and panels share: a button that opens and closes something.
     * @param {HTMLElement} opener
     * @param {(close: () => void) => Child} view
     * @param {PopoverOptions | undefined} options
     * @param {boolean} isMenu
     */
    function connect(opener, view, { align = "start" } = {}, isMenu) {
        /** @type {{ close: () => void, remove: () => void } | null} */
        let current = null;
        let wasOpen = false;

        opener.setAttribute("aria-haspopup", isMenu ? "menu" : "dialog");
        opener.setAttribute("aria-expanded", "false");
        if (opener instanceof HTMLButtonElement && !opener.hasAttribute("type")) opener.type = "button"; // It must not send a form

        /**
         * Opens it, if it is closed.
         * @param {boolean} [isFromEnd] - Starts in the last action of a menu.
         */
        function open(isFromEnd = false) {
            if (current) return;
            current = show(opener, view, align, isMenu, isFromEnd, () => { current = null; });
        }

        // The browser closes it when the button is released, right before the click, which would open it again
        opener.addEventListener("pointerdown", () => { wasOpen = current !== null; });
        opener.addEventListener("click", (event) => {
            const mustOpen = !current && !(event.detail > 0 && wasOpen); // The detail of a click made with the keyboard is 0
            wasOpen = false;
            if (mustOpen) open();
            else current?.close();
        });

        try {
            onCleanup(() => current?.remove());
        } catch {
            // The button was created outside a component
        }
        return { open };
    }

    /**
     * Shows the content next to a button.
     * @param {HTMLElement} opener
     * @param {(close: () => void) => Child} view
     * @param {"start" | "end"} align
     * @param {boolean} isMenu
     * @param {boolean} isFromEnd
     * @param {() => void} onHidden - Runs as soon as it closes.
     * @returns {{ close: () => void, remove: () => void } | null} Null if the view closed it.
     */
    function show(opener, view, align, isMenu, isFromEnd, onHidden) {
        if (!("popover" in HTMLElement.prototype)) throw new Error("hui: menu() and popover() need a newer browser: Chrome or Edge 114, Safari 17, or Firefox 125");

        /** @type {HTMLElement | null} */
        let element = null;
        let isHidden = false;
        let stop = () => {};

        /** Hides it. It is removed a moment later, so that a link that was just clicked still works. */
        function close() {
            if (element?.matches(":popover-open")) element.hidePopover();
            handleHidden();
        }

        /** Leaves the button as it was, and gives it the focus if it was inside. */
        function handleHidden() {
            if (isHidden) return;
            isHidden = true;
            onHidden();
            opener.setAttribute("aria-expanded", "false");
            opener.removeAttribute("aria-controls");
            if (element && hasFocus(element)) opener.focus({ preventScroll: true });
        }

        /** Removes it now, with its effects and cleanups. */
        function remove() {
            close();
            element?.remove();
            stop();
        }

        /** @type {{ reason: unknown } | null} */
        let failure = null;
        // An effect owns what the view creates, so that it can be disposed. The view runs only once
        stop = effect(() => untracked(() => {
            try {
                element = createElement(view(close));
                if (!isHidden) prepare(element, opener, align, isMenu, close);
            } catch (reason) {
                failure = { reason };
            }
        }));
        const { reason } = /** @type {{ reason: unknown }} */ (failure ?? {});
        const created = /** @type {HTMLElement | null} */ (element);
        if (failure || isHidden || !created) {
            stop();
            if (failure) throw reason;
            return null;
        }

        created.addEventListener("beforetoggle", (event) => {
            if (event.newState === "closed") handleHidden(); // Also with Escape and a click outside
        });
        created.addEventListener("toggle", (event) => {
            if (event.newState === "closed") remove();
        });
        findContainer(opener).append(created);
        created.showPopover({ source: opener }); // With the source, Tab continues after the button
        opener.setAttribute("aria-expanded", "true");
        opener.setAttribute("aria-controls", created.id);
        place(created, opener, align);
        if (isMenu) focusItem(created, isFromEnd ? -1 : 0);
        else focusInside(created);
        return { close, remove };
    }

    /**
     * The element of a content. A lonely button is an action of the menu, and not the menu.
     * @param {Child} content
     * @returns {HTMLElement}
     */
    function createElement(content) {
        return content instanceof HTMLElement && !content.matches(FOCUSABLE) ? content : div(content);
    }

    /**
     * Where to add it: inside the dialog or panel of the button, which would otherwise block it or close.
     * @param {HTMLElement} opener
     * @returns {Element | ShadowRoot}
     */
    function findContainer(opener) {
        const root = opener.getRootNode();
        return opener.closest("[popover], dialog") ?? (root instanceof ShadowRoot ? root : document.body);
    }

    /**
     * Gives an element what it needs to be a menu or a panel, before it is shown. It runs in the effect that owns it.
     * @param {HTMLElement} element
     * @param {HTMLElement} opener
     * @param {"start" | "end"} align
     * @param {boolean} isMenu
     * @param {() => void} close
     */
    function prepare(element, opener, align, isMenu, close) {
        const count = ++popoverCount;
        element.id ||= `hui-popover-${count}`;
        element.popover = "auto";
        if (!element.hasAttribute("role")) element.setAttribute("role", isMenu ? "menu" : "dialog");
        if (!element.hasAttribute("aria-label") && !element.hasAttribute("aria-labelledby")) {
            opener.id ||= `hui-popover-button-${count}`;
            element.setAttribute("aria-labelledby", opener.id);
        }
        Object.assign(element.style, { position: "fixed", inset: "auto", boxSizing: "border-box" });

        const update = () => {
            if (element.isConnected) place(element, opener, align);
        };
        const observer = new ResizeObserver(update);
        observer.observe(element);
        observer.observe(opener);
        onCleanup(() => observer.disconnect());
        listen(window, "resize", update);
        listen(window, "scroll", (event) => {
            if (!element.contains(/** @type {Node} */ (event.target))) update();
        }, { capture: true, passive: true }); // Also the boxes with their own scroll
        listen(document, "hui-navigate", close); // Sent by hui-router.js

        if (isMenu) prepareMenu(element, opener, close);
        else {
            element.addEventListener("focusout", ({ relatedTarget }) => {
                const next = /** @type {Node | null} */ (relatedTarget);
                if (next && next !== opener && !element.contains(next)) close(); // The keyboard has left it
            });
        }
    }

    /**
     * The keyboard and the actions of a menu.
     * @param {HTMLElement} element
     * @param {HTMLElement} opener
     * @param {() => void} close
     */
    function prepareMenu(element, opener, close) {
        /** The actions are not steps of Tab: the arrows move through them. */
        const prepareItems = () => {
            for (const item of /** @type {NodeListOf<HTMLElement>} */ (element.querySelectorAll(ITEMS))) {
                if (!item.hasAttribute("role")) item.setAttribute("role", "menuitem");
                item.tabIndex = -1;
            }
        };
        prepareItems();
        const observer = new MutationObserver(prepareItems); // Some can appear later, with when() or each()
        observer.observe(element, { childList: true, subtree: true });
        onCleanup(() => observer.disconnect());

        // Before the handler of the action, so that a dialog that it opens gives the focus back to the button
        element.addEventListener("click", ({ target }) => {
            const item = /** @type {Element} */ (target).closest(ITEMS);
            if (item && element.contains(item) && item.getAttribute("aria-disabled") !== "true") close();
        }, true);

        element.addEventListener("keydown", (event) => {
            const items = getItems(element);
            const index = items.findIndex(hasFocus);
            /** @type {Record<string, () => void>} */
            const keys = {
                ArrowDown: () => focusItem(element, (index + 1) % items.length),
                ArrowUp: () => focusItem(element, index <= 0 ? -1 : index - 1),
                Home: () => focusItem(element, 0),
                End: () => focusItem(element, -1)
            };
            if (event.key === "Tab") close(); // And the browser continues from the button
            else if (Object.hasOwn(keys, event.key)) {
                event.preventDefault();
                keys[event.key]();
            } else if (event.key === " " && items[index] instanceof HTMLAnchorElement) {
                event.preventDefault(); // Space chooses an action, but browsers only do it in buttons
                items[index].click();
            }
        });
    }

    /**
     * The actions of a menu that can be chosen.
     * @param {HTMLElement} element
     * @returns {HTMLElement[]}
     */
    function getItems(element) {
        return [.../** @type {NodeListOf<HTMLElement>} */ (element.querySelectorAll(ITEMS))].filter(canFocus);
    }

    /**
     * Focuses an action.
     * @param {HTMLElement} element - The menu.
     * @param {number} index - From 0, or from -1 to count from the end.
     */
    function focusItem(element, index) {
        const item = getItems(element).at(index);
        if (item) item.focus();
        else focusElement(element);
    }

    /**
     * Focuses the first thing of a panel that can be used, unless the browser has already focused the one with "autofocus".
     * @param {HTMLElement} element
     */
    function focusInside(element) {
        if (hasFocus(element)) return;
        const all = /** @type {NodeListOf<HTMLElement>} */ (element.querySelectorAll(FOCUSABLE));
        const first = [...all].find(other => other.tabIndex >= 0 && canFocus(other));
        if (first) first.focus();
        else focusElement(element);
    }

    /**
     * Focuses the menu or panel itself, so that the keyboard starts there.
     * @param {HTMLElement} element
     */
    function focusElement(element) {
        element.tabIndex = -1;
        element.focus();
    }

    /**
     * If an element is visible and is not disabled.
     * @param {HTMLElement} element
     */
    function canFocus(element) {
        return !element.matches(":disabled") && element.getClientRects().length > 0;
    }

    /**
     * If the focus is in an element or inside it.
     * @param {HTMLElement} element
     */
    function hasFocus(element) {
        return element.contains(/** @type {Document | ShadowRoot} */ (element.getRootNode()).activeElement);
    }

    /**
     * Places it below the button, or above if there is more room, without leaving the window. Its margins are the distance to the button and to the edges.
     * @param {HTMLElement} element
     * @param {HTMLElement} opener
     * @param {"start" | "end"} align
     */
    function place(element, opener, align) {
        const { scrollTop } = element;
        Object.assign(element.style, { left: "0px", top: "0px", maxHeight: "" }); // To measure it with all the room
        const { clientWidth, clientHeight } = document.documentElement;
        const button = opener.getBoundingClientRect();
        const { width, height } = element.getBoundingClientRect();
        const styles = getComputedStyle(element);
        const [marginTop, marginRight, marginBottom, marginLeft] = [styles.marginTop, styles.marginRight, styles.marginBottom, styles.marginLeft].map(parseFloat);

        const roomBelow = clientHeight - button.bottom - marginTop - marginBottom;
        const roomAbove = button.top - marginTop - marginBottom;
        const isBelow = height <= roomBelow || roomBelow >= roomAbove;
        const room = Math.max(0, isBelow ? roomBelow : roomAbove);
        const finalHeight = Math.min(height, room);
        if (height > room) element.style.maxHeight = `${room}px`; // It has its own scroll

        const isRight = (align === "end") !== (getComputedStyle(opener).direction === "rtl");
        const wantedLeft = isRight ? button.right - width : button.left;
        const left = Math.max(marginLeft, Math.min(wantedLeft, clientWidth - width - marginRight));
        element.style.left = `${left - marginLeft}px`;
        element.style.top = `${isBelow ? button.bottom : button.top - finalHeight - marginTop - marginBottom}px`;
        element.scrollTop = scrollTop;
    }

    return { menu, popover };
}

{
    const page = /** @type {any} */ (globalThis);
    if (!page.hui) throw new Error("hui: load hui.js before hui-popover.js");
    if (!page.hui.popover) Object.assign(page.hui, createHuiPopover(page.hui));
    for (const name of ["menu", "popover"]) page[name] = page.hui[name]; // Not var, so that a script can declare these names for itself
}
