// hui-element: turns a component into an HTML tag, such as <user-card>, for any page. Optional, load it after hui.js.
// With modules, import from "./hui-element.module.js".

/**
 * The type of a property. If its first value is null, it accepts anything.
 * @template T
 * @typedef {[T] extends [null | undefined] ? any : T} PropertyType
 */

/**
 * What the view receives: a signal for each property.
 * @template P
 * @typedef {{ [K in keyof P]: Signal<PropertyType<P[K]>> }} PropertySignals
 */

/** @param {ReturnType<typeof createHui>} hui */
function createHuiElement(hui) {
    const { signal } = hui;
    const mountApp = /** @type {(root: Element | ShadowRoot, component: () => Child) => () => void} */ (/** @type {any} */ (hui).mountApp);

    /**
     * Turns a component into an HTML tag that works in any page, also in one made without hui: <user-card name="Ana"></user-card>.
     * The component runs when the tag gets into the page, and is removed with it. Moving the tag keeps its state.
     * @template {Record<string, any>} P
     * @param {`${string}-${string}`} name - With a hyphen, as the browser asks: "user-card".
     * @param {P} properties - What the tag receives, with its first values. The texts, numbers and booleans are also attributes: userName is user-name="Ana".
     * @param {(properties: PropertySignals<P>, host: HTMLElement) => Child} view - Receives each property as a signal, and the tag itself, for example to send events.
     * @param {{ shadow?: boolean }} [options] - shadow: true isolates its styles from the page, and accepts content inside the tag with <slot>.
     * @returns {{ new (): HTMLElement & { [K in keyof P]: PropertyType<P[K]> } }} Its class.
     */
    function defineElement(name, properties, view, { shadow = false } = {}) {
        const names = Object.keys(properties);
        const reserved = names.find(property => property in HTMLElement.prototype);
        if (reserved) throw new Error(`hui: <${name}> cannot have a property "${reserved}", because all the tags already have one. Choose another name`);

        const isAttribute = (/** @type {string} */ property) => ["string", "number", "boolean"].includes(typeof properties[property]);
        const attributes = new Map(names.filter(isAttribute).map(property => [toAttribute(property), property]));

        class HuiElement extends HTMLElement {
            static observedAttributes = [...attributes.keys()];

            /** @type {Record<string, Signal<any>>} */
            #signals = Object.fromEntries(names.map(property => [property, signal(properties[property])]));
            /** @type {Element | ShadowRoot} */
            #root = shadow ? this.attachShadow({ mode: "open" }) : this;
            /** @type {(() => void) | null} */
            #unmount = null;

            constructor() {
                super();
                for (const property of names) {
                    // The page may have set it before this file arrived, and it would hide the one of the class
                    const early = Object.getOwnPropertyDescriptor(this, property);
                    Reflect.deleteProperty(this, property);
                    if (early) this.#signals[property].set(early.value);
                }
            }

            /**
             * The browser runs it for each attribute, also for the first ones.
             * @param {string} attribute
             * @param {string | null} _
             * @param {string | null} text
             */
            attributeChangedCallback(attribute, _, text) {
                const property = /** @type {string} */ (attributes.get(attribute));
                this.#signals[property].set(readAttribute(text, properties[property]));
            }

            connectedCallback() {
                this.#unmount ??= mountApp(this.#root, () => view(/** @type {any} */ (this.#signals), this));
            }

            disconnectedCallback() {
                // Moving a tag takes it out of the page for a moment
                queueMicrotask(() => {
                    if (this.isConnected) return;
                    this.#unmount?.();
                    this.#unmount = null;
                });
            }

            /**
             * The signal of a property, for the accessors below.
             * @param {HuiElement} element
             * @param {string} property
             */
            static getSignal(element, property) {
                return element.#signals[property];
            }
        }

        for (const property of names) {
            Object.defineProperty(HuiElement.prototype, property, {
                configurable: true,
                enumerable: true,
                /** @this {HuiElement} */
                get() { return HuiElement.getSignal(this, property).peek(); },
                /**
                 * @this {HuiElement}
                 * @param {unknown} value
                 */
                set(value) { HuiElement.getSignal(this, property).set(value); }
            });
        }
        customElements.define(name, HuiElement);
        return /** @type {any} */ (HuiElement);
    }

    /**
     * The attribute of a property: HTML does not tell capital letters from small ones.
     * @param {string} property - Such as "userName".
     */
    function toAttribute(property) {
        return property.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);
    }

    /**
     * Converts the text of an attribute to the type of its property.
     * @param {string | null} text - Null if the attribute was removed.
     * @param {string | number | boolean} first - The first value of the property.
     */
    function readAttribute(text, first) {
        if (typeof first === "boolean") return text !== null && text !== "false";
        if (text === null) return first;
        return typeof first === "number" ? Number(text) : text;
    }

    return { defineElement };
}

{
    const page = /** @type {any} */ (globalThis);
    if (!page.hui) throw new Error("hui: load hui.js before hui-element.js");
    if (!page.hui.defineElement) Object.assign(page.hui, createHuiElement(page.hui));
    page.defineElement = page.hui.defineElement; // Not var, so that a script can declare that name for itself
}
