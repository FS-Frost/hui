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
 * Classes, separated by spaces. A function keeps them up to date, and a list joins several parts: ["px-3", () => isActive() && "font-bold"].
 * @typedef {string | false | null | undefined | (() => ClassValue) | ClassValue[]} ClassValue
 */

/**
 * The classes and attributes of an element, as the first argument of its builder: div({ class: "p-4", title: "Menu" }, ...children).
 * Several ones can go first, and they are combined: classes are added up, and in the rest the last one wins.
 * It accepts any attribute. Events, values and styles have methods, such as $onClick(), $value() and $style().
 * @typedef {{
 *     class?: ClassValue,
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
 *     [name: string]: AttributeValue | ClassValue
 * }} Attributes
 */

/** @typedef {{ disabled?: AttributeValue, name?: AttributeValue, required?: AttributeValue, value?: never, checked?: never }} FieldAttributes */

/** @typedef {{ href?: AttributeValue, target?: AttributeValue, rel?: AttributeValue, download?: AttributeValue }} AnchorAttributes */
/** @typedef {{ src?: AttributeValue, alt?: AttributeValue, width?: AttributeValue, height?: AttributeValue, loading?: AttributeValue }} ImgAttributes */
/** @typedef {{ type?: AttributeValue, disabled?: AttributeValue, name?: AttributeValue, value?: AttributeValue }} ButtonAttributes */
/** @typedef {{ novalidate?: AttributeValue, autocomplete?: AttributeValue, action?: AttributeValue, method?: AttributeValue }} FormAttributes */
/** @typedef {{ for?: AttributeValue }} LabelAttributes */
/** @typedef {{ type: "radio" | "checkbox" | "hidden" | "button" | "submit" | "reset", value?: AttributeValue } | { type?: AttributeValue, value?: never }} InputValue - Only what the user does not write is an attribute. For the rest, $value(). */
/** @typedef {InputValue & { disabled?: AttributeValue, name?: AttributeValue, required?: AttributeValue, checked?: never, placeholder?: AttributeValue, min?: AttributeValue, max?: AttributeValue, step?: AttributeValue, minlength?: AttributeValue, maxlength?: AttributeValue, pattern?: AttributeValue, accept?: AttributeValue, multiple?: AttributeValue, readonly?: AttributeValue, autocomplete?: AttributeValue, autofocus?: AttributeValue, list?: AttributeValue }} InputAttributes */
/** @typedef {FieldAttributes & { placeholder?: AttributeValue, rows?: AttributeValue, cols?: AttributeValue, minlength?: AttributeValue, maxlength?: AttributeValue, readonly?: AttributeValue, autofocus?: AttributeValue }} TextareaAttributes */
/** @typedef {FieldAttributes & { multiple?: AttributeValue, size?: AttributeValue }} SelectAttributes */
/** @typedef {{ value?: AttributeValue, disabled?: AttributeValue }} OptionAttributes */
/** @typedef {{ disabled?: AttributeValue, name?: AttributeValue }} FieldsetAttributes */
/** @typedef {{ open?: AttributeValue, name?: AttributeValue }} DetailsAttributes */
/** @typedef {{ colspan?: AttributeValue, rowspan?: AttributeValue, scope?: AttributeValue }} CellAttributes */

/**
 * What a builder receives: its classes and attributes, which are optional and can come in several objects, and its children.
 * A are the attributes of its own. A component that wraps a builder can receive the same: (...content) => button({ class: "px-3" }, ...content).
 * @template [A={}]
 * @typedef {[attributes: Attributes & A, ...rest: ((Attributes & A) | Child)[]] | Child[]} Content
 */

/**
 * @template T
 * @typedef {(() => T) & { peek: () => T }} ReadonlySignal
 */

/**
 * The fields of an object, each one as a function that keeps the page up to date: user.name instead of () => user().name.
 * @template T
 * @typedef {0 extends 1 & T ? any
 *     : T extends (...args: any[]) => any ? {}
 *     : T extends readonly any[] ? { readonly length: ReadonlySignal<number> }
 *     : T extends object ? { readonly [K in keyof T as Exclude<K, "peek">]-?: ReadonlySignal<T[K]> }
 *     : {}} FieldReaders
 */

/**
 * What the views of each(), when() and whenLoaded() receive. item() is the current value, and item.name a function that reads its field.
 * @template T
 * @typedef {ReadonlySignal<T> & FieldReaders<T>} Item
 */

/**
 * How to identify an item of a list: the name of a field, such as "id", or a function.
 * @template T
 * @typedef {((item: T) => unknown) | (keyof T & string)} ItemKey
 */

/**
 * @template T
 * @typedef {ReadonlySignal<T> & {
 *     set: (value: T) => void,
 *     update: (change: (value: T) => T) => void,
 *     change: (modify: (draft: Extract<T, object>) => void) => void
 * }} Signal
 */

/**
 * Methods shared by every builder. E is the DOM element and M the methods of its own.
 * @template E, M
 * @typedef {Object} SharedMethods
 * @property {(classes: ClassValue) => Built<E, M>} $class - Adds classes. With a function, it replaces the ones it added before.
 * @property {(property: string, value: Reactive<string>) => Built<E, M>} $style - Sets a style, such as "color" or a variable "--size".
 * @property {(name: string, value: Reactive<string | number | boolean | null | undefined>) => Built<E, M>} $attr - Sets any attribute. null, undefined and false remove it; true leaves it empty.
 * @property {(handler: (event: MouseEvent) => void) => Built<E, M>} $onClick - Runs when it is clicked. Repeating it adds another handler, as in the other events.
 * @property {(handler: (event: FieldEvent<E>) => void) => Built<E, M>} $onInput - Runs with each change of a field, while the user writes. In a container, with those of the fields inside.
 * @property {(handler: (event: FieldEvent<E>) => void) => Built<E, M>} $onChange - Runs when the user finishes changing the value of a field.
 * @property {(handler: (event: KeyboardEvent) => void) => Built<E, M>} $onKeyDown - Runs when a key is pressed in it.
 * @property {<K extends keyof E & string>(name: K, value: Reactive<E[K]>) => Built<E, M>} $prop - Sets a property, for what does not fit in an attribute, such as the objects and lists that a web component receives. If the property is a function, write a function that returns it.
 * @property {ListenMethod<Built<E, M>>} $on - Listens to any event, such as "blur" or "scroll".
 * @property {(classes: AnimationClasses) => Built<E, M>} $animate - Animates it when it appears and when it leaves, with classes of your CSS.
 */

/**
 * $on(event, handler). The type of the event depends on its name; those of custom events are not known.
 * @template B
 * @typedef {{
 *     <K extends keyof HTMLElementEventMap>(event: K, handler: (event: HTMLElementEventMap[K]) => void): B,
 *     (event: string, handler: (event: any) => void): B
 * }} ListenMethod
 */

/**
 * The type of an event, from what sends it and its name. Those of custom events are not known.
 * @template T, K
 * @typedef {T extends Window ? EventOf<WindowEventMap, K> : T extends Document ? EventOf<DocumentEventMap, K> : T extends MediaQueryList ? EventOf<MediaQueryListEventMap, K> : T extends HTMLElement ? EventOf<HTMLElementEventMap, K> : any} EventFrom
 */

/**
 * The type of an event, from the list of events of what sends it.
 * @template M, K
 * @typedef {K extends keyof M ? M[K] : any} EventOf
 */

/**
 * The animations of an element. The classes are yours, and hui only decides when to add and remove them.
 * @typedef {Object} AnimationClasses
 * @property {string} [enter] - Added when it appears, and removed when its animation ends.
 * @property {string} [move] - Added to a row of each() while it slides to its new place. It must use `transition` on `transform`.
 * @property {string} [leave] - Added when when(), each() or a function stop showing it, which wait for the animation before removing it.
 */

/**
 * @template E, M
 * @typedef {E & M & SharedMethods<E, M>} Built
 */

/** @typedef {{ connect: (element: HTMLElement, name: any) => void, connectError: (element: HTMLElement, name: any) => void }} FormConnection - A form of createForm(), or one of its rows. */

/**
 * The names of the fields of a form or row.
 * @template F
 * @typedef {F extends { connect: (element: any, name: infer N) => void } ? N : never} FieldNameOf
 */

/**
 * The event of a field, whose target is the field. In a container, it can come from any element inside.
 * @template E
 * @typedef {E extends HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement ? Event & { target: E, currentTarget: E } : any} FieldEvent
 */
/** @typedef {(() => any) & { set: (value: any) => void }} Writable - A signal that can be changed. */

/**
 * What a field shows and changes.
 * @typedef {Object} FieldConnection
 * @property {unknown} first - Its first value, whose type it keeps.
 * @property {() => any} read
 * @property {(value: any) => void} write
 * @property {string} group - The name of its radios, if they have none, to move between them with the arrows.
 */
/**
 * @typedef {Object} ContainerMethods
 * @property {(...children: Child[]) => Container} $append - Adds children at the end.
 * @property {<F extends FormConnection>(form: F, name: FieldNameOf<F>) => Container} $error - Shows the error of a field of createForm(), and hides the element while there is none. Screen readers read it with the field.
 */
/** @typedef {Built<HTMLElement, ContainerMethods>} Container */

/**
 * How a web component shows its value and tells that it changed.
 * @typedef {Object} CustomField
 * @property {string} [property] - By default, "value", or "checked" if what it is connected with is true or false.
 * @property {string} [event] - By default, "input" and "change".
 */

/**
 * @template E
 * @typedef {Object} TaggedMethods
 * @property {(...children: Child[]) => Tagged<E>} $append - Adds children at the end.
 * @property {<F extends FormConnection>(form: F, name: FieldNameOf<F>) => Tagged<E>} $error - Shows the error of a field of createForm(), and hides the element while there is none.
 */

/**
 * An element of tag().
 * @template E
 * @typedef {Built<E, TaggedMethods<E>>} Tagged
 */

/**
 * @template E
 * @typedef {Object} CustomMethods
 * @property {(...children: Child[]) => Custom<E>} $append - Adds children at the end.
 * @property {(target: Writable, field?: CustomField) => Custom<E>} $bind - Connects it with a signal in both directions, as in input().
 * @property {<F extends FormConnection>(form: F, name: FieldNameOf<F>, field?: CustomField) => Custom<E>} $field - Connects it with a form of createForm().
 */

/**
 * A web component. If its library adds its types to HTMLElementTagNameMap, its properties are known.
 * @template E
 * @typedef {Built<E, CustomMethods<E>>} Custom
 */

/** @typedef {Built<HTMLElement, UnknownCustomMethods>} UnknownCustom - A web component without types, whose properties can have any name. */

/**
 * @typedef {Object} UnknownCustomMethods
 * @property {(name: string, value: any) => UnknownCustom} $prop - Sets a property, for what does not fit in an attribute, such as objects and lists. If the property is a function, write a function that returns it.
 * @property {(...children: Child[]) => UnknownCustom} $append - Adds children at the end.
 * @property {(target: Writable, field?: CustomField) => UnknownCustom} $bind - Connects it with a signal in both directions, as in input().
 * @property {<F extends FormConnection>(form: F, name: FieldNameOf<F>, field?: CustomField) => UnknownCustom} $field - Connects it with a form of createForm().
 */

/**
 * What tag() returns for each name.
 * @template {string} N
 * @typedef {N extends keyof HTMLElementTagNameMap
 *     ? N extends `${string}-${string}` ? Custom<HTMLElementTagNameMap[N]> : Tagged<HTMLElementTagNameMap[N]>
 *     : N extends `${string}-${string}` ? UnknownCustom : Container} TagOf
 */

// The elements with methods of their own

/**
 * @typedef {Object} AnchorMethods
 * @property {(...children: Child[]) => Anchor} $append - Adds children at the end.
 *
 * @typedef {Built<HTMLAnchorElement, AnchorMethods>} Anchor
 */

/** @typedef {Built<HTMLImageElement, {}>} Img */

/**
 * @typedef {Object} ButtonMethods
 * @property {(...children: Child[]) => Button} $append - Adds children at the end.
 *
 * @typedef {Built<HTMLButtonElement, ButtonMethods>} Button
 */

/**
 * @typedef {Object} FormMethods
 * @property {(...children: Child[]) => Form} $append - Adds children at the end.
 * @property {(handler: (event: SubmitEvent) => void) => Form} $onSubmit - Runs when the form is sent, which does not reload the page.
 * @property {(data: { submit: () => unknown }) => Form} $form - Connects it with a form of createForm(): sending it saves the data, and the browser does not show messages of its own.
 *
 * @typedef {Built<HTMLFormElement, FormMethods>} Form
 */

/**
 * @typedef {Object} LabelMethods
 * @property {(...children: Child[]) => Label} $append - Adds children at the end.
 *
 * @typedef {Built<HTMLLabelElement, LabelMethods>} Label
 */

/**
 * @typedef {Object} InputMethods
 * @property {(target: Writable) => Input} $bind - Connects it with a signal in both directions: the field shows it, and what the user writes changes it. It keeps the type of the signal.
 * @property {<F extends FormConnection>(form: F, name: FieldNameOf<F>) => Input} $field - Connects it with a form of createForm().
 * @property {(value: Reactive<string | number>) => Input} $value - Sets the value. With a signal, the field always shows it.
 * @property {(isChecked: Reactive<boolean>) => Input} $checked - Marks or unmarks a checkbox. With a signal, it always shows it.
 *
 * @typedef {Built<HTMLInputElement, InputMethods>} Input
 */

/**
 * @typedef {Object} TextareaMethods
 * @property {(target: Writable) => Textarea} $bind - Connects it with a signal in both directions: the field shows it, and what the user writes changes it.
 * @property {<F extends FormConnection>(form: F, name: FieldNameOf<F>) => Textarea} $field - Connects it with a form of createForm().
 * @property {(value: Reactive<string | number>) => Textarea} $value - Sets the value. With a signal, the field always shows it.
 *
 * @typedef {Built<HTMLTextAreaElement, TextareaMethods>} Textarea
 */

/**
 * @typedef {Object} SelectMethods
 * @property {(target: Writable) => Select} $bind - Connects it with a signal in both directions: the list shows it, and what the user chooses changes it. It keeps the type of the signal.
 * @property {<F extends FormConnection>(form: F, name: FieldNameOf<F>) => Select} $field - Connects it with a form of createForm().
 * @property {(...children: Child[]) => Select} $append - Adds children at the end.
 * @property {(value: Reactive<string | number>) => Select} $value - Sets the value. With a signal, the field always shows it.
 *
 * @typedef {Built<HTMLSelectElement, SelectMethods>} Select
 */

/**
 * @typedef {Object} OptionMethods
 * @property {(...children: Child[]) => Option} $append - Adds children at the end.
 *
 * @typedef {Built<HTMLOptionElement, OptionMethods>} Option
 */

/**
 * @typedef {Object} DialogMethods
 * @property {(...children: Child[]) => Dialog} $append - Adds children at the end.
 *
 * @typedef {Built<HTMLDialogElement, DialogMethods>} Dialog
 */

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
 * @property {Set<Scope> | null} children - The scopes created inside it. Null until there is one: most of them have none.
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
     * Replace the value with set() or update(), or modify a draft of it with change(): changing an object or array in place goes unnoticed.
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
                    warn("hui: a signal received the same object it already had, so the page will not change. If you modified it in place, use change() instead: list.change(items => { items.push(item); })", value);
                }
                return;
            }
            inspector?.changed(node, node.value, value);
            node.value = value;
            for (const observer of node.observers) markOutdated(observer, DIRTY);
        };

        read.update = (/** @type {(value: T) => T} */ change) => read.set(change(node.value));

        read.change = (/** @type {(draft: any) => void} */ modify) => {
            const next = modifyDraft(node.value, modify);
            if (next !== node.value) read.set(next);
        };

        return explainText(read);
    }

    /**
     * An object while change() modifies it.
     * @typedef {Object} Draft
     * @property {any} base - The original, which stays the same.
     * @property {any} copy - Its fields are drafts once they are read.
     * @property {boolean} isChanged
     * @property {boolean} isNew - The app has just created it, so it can contain drafts that nobody read.
     * @property {any} [result] - Once the function of the app ends.
     */

    /**
     * Whether change() can modify a value: a list, or an object written with { }.
     * @param {unknown} value
     */
    function canDraft(value) {
        if (typeof value !== "object" || value === null) return false;
        return Array.isArray(value) || [Object.prototype, null].includes(Object.getPrototypeOf(value));
    }

    /**
     * Lets a function modify a draft of a value, at any depth. Only what changes is copied, so that the rest is still the same object.
     * @template T
     * @param {T} original
     * @param {(draft: any) => unknown} modify
     * @returns {T} The same one if nothing changed.
     */
    function modifyDraft(original, modify) {
        /** @type {WeakMap<object, Draft>} */
        const drafts = new WeakMap();
        /** @type {WeakMap<object, object>} */
        const readers = new WeakMap(); // The original of each Map or Set that was read
        /** @type {WeakSet<object>} */
        const added = new WeakSet(); // What the app put in a draft
        let isOver = false;

        /** Reading or changing a draft later, for example after an await, would do nothing. */
        function checkTime() {
            if (isOver) throw new Error("hui: what change() gives to its function only works until it ends. After an await, call change() again");
        }

        /**
         * Creates what the app reads and modifies.
         * @param {any} base
         * @param {boolean} isNew
         * @returns {any}
         */
        function createDraft(base, isNew) {
            const copy = Array.isArray(base) ? base.slice() : Object.assign(Object.create(Object.getPrototypeOf(base)), base);
            /** @type {Draft} */
            const draft = { base, copy, isChanged: false, isNew };
            const proxy = new Proxy(copy, {
                get(_, name) {
                    checkTime();
                    const value = copy[name];
                    if (typeof value !== "object" || value === null || drafts.has(value) || !Object.hasOwn(copy, name)) return value;
                    if (value instanceof Map || value instanceof Set) return createReader(value);
                    return canDraft(value) ? copy[name] = createDraft(value, isNew || added.has(value)) : value;
                },
                set(_, name, value) {
                    checkTime();
                    if (Object.is(copy[name], value) && Object.hasOwn(copy, name)) return true;
                    copy[name] = value;
                    if (typeof value === "object" && value !== null) added.add(value);
                    draft.isChanged = true;
                    return true;
                },
                deleteProperty(_, name) {
                    checkTime();
                    if (Object.hasOwn(copy, name)) draft.isChanged = true;
                    return delete copy[name];
                }
            });
            drafts.set(proxy, draft);
            return proxy;
        }

        /**
         * A Map or a Set that can be read but not modified, because the change would reach the original.
         * @param {Map<any, any> | Set<any>} original
         */
        function createReader(original) {
            const reader = new Proxy(original, {
                get(_, name) {
                    const value = /** @type {any} */ (original)[name];
                    if (["set", "add", "delete", "clear"].includes(String(name))) {
                        const type = original instanceof Map ? "Map" : "Set";
                        throw new Error(`hui: change() cannot modify a ${type}. Replace it with a new one: draft.name = new ${type}([...draft.name, item])`);
                    }
                    return typeof value === "function" ? value.bind(original) : value;
                }
            });
            readers.set(reader, original);
            return reader;
        }

        /**
         * Turns what the app left in a draft into the final value.
         * @param {any} value
         * @returns {any}
         */
        function finish(value) {
            if (typeof value !== "object" || value === null) return value;
            const draft = drafts.get(value);
            if (!draft) return readers.get(value) ?? (canDraft(value) ? finishNew(value) : value);
            if ("result" in draft) return draft.result;

            const { base, copy } = draft;
            draft.result = copy; // It could contain itself
            for (const name of Reflect.ownKeys(copy)) {
                // The fields of the original that were not read cannot contain drafts
                if ((!draft.isNew && copy[name] === base[name]) || typeof copy[name] !== "object" || copy[name] === null) continue;
                copy[name] = finish(copy[name]);
                if (copy[name] !== base[name]) draft.isChanged = true;
            }
            if (!draft.isChanged) draft.result = base;
            return draft.result;
        }

        /** @type {WeakSet<object>} */
        const finished = new WeakSet();

        /**
         * Replaces the drafts inside an object that the app has just created, such as { ...draft }.
         * @param {any} value
         */
        function finishNew(value) {
            if (finished.has(value) || Object.isFrozen(value)) return value;
            finished.add(value);
            for (const name of Object.keys(value)) {
                const next = finish(value[name]);
                if (next !== value[name]) value[name] = next;
            }
            return value;
        }

        if (!canDraft(original)) throw new Error("hui: change() modifies objects and lists. For any other value, such as a number or null, use set() or update()");
        const root = createDraft(original, false);
        try {
            const answer = modify(root);
            if (answer instanceof Promise) throw new Error("hui: the function of change() cannot be async. Wait first, and call change() with what arrived");
            const result = finish(root);
            if (result === original && canDraft(answer) && !drafts.has(/** @type {object} */ (answer))) {
                warn("hui: change() ignores what its function returns, and nothing changed. To return a new value, use update()");
            }
            return result;
        } finally {
            isOver = true;
        }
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
     * Listens to something that is not an element of the component, such as window or document. For an element, use $on().
     * In a component or an effect, it stops with it. Anywhere else, also after an "await", it listens until the returned function is called.
     * @template {EventTarget} T
     * @template {string} K
     * @param {T} target
     * @param {K} event - Such as "keydown" or "resize".
     * @param {(event: EventFrom<T, K>) => void} handler
     * @param {AddEventListenerOptions} [options] - The ones of addEventListener().
     * @returns {() => void} Stops listening.
     */
    function listen(target, event, handler, options) {
        const listener = /** @type {EventListener} */ (handler);
        target.addEventListener(event, listener, options);
        const stop = () => target.removeEventListener(event, listener, options);
        currentOwner?.cleanups.push(stop);
        return stop;
    }

    /**
     * A signal that tells if the page meets a media query, such as a narrow window or the dark theme of the system.
     * @param {string} query - As in CSS, with its parentheses: "(max-width: 600px)".
     * @returns {ReadonlySignal<boolean>}
     */
    function mediaSignal(query) {
        const media = window.matchMedia(query);
        if (media.media === "not all" && query.trim() !== "not all") warn(`hui: mediaSignal("${query}") is not a valid query, so it is always false. It needs parentheses, such as "(max-width: 600px)"`);
        const matches = signal(media.matches);
        listen(media, "change", () => matches.set(media.matches));
        return computed(matches);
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
        const scope = { children: null, cleanups: [], owner: currentOwner, isDisposed: false };
        if (currentOwner) (currentOwner.children ??= new Set()).add(scope);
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
        for (const child of scope.children ?? []) dispose(child, false);
        scope.children = null;

        if (scope.cleanups.length === 0) return;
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
        if (mustDetach) scope.owner?.children?.delete(scope);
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
     * The view runs once per key. In it, item.name is a function that keeps the page up to date, for example p(item.name),
     * and item() is the current item: item().name, or item.name(), is only its value now.
     * @template T
     * @param {Reactive<T[]>} items
     * @param {ItemKey<T>} key - The field that identifies each item, such as "id", or a function that returns something unique.
     * @param {(item: Item<T>) => Element} view - Returns the element of an item.
     * @returns {Node}
     */
    function each(items, key, view) {
        const getKey = createKeyReader(key);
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
                const element = runAs(null, scope, () => view(createItem(createNodeReader(node))));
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
            warn(`hui: "${changedField}" was changed inside an item of each(), so its row will not change. Use change() instead: list.change(items => { items.find(item => item.id === id).${changedField} = value; })`, item);
        }

        // Rows outlive each update, so they belong to the list and not to its effect
        const listScope = createScope();
        inspector?.created(listScope);

        return createRegion((_, end) => {
            listEffect = currentObserver;
            const list = typeof items === "function" ? items() : items;

            runAs(null, listScope, () => {
                const parent = /** @type {ParentNode} */ (end.parentNode);
                const activeElement = getActiveElement(parent);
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

                const positions = new Map([...rows.keys()].map((key, index) => [key, index]));
                const kept = [...nextRows.keys()].filter(key => positions.has(key));
                const still = new Set(findIncreasing(kept.map(key => /** @type {number} */ (positions.get(key)))).map(index => kept[index]));

                animateMoves(kept.map(key => /** @type {Row<T>} */ (nextRows.get(key)).element), () => {
                    removeNodes(oldRows.map(({ element }) => element));

                    // From the last one, so that what goes after each row is already in its place
                    let next = /** @type {ChildNode} */ (end);
                    const added = document.createDocumentFragment(); // New rows that go together get into the page together, which is faster
                    const insertAdded = () => {
                        const first = added.firstChild;
                        parent.insertBefore(added, next);
                        next = first ?? next;
                    };
                    for (const [key, { element }] of [...nextRows].reverse()) {
                        if (!positions.has(key)) {
                            added.insertBefore(element, added.firstChild);
                            continue;
                        }
                        insertAdded();
                        if (!still.has(key)) moveNode(parent, element, next);
                        next = element;
                    }
                    insertAdded();
                });
                rows = nextRows;

                // Moving an element takes the focus away from it
                if (activeElement && activeElement !== getActiveElement(parent) && parent.contains(activeElement)) {
                    activeElement.focus({ preventScroll: true });
                }
            });
        });
    }

    /**
     * Finds the longest group of numbers that are already in order, so that the rest are the fewest that have to move.
     * @param {number[]} numbers - Without repetitions.
     * @returns {number[]} The indexes of the group, from the last to the first.
     */
    function findIncreasing(numbers) {
        /** @type {number[]} */
        const ends = []; // For each length, the index of the lowest number that ends a group of that length
        const previous = numbers.map((number, index) => {
            let low = 0;
            let high = ends.length;
            if (high > 0 && numbers[ends[high - 1]] < number) low = high; // The usual case: nothing moved
            while (low < high) {
                const middle = (low + high) >> 1;
                if (numbers[ends[middle]] < number) low = middle + 1;
                else high = middle;
            }
            ends[low] = index;
            return ends[low - 1];
        });

        const group = [];
        for (let index = ends.at(-1); index !== undefined; index = previous[index]) group.push(index);
        return group;
    }

    /**
     * Puts a node before another. If it is already in the page and the browser can, it moves without losing the focus,
     * the scroll, its animations, or what an iframe shows.
     * @param {ParentNode} parent
     * @param {Node} node
     * @param {Node} next
     */
    function moveNode(parent, node, next) {
        const area = /** @type {ParentNode & { moveBefore?: (node: Node, next: Node) => void }} */ (parent);
        if (area.moveBefore && node.parentNode === parent) area.moveBefore(node, next);
        else area.insertBefore(node, next);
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
     * Returns a function that reads what identifies an item.
     * @template T
     * @param {ItemKey<T>} key
     * @returns {(item: T) => unknown}
     */
    function createKeyReader(key) {
        return typeof key === "function" ? key : item => item[key];
    }

    /**
     * Creates the signal of a row, which only its list can change.
     * @template T
     * @param {SignalNode<T>} node
     * @returns {ReadonlySignal<T>}
     */
    function createNodeReader(node) {
        const read = () => {
            track(node);
            return node.value;
        };
        read.peek = () => node.value;
        return explainText(read);
    }

    /**
     * Lets a view read the fields of a value as functions: item.name is the same as () => item().name.
     * @template T
     * @param {ReadonlySignal<T>} read - The value, which can change.
     * @returns {Item<T>}
     */
    function createItem(read) {
        return /** @type {Item<T>} */ (new Proxy(read, {
            get(target, property) {
                if (!isFieldName(target.peek(), property)) return /** @type {any} */ (target)[property];
                const readField = () => /** @type {any} */ (target())?.[property];
                readField.peek = () => /** @type {any} */ (target.peek())?.[property];
                return explainText(readField);
            }
        }));
    }

    /**
     * Tells if a name is a field of an item, which may not have it yet, or something that all functions have, such as call().
     * @param {unknown} item
     * @param {string | symbol} name
     * @returns {boolean}
     */
    function isFieldName(item, name) {
        if (typeof item !== "object" || item === null || typeof name === "symbol" || name === "peek") return false;
        if (Object.hasOwn(item, name) || name === "name" || name === "length") return true;
        return name !== "then" && !(name in Function.prototype); // With then(), await would take the item for a promise
    }

    /**
     * Shows a view while a condition is met. The view is kept until the condition changes.
     * If the condition is a value, such as a user or null, the view receives it: when(user, user => p(user.name)).
     * @template T
     * @param {() => T} condition
     * @param {(value: Item<Exclude<T, null | undefined | false | 0 | "">>) => Child} view - The value works like the item of each().
     * @param {() => Child} [otherwise]
     * @returns {Node}
     */
    function when(condition, view, otherwise = () => null) {
        const value = computed(condition);
        const isMet = computed(() => Boolean(value()));

        /**
         * Creates what the view receives. While the view is being removed, it keeps the last value that met the condition.
         * @returns {Item<any>}
         */
        function createValue() {
            let last = value.peek();
            const keep = (/** @type {T} */ current) => {
                if (current) last = current;
                return last;
            };
            const read = () => keep(value());
            read.peek = () => keep(value.peek());
            return createItem(explainText(read));
        }

        return createContent(() => isMet() ? untracked(() => view(createValue())) : untracked(otherwise));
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

            /** @type {DocumentFragment} */
            let next;
            try {
                const content = getContent();

                const isText = typeof content === "string" || typeof content === "number";
                if (isText && nodes.length === 1 && nodes[0] instanceof Text) {
                    nodes[0].data = String(content);
                    return;
                }
                if (isText && nodes.length === 0) {
                    end.before(String(content));
                    return;
                }

                next = document.createDocumentFragment();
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
     * If something that a builder received is an object written with { }, such as its attributes, and not a node or a Date.
     * @param {unknown} value
     * @returns {value is Attributes}
     */
    function isAttributes(value) {
        if (typeof value !== "object" || value === null) return false;
        const prototype = Object.getPrototypeOf(value);
        return prototype === Object.prototype || prototype === null;
    }

    /**
     * Adds children to an element. Functions and signals become a region; null, undefined and booleans are skipped.
     * @param {Element | DocumentFragment} parent
     * @param {Child[]} children
     */
    function appendChildren(parent, children) {
        for (const child of children.some(Array.isArray) ? children.flat(Infinity) : children) {
            if (child === null || child === undefined || typeof child === "boolean") continue;

            if (typeof child === "function") {
                parent.appendChild(createContent(child));
                continue;
            }
            if (isAttributes(child)) warn("hui: an object cannot be content. Classes and attributes go first: div({ class: \"p-4\" }, ...children)", child);
            parent.appendChild(child instanceof Node ? child : document.createTextNode(String(child))); // Faster than append()
        }
    }

    /**
     * The element with the focus, among the ones next to a node. Outside a shadow DOM, the document only sees the tag that has it.
     * @param {Node | undefined} node
     * @returns {HTMLElement | null}
     */
    function getActiveElement(node) {
        return /** @type {any} */ (node?.getRootNode())?.activeElement ?? null; // A root out of the page has none
    }

    /**
     * Remembers the focused element inside some nodes that are about to be replaced.
     * The returned function focuses its equivalent in the new nodes: the one in the same position.
     * @param {Node[]} nodes
     * @returns {((nextNodes: Node[]) => void) | null} Null if none of them contains the focus.
     */
    function captureFocus(nodes) {
        // It can be any element, but only the ones with text have a selection
        const active = /** @type {HTMLInputElement | null} */ (getActiveElement(nodes[0]));
        const rootIndex = nodes.findIndex(node => node.contains(active));
        if (rootIndex === -1 || !active) return null;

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
     * @param {ClassValue} classes
     * @returns {string[]}
     */
    function splitClasses(classes) {
        if (typeof classes === "function") return splitClasses(classes());
        if (Array.isArray(classes)) return classes.flatMap(splitClasses);
        return typeof classes === "string" ? classes.split(/\s+/).filter(name => name !== "") : [];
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
        const roots = new Set([...endedEntries.keys()].filter(element => element.isConnected).map(element => /** @type {Document | ShadowRoot} */ (element.getRootNode())));
        const running = [...roots].flatMap(root => root.getAnimations()).filter(({ playState }) => playState === "running");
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

        for (const [node, own] of getRunning(animated)) removeAfter(node, own);
    }

    /**
     * The animations of some elements that will end, without those of what they contain.
     * Asking for all of them once is much faster than asking each element for its own.
     * @param {Element[]} elements - All in the same page.
     * @returns {Map<Element, Animation[]>}
     */
    function getRunning(elements) {
        const running = new Map(elements.map(/** @returns {[Element, Animation[]]} */ element => [element, []]));
        if (elements.length === 0) return running;
        const root = /** @type {Document | ShadowRoot} */ (elements[0].getRootNode());
        for (const animation of root.getAnimations()) {
            const { target, pseudoElement } = /** @type {KeyframeEffect} */ (animation.effect);
            if (target && !pseudoElement && Number.isFinite(getEndTime(animation))) running.get(target)?.push(animation);
        }
        return running;
    }

    /** @type {WeakMap<Element, () => void>} */
    const movingElements = new WeakMap(); // How to stop the movement of each one

    /**
     * Makes a change in the page. The elements with $animate({ move }) that end up in another place slide to it from the previous one.
     * @param {Node[]} nodes - The ones that the change can move.
     * @param {() => void} change
     */
    function animateMoves(nodes, change) {
        const elements = /** @type {HTMLElement[]} */ (nodes.filter(node => animations.get(node)?.move && node.isConnected && !leavingNodes.has(node)));
        if (elements.length === 0 || !canAnimate()) {
            change();
            return;
        }

        const places = elements.map(element => element.getBoundingClientRect());
        change();
        for (const element of elements) movingElements.get(element)?.(); // The new movement starts where the previous one was
        const moved = elements.flatMap((element, index) => {
            const { left, top } = element.getBoundingClientRect();
            const x = places[index].left - left;
            const y = places[index].top - top;
            return x === 0 && y === 0 ? [] : [{ element, x, y, transform: element.style.transform, transition: element.style.transition }];
        });
        if (moved.length === 0) return;

        for (const { element, x, y, transform } of moved) {
            element.style.transition = "none";
            element.style.transform = `translate(${x}px, ${y}px) ${transform}`;
        }
        moved[0].element.getBoundingClientRect(); // The browser notes where they start
        for (const { element, transform, transition } of moved) {
            const names = splitClasses(animations.get(element)?.move);
            element.style.transition = transition;
            element.style.transform = transform;
            element.classList.add(...names);
            const stop = () => {
                element.classList.remove(...names);
                movingElements.delete(element);
            };
            movingElements.set(element, stop);
        }
        for (const [element, own] of getRunning(moved.map(({ element }) => element))) {
            const stop = movingElements.get(element);
            Promise.allSettled(own.map(animation => animation.finished)).then(() => {
                if (movingElements.get(element) === stop) stop?.();
            });
        }
    }

    /**
     * The duration of an animation with its delay and repetitions, in milliseconds.
     * @param {Animation} animation
     */
    function getEndTime(animation) {
        return Number(animation.effect?.getComputedTiming().endTime ?? 0);
    }

    /** @type {Set<Element>} */
    const endedLeaves = new Set(); // The elements that finished leaving, which are removed together

    /** Removes the elements that finished leaving. The next ones slide to their place, if they have $animate({ move }). */
    function finishLeaves() {
        const elements = [...endedLeaves];
        endedLeaves.clear();
        const parents = new Set(elements.map(element => element.parentNode));
        animateMoves([...parents].flatMap(parent => [...parent?.children ?? []]), () => elements.forEach(element => element.remove()));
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
            if (endedLeaves.size === 0) queueMicrotask(finishLeaves);
            endedLeaves.add(element);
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
     * The methods of some builders. "this" is the element, so all of them share the same functions.
     * @typedef {Record<string, (this: UnfinishedElement, ...args: any[]) => any>} ElementMethods
     */

    /** @type {Map<ElementMethods, Map<object, object>>} */
    const prototypes = new Map(); // For each group of methods, and each class of the browser, the class with both

    /**
     * Adds methods to an element. They are in its prototype: a copy for each element would take most of the time of creating it.
     * @template {UnfinishedElement} B - The builder that it will be, such as Button.
     * @param {Element} element
     * @param {ElementMethods} methods
     * @returns {B} The same element.
     */
    function addMethods(element, methods) {
        // The prototype of a web component changes when its code arrives
        if (isCustom(element)) return Object.assign(/** @type {any} */ (element), methods);

        const known = prototypes.get(methods) ?? new Map();
        prototypes.set(methods, known);
        const original = Object.getPrototypeOf(element);
        let prototype = known.get(original);
        if (!prototype) {
            prototype = Object.assign(Object.create(original), methods);
            known.set(original, prototype);
        }
        return Object.setPrototypeOf(element, prototype);
    }

    /**
     * Sets or removes an attribute.
     * @param {Element} element
     * @param {string} name
     * @param {unknown} content
     */
    function setAttribute(element, name, content) {
        if (Array.isArray(content) || String(content) === "[object Object]") {
            throw new Error(`hui: "${name}" of <${element.localName}> is an object, and attributes only hold text. Use .$prop("${name}", value) instead`);
        }
        if (content === null || content === undefined || content === false) element.removeAttribute(name);
        else element.setAttribute(name, content === true ? "" : String(content));
    }

    /**
     * The methods that every builder has.
     * @type {ElementMethods}
     */
    const sharedMethods = {
        $class(/** @type {ClassValue} */ classes) {
            const canChange = typeof classes === "function"
                || (Array.isArray(classes) && /** @type {any[]} */ (classes).flat(Infinity).some(part => typeof part === "function"));
            if (!canChange) {
                this.classList.add(...splitClasses(classes));
                return this;
            }

            /** @type {string[]} */
            let current = [];
            bind(this, () => splitClasses(classes), (next) => {
                this.classList.remove(...current.filter(name => !next.includes(name)));
                this.classList.add(...next);
                current = next;
            });
            return this;
        },

        $style(/** @type {string} */ property, /** @type {Reactive<string>} */ value) {
            bind(this, value, (text) => {
                if (property.startsWith("--")) this.style.setProperty(property, text);
                else /** @type {any} */ (this.style)[property] = text;
            });
            return this;
        },

        $attr(/** @type {string} */ name, /** @type {Reactive<string | number | boolean | null | undefined>} */ value) {
            bind(this, value, content => setAttribute(this, name, content));
            return this;
        },

        $prop(/** @type {string} */ name, /** @type {Reactive<unknown>} */ value) {
            const correction = findCorrection(this.localName, name);
            if (correction?.includes("().$")) throw new Error(`hui: ${correction} sets the "${name}" of <${this.localName}>, instead of $prop()`);
            bind(this, value, content => setProperty(this, name, content));
            return this;
        },

        $on(/** @type {string} */ event, /** @type {Handler} */ handler) {
            this.addEventListener(event, handler);
            return this;
        },

        $animate(/** @type {AnimationClasses} */ classes) {
            animations.set(this, classes);
            if (classes.enter) animateEntry(this, classes.enter);
            return this;
        },

        $onClick(/** @type {Handler} */ handler) {
            addHandler(this, "onclick", handler);
            return this;
        },

        $onInput(/** @type {Handler} */ handler) {
            addHandler(this, "oninput", handler, showAgain);
            return this;
        },

        $onChange(/** @type {Handler} */ handler) {
            addHandler(this, "onchange", handler, showAgain);
            return this;
        },

        $onKeyDown(/** @type {Handler} */ handler) {
            addHandler(this, "onkeydown", handler, showAgain);
            return this;
        }
    };

    /**
     * The methods of the elements that accept children.
     * @type {ElementMethods}
     */
    const parentMethods = {
        ...sharedMethods,
        $append(/** @type {Child[]} */ ...children) {
            appendChildren(this, children);
            return this;
        },
        $error(/** @type {FormConnection} */ form, /** @type {string} */ name) {
            if (typeof form?.connectError !== "function") throw new Error("hui: $error() needs a form of createForm(), or one of its rows");
            form.connectError(this, name);
            return this;
        }
    };

    /**
     * If an element is a web component. The names of the others have no hyphen.
     * @param {Element} element
     */
    function isCustom(element) {
        return element.localName.includes("-");
    }

    /** @type {WeakMap<Element, Map<string, unknown>>} */
    const waitingProperties = new WeakMap(); // Of the web components whose code has not arrived yet

    /**
     * Sets a property of an element. A web component receives it once its code is ready: before, it would hide the one of its class.
     * @param {UnfinishedElement} element
     * @param {string} name
     * @param {unknown} value
     */
    function setProperty(element, name, value) {
        const waiting = waitingProperties.get(element);
        if (waiting) {
            waiting.set(name, value);
            return;
        }
        if (!isCustom(element) || customElements.get(element.localName)) {
            untracked(() => { element[name] = value; }); // The component can run any code when it receives it
            return;
        }

        const properties = new Map([[name, value]]);
        waitingProperties.set(element, properties);
        customElements.whenDefined(element.localName).then(() => {
            waitingProperties.delete(element);
            customElements.upgrade(element); // It may be out of the page
            for (const [name, value] of properties) element[name] = value;
        }).catch(globalThis.reportError);
    }

    const EVENT_METHODS = ["$onClick", "$onInput", "$onChange", "$onKeyDown"];

    /** @type {Record<string, string>} */
    const ATTRIBUTE_NAMES = { className: "class", htmlFor: "for" }; // The ones that JavaScript calls differently

    /** @type {unknown[]} */
    const FIXED_TYPES = ["radio", "checkbox", "hidden", "button", "submit", "reset"]; // The user does not write the value of these inputs

    /**
     * Finds what to write instead of a name that is not a class or an attribute.
     * @param {string} tagName - In lower case.
     * @param {string} name
     * @param {unknown} [type] - The one of an input.
     * @returns {string | null} Null if the name is correct.
     */
    function findCorrection(tagName, name, type) {
        if (Object.hasOwn(ATTRIBUTE_NAMES, name)) return `"${ATTRIBUTE_NAMES[name]}"`;
        if (name === "style") return ".$style(property, value)";
        if (name.startsWith("$")) return `"${name.slice(1)}", or .${name}() after the element,`;

        // A function here is a value that changes, so hui would run the handler right away
        if (/^on[a-z]/i.test(name)) {
            const methods = [...EVENT_METHODS, ...tagName === "form" ? ["$onSubmit"] : []];
            const method = methods.find(method => method.toLowerCase() === `$${name.toLowerCase()}`);
            return method ? `.${method}(handler)` : `.$on("${name.slice(2).toLowerCase()}", handler)`;
        }

        // As attributes, they are only the initial value: they would stop changing once the user writes
        const isFieldValue = name === "value" && ["input", "textarea", "select"].includes(tagName) && !FIXED_TYPES.includes(type);
        if (isFieldValue || (name === "checked" && tagName === "input")) return `${tagName}().$${name}(value)`;
        return null;
    }

    /**
     * Combines several objects of attributes: classes are added up, and in the rest the last one wins.
     * @param {Attributes[]} list
     * @returns {Attributes}
     */
    function mergeAttributes(list) {
        return { ...Object.assign({}, ...list), class: list.map(attributes => attributes.class) };
    }

    /**
     * Applies the classes and attributes that a builder received, if its first arguments are objects with them.
     * @param {UnfinishedElement} element
     * @param {Content<any>} content - What the builder received.
     * @returns {Child[]} The rest: its children.
     */
    function takeAttributes(element, content) {
        let count = 0;
        while (isAttributes(content[count])) count++;
        if (count === 0) return content;

        const attributes = count === 1 ? content[0] : mergeAttributes(content.slice(0, count));
        const tagName = element.localName;
        for (const [name, value] of Object.entries(attributes)) {
            const correction = findCorrection(tagName, name, attributes.type);
            if (correction) throw new Error(`hui: "${name}" cannot go in the attributes of <${tagName}>. Use ${correction} instead`);

            if (name !== "class") element.$attr(name, value);
            else if (value) element.$class(value);
        }
        return content.slice(count);
    }

    /**
     * Creates an element that accepts children.
     * @template {UnfinishedElement} B
     * @param {keyof HTMLElementTagNameMap} tagName
     * @param {Content<any>} content
     * @param {ElementMethods} [methods]
     * @returns {B}
     */
    function createParent(tagName, content, methods = parentMethods) {
        return addContent(addMethods(document.createElement(tagName), methods), content);
    }

    /**
     * Adds the classes, the attributes and the children that a builder received.
     * @template {UnfinishedElement} B
     * @param {B} element
     * @param {Content<any>} content
     * @returns {B} The same element.
     */
    function addContent(element, content) {
        appendChildren(element, takeAttributes(element, content));
        return element;
    }

    /**
     * Creates an element without children, such as an input.
     * @template {UnfinishedElement} B
     * @param {keyof HTMLElementTagNameMap} tagName
     * @param {Attributes[]} attributes
     * @param {ElementMethods} methods
     * @returns {B}
     */
    function createEmpty(tagName, attributes, methods) {
        /** @type {B} */
        const element = addMethods(document.createElement(tagName), methods);
        takeAttributes(element, /** @type {Content<any>} */ (attributes));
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
     * Runs after the events of a field. If its value is a signal, shows it again, in case a handler rejected or corrected what was typed.
     * @param {Event} event
     */
    function showAgain(event) {
        if (!(/** @type {InputEvent} */ (event).isComposing)) syncField(/** @type {HTMLElement} */ (event.currentTarget));
    }

    /** @type {WeakMap<HTMLElement, CustomField>} */
    const customFields = new WeakMap(); // Only matters in web components

    let bindCount = 0;
    /** @type {WeakMap<object, string>} */
    const radioGroups = new WeakMap(); // The name of the radios of each signal

    /**
     * $bind() connects a field with a signal, and $field() with a form of hui-forms.js.
     * @type {ElementMethods}
     */
    const connectionMethods = {
        $bind(/** @type {Writable} */ target, /** @type {CustomField} */ field = {}) {
            customFields.set(this, field);
            if (typeof target?.set !== "function") {
                throw new Error("hui: $bind() needs a signal that can be changed. To show any other value, use $value() or $checked()");
            }
            const group = radioGroups.get(target) ?? `hui-bind-${++bindCount}`;
            radioGroups.set(target, group);
            connectField(this, { first: untracked(target), read: target, write: value => target.set(value), group });
            return this;
        },

        $field(/** @type {FormConnection} */ form, /** @type {string} */ name, /** @type {CustomField} */ field = {}) {
            customFields.set(this, field);
            form.connect(this, name);
            return this;
        }
    };

    /**
     * Connects a field in both directions: it shows a value, and changes it with what the user writes or chooses.
     * @param {UnfinishedElement} element
     * @param {FieldConnection} connection
     */
    function connectField(element, { first, read, write, group }) {
        if (isCustom(element)) {
            const { event } = customFields.get(element) ?? {};
            const property = getFieldProperty(element, first);
            bindField(element, read, (value) => {
                // Setting the same value again could move the cursor
                if (waitingProperties.has(element) || !Object.is(element[property], value)) setProperty(element, property, value);
            });
            for (const name of event ? [event] : ["input", "change"]) {
                element.$on(name, (/** @type {Event} */ currentEvent) => {
                    const value = readField(element, first);
                    if (!Object.is(value, untracked(read))) write(value);
                    showAgain(currentEvent);
                });
            }
            return;
        }

        if (element.type === "radio") {
            if (!element.hasAttribute("value")) {
                throw new Error('hui: give a value to the radio before connecting it: input({ type: "radio", value: "a" }).$bind(size)');
            }
            element.name ||= group;
            element.$checked(() => String(read()) === element.value);
        } else if (element.type === "file") {
            // Browsers do not allow choosing a file from the code, only removing it
            createEffect(() => {
                const value = read();
                if (!value || value.length === 0) element.value = "";
            }, element);
        } else if (typeof first === "boolean") element.$checked(read);
        else if (element.localName === "select") element.$value(read);
        else bindText(element, read); // Also a hidden input, whose $value() is an error

        const isChosen = element instanceof HTMLSelectElement || element.type === "radio" || element.type === "file";
        element[isChosen ? "$onChange" : "$onInput"](() => write(readField(element, first)));
    }

    /**
     * The property of a web component that has its value.
     * @param {HTMLElement} element
     * @param {unknown} first - The first value of what it is connected with.
     */
    function getFieldProperty(element, first) {
        return customFields.get(element)?.property ?? (typeof first === "boolean" ? "checked" : "value");
    }

    /**
     * Reads what the user wrote or chose in a field.
     * @param {UnfinishedElement} element
     * @param {unknown} first - Its first value, whose type it keeps. If it was empty, the type of the field decides.
     * @returns {unknown}
     */
    function readField(element, first) {
        if (isCustom(element)) {
            const value = element[getFieldProperty(element, first)];
            if (typeof first !== "number" || typeof value !== "string") return value;
            return value === "" ? null : Number(value);
        }

        const files = [...element.files ?? []];
        if (element.type === "file") return Array.isArray(first) ? files : files[0] ?? null;
        if (typeof first === "boolean") return element.checked;

        const isNumber = typeof first === "number" || ((first ?? null) === null && ["number", "range"].includes(element.type));
        if (isNumber) return element.value === "" ? null : Number(element.value);
        return element.value;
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
     * Shows a value in a field.
     * @param {UnfinishedElement} element
     * @param {Reactive<string | number>} value
     */
    function bindText(element, value) {
        bindField(element, value, content => showText(/** @type {any} */ (element), String(content ?? "")));
    }

    /**
     * The methods of a field with text.
     * @type {ElementMethods}
     */
    const valueMethods = {
        ...connectionMethods,
        $value(/** @type {Reactive<string | number>} */ value) {
            if (this.localName === "input" && FIXED_TYPES.includes(this.type)) {
                throw new Error(`hui: the user does not write the value of this field, so it is an attribute: input({ type: "${this.type}", value: "a" })`);
            }
            bindText(this, value);
            return this;
        }
    };

    /** @type {ElementMethods} */
    const inputMethods = {
        ...sharedMethods,
        ...valueMethods,
        $checked(/** @type {Reactive<boolean>} */ value) {
            bindField(this, value, (isChecked) => { this.checked = Boolean(isChecked); });
            return this;
        }
    };

    /** @type {ElementMethods} */
    const textareaMethods = { ...sharedMethods, ...valueMethods };

    /** @type {ElementMethods} */
    const selectMethods = {
        ...parentMethods,
        ...connectionMethods,
        $value(/** @type {Reactive<string | number>} */ value) {
            valueMethods.$value.call(this, value);

            // The option of the current value may be added later, for example after loading the list
            if (typeof value === "function") {
                const observer = new MutationObserver(() => { this.value = String(untracked(value) ?? ""); });
                observer.observe(this, { childList: true, subtree: true });
            }
            return this;
        }
    };

    /** @type {ElementMethods} */
    const optionMethods = {
        ...parentMethods,
        $value() {
            throw new Error('hui: the value of an option is an attribute: option({ value: "a" }, "Text")');
        }
    };

    /** @type {ElementMethods} */
    const formMethods = {
        ...parentMethods,
        $onSubmit(/** @type {Handler} */ handler) {
            addHandler(this, "onsubmit", handler, event => event.preventDefault());
            return this;
        },
        $form(/** @type {{ submit: () => unknown }} */ data) {
            if (typeof data?.submit !== "function") throw new Error("hui: $form() needs a form of createForm()");
            return this.$attr("novalidate", true).$onSubmit(() => { data.submit(); });
        }
    };

    /** @type {ElementMethods} */
    const customMethods = { ...parentMethods, ...connectionMethods };

    /**
     * Changes the text of a field without moving the cursor or getting in the way of the user.
     * @param {HTMLInputElement | HTMLTextAreaElement} element - Or another one with a value, such as a select, which has no cursor.
     * @param {string} text
     */
    function showText(element, text) {
        if (element.value === text) return; // Setting the same text would move the cursor

        // While a number is being typed, "-" or "1.0" are not mistakes to correct
        if (element.type === "number" && getActiveElement(element) === element) {
            const isSameNumber = element.value !== "" && text !== "" && Number(element.value) === Number(text);
            if (isSameNumber || element.validity.badInput) return;
        }

        const { selectionStart } = element;
        const removedLength = element.value.length - text.length;
        element.value = text;

        if (typeof selectionStart === "number" && getActiveElement(element) === element) {
            const position = Math.max(0, selectionStart - Math.max(0, removedLength));
            element.setSelectionRange(position, position);
        }
    }

    // ---------------------------------------------------------------------------
    // Builders
    // ---------------------------------------------------------------------------

    const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

    /**
     * Creates any element, including SVG and web components, for the ones without a builder.
     * @template {string} N
     * @param {N} name - For example "video", "svg" or "my-element". For the SVG ones that are also HTML, "svg:a", "svg:title", "svg:style" or "svg:script".
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {TagOf<N>}
     */
    function tag(name, ...content) {
        const element = createAny(name);
        return /** @type {any} */ (addContent(addMethods(element, isCustom(element) ? customMethods : parentMethods), content));
    }

    /**
     * Creates an element of HTML or SVG.
     * @param {string} name
     * @returns {Element}
     */
    function createAny(name) {
        if (name.startsWith("svg:")) return document.createElementNS(SVG_NAMESPACE, name.slice(4));
        const element = document.createElement(name);
        return element instanceof HTMLUnknownElement ? document.createElementNS(SVG_NAMESPACE, name) : element;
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
     * Creates an article: content that makes sense on its own, such as a post.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function article(...content) {
        return createParent("article", content);
    }

    /**
     * Creates a figure, such as an image with its figcaption().
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function figure(...content) {
        return createParent("figure", content);
    }

    /**
     * Creates the text of a figure().
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function figcaption(...content) {
        return createParent("figcaption", content);
    }

    /**
     * Creates a small print.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function small(...content) {
        return createParent("small", content);
    }

    /**
     * Creates a text with emphasis.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function em(...content) {
        return createParent("em", content);
    }

    /**
     * Creates a line between two topics.
     * @param {Attributes[]} attributes - Its classes and attributes.
     * @returns {Built<HTMLElement, {}>}
     */
    function hr(...attributes) {
        return createEmpty("hr", attributes, sharedMethods);
    }

    /**
     * Creates a line break.
     * @param {Attributes[]} attributes - Its classes and attributes.
     * @returns {Built<HTMLElement, {}>}
     */
    function br(...attributes) {
        return createEmpty("br", attributes, sharedMethods);
    }

    /**
     * Creates a link.
     * @param {Content<AnchorAttributes>} content - Its classes and attributes, which are optional, and its children.
     * @returns {Anchor}
     */
    function a(...content) {
        return createParent("a", content);
    }

    /**
     * Creates an image.
     * @param {(Attributes & ImgAttributes)[]} attributes - Its classes and attributes.
     * @returns {Img}
     */
    function img(...attributes) {
        return createEmpty("img", attributes, sharedMethods);
    }

    /**
     * Creates a button.
     * @param {Content<ButtonAttributes>} content - Its classes and attributes, which are optional, and its children.
     * @returns {Button}
     */
    function button(...content) {
        return createParent("button", content);
    }

    /**
     * Creates a form. Its submit handler replaces the page load that browsers do by default.
     * @param {Content<FormAttributes>} content - Its classes and attributes, which are optional, and its children.
     * @returns {Form}
     */
    function form(...content) {
        return createParent("form", content, formMethods);
    }

    /**
     * Creates a form label.
     * @param {Content<LabelAttributes>} content - Its classes and attributes, which are optional, and its children.
     * @returns {Label}
     */
    function label(...content) {
        return createParent("label", content);
    }

    /**
     * Creates an input field.
     * @param {(Attributes & InputAttributes)[]} attributes - Its classes and attributes.
     * @returns {Input}
     */
    function input(...attributes) {
        return createEmpty("input", attributes, inputMethods);
    }

    /**
     * Creates a multi-line text field.
     * @param {(Attributes & TextareaAttributes)[]} attributes - Its classes and attributes.
     * @returns {Textarea}
     */
    function textarea(...attributes) {
        return createEmpty("textarea", attributes, textareaMethods);
    }

    /**
     * Creates a drop-down list. Its children are option() elements.
     * @param {Content<SelectAttributes>} content - Its classes and attributes, which are optional, and its children.
     * @returns {Select}
     */
    function select(...content) {
        return createParent("select", content, selectMethods);
    }

    /**
     * Creates an option of a select().
     * @param {Content<OptionAttributes>} content - Its classes and attributes, which are optional, and its children.
     * @returns {Option}
     */
    function option(...content) {
        return createParent("option", content, optionMethods);
    }

    /**
     * Creates a group of fields, such as some radios. Its first child is its legend().
     * @param {Content<FieldsetAttributes>} content - Its classes and attributes, which are optional, and its children.
     * @returns {Tagged<HTMLFieldSetElement>}
     */
    function fieldset(...content) {
        return createParent("fieldset", content);
    }

    /**
     * Creates the title of a fieldset().
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function legend(...content) {
        return createParent("legend", content);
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
     * Creates the title of a table(). It is its first child.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function caption(...content) {
        return createParent("caption", content);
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
     * Creates a table footer group.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function tfoot(...content) {
        return createParent("tfoot", content);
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
     * Creates a table cell.
     * @param {Content<CellAttributes>} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function td(...content) {
        return createParent("td", content);
    }

    /**
     * Creates a part that the user opens and closes. Its first child is its summary().
     * @param {Content<DetailsAttributes>} content - Its classes and attributes, which are optional, and its children.
     * @returns {Tagged<HTMLDetailsElement>}
     */
    function details(...content) {
        return createParent("details", content);
    }

    /**
     * Creates the title of a details(), which opens and closes it.
     * @param {Content} content - Its classes and attributes, which are optional, and its children.
     * @returns {Container}
     */
    function summary(...content) {
        return createParent("summary", content);
    }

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

    /** @type {WeakMap<Element | ShadowRoot, () => void>} */
    const mountedApps = new WeakMap();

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
        return mountApp(found, component);
    }

    /**
     * Mounts a component in an element. Also used by hui-element.js.
     * @param {Element | ShadowRoot} root
     * @param {() => Child} component
     * @returns {() => void} Removes it.
     */
    function mountApp(root, component) {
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
        tag, guard, listen, mediaSignal,
        div, header, nav, main, section, aside, footer, ul, ol,
        li, pre, code, strong, span, h1, h2, h3, h4,
        p, a, img, button, form, label, input, textarea, select,
        option, table, thead, tbody, tr, th, td, dialog,
        fieldset, legend, details, summary, article, figure, figcaption, small, em, hr, br, caption, tfoot
    };

    // Only for hui-dev.js and for the optional files that report to it, so they are not listed with the public names
    Object.defineProperty(publicNames, "setInspector", { value: (/** @type {Inspector | null} */ nextInspector) => { inspector = nextInspector; } });
    Object.defineProperty(publicNames, "getInspector", { value: () => inspector });
    Object.defineProperty(publicNames, "connectField", { value: connectField });
    Object.defineProperty(publicNames, "mountApp", { value: mountApp });
    Object.defineProperty(publicNames, "readField", { value: readField });
    Object.defineProperty(publicNames, "createItem", { value: createItem });
    Object.defineProperty(publicNames, "createKeyReader", { value: createKeyReader });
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

// Not var, so that a script can declare these names for itself
for (const name of ["guard", "listen", "mediaSignal", "fieldset", "legend", "details", "summary", "article", "figure", "figcaption", "small", "em", "hr", "br", "caption", "tfoot"]) {
    /** @type {any} */ (globalThis)[name] = /** @type {any} */ (globalThis).hui[name];
}
