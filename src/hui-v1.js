// hui v1.0.0, kept for apps that use render(). Not maintained: use hui.js for new apps.

/**
 * Content accepted by the builders. Arrays are flattened; null and undefined are skipped.
 * @typedef {Node|string|number|null|undefined|Child[]} Child
 */

/**
 * Adds the methods shared by every builder.
 * @param {HTMLElement} element
 */
function addBaseMethods(element) {
    element.$class = (value) => {
        element.classList.add(...value.split(" ").filter((x) => x.length > 0));
        return element;
    };

    element.$id = (value) => {
        element.id = value;
        return element;
    };
}

/**
 * Adds $append() and appends the initial children.
 * @param {HTMLElement} element
 * @param {Child[]} children
 */
function addChildren(element, children) {
    element.$append = (...children) => {
        for (const child of children.flat(Infinity)) {
            if (child === undefined || child === null) continue;
            element.append(child instanceof Node ? child : child.toString());
        }

        return element;
    };

    element.$append(...children);
}

/**
 * Like addChildren(), but a single text keeps its line breaks, as innerText does.
 * @param {HTMLElement} element
 * @param {Child[]} children
 */
function addText(element, children) {
    const [text] = children;
    const isSingleText = children.length === 1 && (typeof text === "string" || typeof text === "number");

    addChildren(element, isSingleText ? [] : children);
    if (isSingleText) element.innerText = text;
}

/**
 * @typedef {Object} DivProps
 * @property {(classes: string) => Div} $class
 * @property {(id: string) => Div} $id
 * @property {(...children: Child[]) => Div} $append
 * @property {(property: string, value: string) => Div} $style
 *
 * @typedef {HTMLDivElement & DivProps} Div
 */

/**
 * Creates a generic container.
 * @param {...Child} [children]
 * @returns {Div}
 */
function div(...children) {
    let element = document.createElement("div");
    addBaseMethods(element);
    addChildren(element, children);

    element.$style = (property, value) => {
        element.style[property] = value;
        return element;
    };

    return element;
}

/**
 * @typedef {Object} ContainerProps
 * @property {(classes: string) => Container} $class
 * @property {(id: string) => Container} $id
 * @property {(...children: Child[]) => Container} $append
 *
 * @typedef {HTMLElement & ContainerProps} Container
 */

/**
 * Creates a header container.
 * @param {...Child} [children]
 * @returns {Container}
 */
function header(...children) {
    let element = document.createElement("header");
    addBaseMethods(element);
    addChildren(element, children);

    return element;
}

/**
 * Creates a navigation container.
 * @param {...Child} [children]
 * @returns {Container}
 */
function nav(...children) {
    let element = document.createElement("nav");
    addBaseMethods(element);
    addChildren(element, children);

    return element;
}

/**
 * Creates the main content container.
 * @param {...Child} [children]
 * @returns {Container}
 */
function main(...children) {
    let element = document.createElement("main");
    addBaseMethods(element);
    addChildren(element, children);

    return element;
}

/**
 * Creates a section container.
 * @param {...Child} [children]
 * @returns {Container}
 */
function section(...children) {
    let element = document.createElement("section");
    addBaseMethods(element);
    addChildren(element, children);

    return element;
}

/**
 * Creates a sidebar container.
 * @param {...Child} [children]
 * @returns {Container}
 */
function aside(...children) {
    let element = document.createElement("aside");
    addBaseMethods(element);
    addChildren(element, children);

    return element;
}

/**
 * Creates a footer container.
 * @param {...Child} [children]
 * @returns {Container}
 */
function footer(...children) {
    let element = document.createElement("footer");
    addBaseMethods(element);
    addChildren(element, children);

    return element;
}

/**
 * Creates an unordered list.
 * @param {...Child} [children]
 * @returns {Container}
 */
function ul(...children) {
    let element = document.createElement("ul");
    addBaseMethods(element);
    addChildren(element, children);

    return element;
}

/**
 * Creates an ordered list.
 * @param {...Child} [children]
 * @returns {Container}
 */
function ol(...children) {
    let element = document.createElement("ol");
    addBaseMethods(element);
    addChildren(element, children);

    return element;
}

/**
 * Creates a list item.
 * @param {...Child} [children]
 * @returns {Container}
 */
function li(...children) {
    let element = document.createElement("li");
    addBaseMethods(element);
    addChildren(element, children);

    return element;
}

/**
 * Creates a preformatted text block.
 * @param {...Child} [children]
 * @returns {Container}
 */
function pre(...children) {
    let element = document.createElement("pre");
    addBaseMethods(element);
    addChildren(element, children);

    return element;
}

/**
 * Creates a code fragment.
 * @param {...Child} [children]
 * @returns {Container}
 */
function code(...children) {
    let element = document.createElement("code");
    addBaseMethods(element);
    addChildren(element, children);

    return element;
}

/**
 * Creates a strong text fragment.
 * @param {...Child} [children]
 * @returns {Container}
 */
function strong(...children) {
    let element = document.createElement("strong");
    addBaseMethods(element);
    addChildren(element, children);

    return element;
}

/**
 * @typedef {Object} HeadProps
 * @property {(classes: string) => Head} $class
 * @property {(id: string) => Head} $id
 * @property {(...children: Child[]) => Head} $append
 *
 * @typedef {HTMLHeadingElement & HeadProps} Head
 */

/**
 * Creates a level 1 heading.
 * @param {...Child} [children]
 * @returns {Head}
 */
function h1(...children) {
    let element = document.createElement("h1");
    addBaseMethods(element);
    addText(element, children);

    return element;
}

/**
 * Creates a level 2 heading.
 * @param {...Child} [children]
 * @returns {Head}
 */
function h2(...children) {
    let element = document.createElement("h2");
    addBaseMethods(element);
    addText(element, children);

    return element;
}

/**
 * Creates a level 3 heading.
 * @param {...Child} [children]
 * @returns {Head}
 */
function h3(...children) {
    let element = document.createElement("h3");
    addBaseMethods(element);
    addText(element, children);

    return element;
}

/**
 * Creates a level 4 heading.
 * @param {...Child} [children]
 * @returns {Head}
 */
function h4(...children) {
    let element = document.createElement("h4");
    addBaseMethods(element);
    addText(element, children);

    return element;
}

/**
 * @typedef {Object} ParagraphProps
 * @property {(classes: string) => Paragraph} $class
 * @property {(id: string) => Paragraph} $id
 * @property {(...children: Child[]) => Paragraph} $append
 *
 * @typedef {HTMLParagraphElement & ParagraphProps} Paragraph
 */

/**
 * Creates a paragraph.
 * @param {...Child} [children]
 * @returns {Paragraph}
 */
function p(...children) {
    let element = document.createElement("p");
    addBaseMethods(element);
    addText(element, children);

    return element;
}

/**
 * @typedef {Object} AnchorProps
 * @property {(classes: string) => Anchor} $class
 * @property {(id: string) => Anchor} $id
 * @property {(...children: Child[]) => Anchor} $append
 * @property {(value: string) => Anchor} $href
 * @property {(value: string) => Anchor} $target
 *
 * @typedef {HTMLAnchorElement & AnchorProps} Anchor
 */

/**
 * Creates a link.
 * @param {...Child} [children]
 * @returns {Anchor}
 */
function a(...children) {
    let element = document.createElement("a");
    addBaseMethods(element);
    addText(element, children);

    element.$href = (value) => {
        element.href = value;
        return element;
    };

    element.$target = (value) => {
        element.target = value;
        return element;
    };

    return element;
}

/**
 * @typedef {Object} ButtonProps
 * @property {(classes: string) => Button} $class
 * @property {(id: string) => Button} $id
 * @property {(...children: Child[]) => Button} $append
 * @property {(handler: () => void) => Button} $onClick
 *
 * @typedef {HTMLButtonElement & ButtonProps} Button
 */

/**
 * Creates a button.
 * @param {...Child} [children]
 * @returns {Button}
 */
function button(...children) {
    let element = document.createElement("button");
    addBaseMethods(element);
    addText(element, children);

    element.$onClick = (handler) => {
        element.onclick = handler;
        return element;
    };

    return element;
}

/**
 * @typedef {Object} InputProps
 * @property {(classes: string) => Input} $class
 * @property {(id: string) => Input} $id
 * @property {(value: string) => Input} $value
 * @property {(value: string) => Input} $placeholder
 * @property {(value: string) => Input} $type
 * @property {(checked: boolean) => Input} $checked
 * @property {(handler: (e: Event) => void) => Input} $onInput
 * @property {(handler: (e: Event) => void) => Input} $onChange
 * @property {(handler: (e: KeyboardEvent) => void) => Input} $onKeyDown
 *
 * @typedef {HTMLInputElement & InputProps} Input
 */

/**
 *
 * @returns {Input}
 */
function input() {
    let element = document.createElement("input");

    addBaseMethods(element);

    element.$value = (value) => {
        element.value = value;
        return element;
    };

    element.$placeholder = (value) => {
        element.placeholder = value;
        return element;
    };

    element.$type = (value) => {
        element.type = value;
        return element;
    };

    element.$checked = (value) => {
        element.checked = Boolean(value);
        return element;
    };

    element.$onInput = (handler) => {
        element.oninput = handler;
        return element;
    };

    element.$onChange = (handler) => {
        element.onchange = handler;
        return element;
    };

    element.$onKeyDown = (handler) => {
        element.onkeydown = handler;
        return element;
    };

    return element;
}

/**
 * @typedef {Object} TableProps
 * @property {(classes: string) => Table} $class
 * @property {(id: string) => Table} $id
 * @property {(...children: Child[]) => Table} $append
 *
 * @typedef {HTMLTableElement & TableProps} Table
 */

/**
 * Creates a table.
 * @param {...Child} [children]
 * @returns {Table}
 */
function table(...children) {
    let element = document.createElement("table");
    addBaseMethods(element);
    addChildren(element, children);

    return element;
}

/**
 * Creates a table header group.
 * @param {...Child} [children]
 * @returns {Container}
 */
function thead(...children) {
    let element = document.createElement("thead");
    addBaseMethods(element);
    addChildren(element, children);

    return element;
}

/**
 * Creates a table body group.
 * @param {...Child} [children]
 * @returns {Container}
 */
function tbody(...children) {
    let element = document.createElement("tbody");
    addBaseMethods(element);
    addChildren(element, children);

    return element;
}

/**
 * Creates a table row.
 * @param {...Child} [children]
 * @returns {Container}
 */
function tr(...children) {
    let element = document.createElement("tr");
    addBaseMethods(element);
    addChildren(element, children);

    return element;
}

/**
 * Creates a table header cell.
 * @param {...Child} [children]
 * @returns {Container}
 */
function th(...children) {
    let element = document.createElement("th");
    addBaseMethods(element);
    addText(element, children);

    return element;
}

/**
 * @typedef {Object} TableCellProps
 * @property {(classes: string) => TableCell} $class
 * @property {(id: string) => TableCell} $id
 * @property {(...children: Child[]) => TableCell} $append
 * @property {(columns: number) => TableCell} $colSpan
 *
 * @typedef {HTMLTableCellElement & TableCellProps} TableCell
 */

/**
 * Creates a table cell.
 * @param {...Child} [children]
 * @returns {TableCell}
 */
function td(...children) {
    let element = document.createElement("td");
    addBaseMethods(element);
    addChildren(element, children);

    element.$colSpan = (value) => {
        element.colSpan = value;
        return element;
    };

    return element;
}

/**
 * @typedef {Object} LabelProps
 * @property {(classes: string) => Label} $class
 * @property {(id: string) => Label} $id
 * @property {(...children: Child[]) => Label} $append
 * @property {(inputId: string) => Label} $for
 *
 * @typedef {HTMLLabelElement & LabelProps} Label
 */

/**
 * Creates a form label.
 * @param {...Child} [children]
 * @returns {Label}
 */
function label(...children) {
    let element = document.createElement("label");
    addBaseMethods(element);
    addText(element, children);

    element.$for = (value) => {
        element.htmlFor = value;
        return element;
    };

    return element;
}

/**
 * @typedef {Object} SpanProps
 * @property {(classes: string) => Span} $class
 * @property {(id: string) => Span} $id
 * @property {(...children: Child[]) => Span} $append
 *
 * @typedef {HTMLSpanElement & SpanProps} Span
 */

/**
 * Creates an inline container.
 * @param {...Child} [children]
 * @returns {Span}
 */
function span(...children) {
    let element = document.createElement("span");
    addBaseMethods(element);
    addText(element, children);

    return element;
}

/**
 * @typedef {Object} DialogProps
 * @property {(classes: string) => Dialog} $class
 * @property {(id: string) => Dialog} $id
 * @property {(...children: Child[]) => Dialog} $append
 *
 * @typedef {HTMLDialogElement & DialogProps} Dialog
 */

/**
 * Creates a native dialog.
 * @param {...Child} [children]
 * @returns {Dialog}
 */
function dialog(...children) {
    let element = document.createElement("dialog");
    addBaseMethods(element);
    addChildren(element, children);

    return element;
}

let apps = [];

/**
 * Creates a new hui application.
 * @param {() => HTMLElement} component - The root component function.
 * @param {string} selector - The CSS selector for the root element. Defaults to "#app".
 */
function newApp(component, selector = "#app") {
    // Check if an app is already registered for this selector to avoid duplicates
    const existingApp = apps.find(a => a.selector === selector);
    if (existingApp) {
        existingApp.component = component;
    } else {
        apps.push({ component, selector });
    }
    render();
}

/**
 * Remembers the focused input of an app, so it can be focused again after its DOM is rebuilt.
 * Only inputs are tracked: restoring a button could leave the focus on a different action.
 * @param {Element} root
 * @returns {(() => void) | null} Restores the focus, or null if there is nothing to restore.
 */
function captureFocus(root) {
    const active = document.activeElement;
    if (!(active instanceof HTMLInputElement) || !root.contains(active)) return null;

    const { id, type, selectionStart, selectionEnd, selectionDirection } = active;

    // Position of the input inside the root, used when it has no id
    const path = [];
    for (let node = active; node !== root; node = node.parentElement) {
        path.unshift(Array.prototype.indexOf.call(node.parentElement.children, node));
    }

    return () => {
        const target = id
            ? document.getElementById(id)
            : path.reduce((node, index) => node?.children[index], root);

        if (!(target instanceof HTMLInputElement) || target.type !== type || !root.contains(target)) return;

        target.focus({ preventScroll: true });

        // Types such as "number" or "email" do not expose the cursor position
        if (selectionStart !== null) {
            target.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
        }
    };
}

/**
 * Re-renders all registered hui applications, keeping the focus and cursor of the active input.
 */
function render() {
    for (const app of apps) {
        const root = document.querySelector(app.selector);
        if (root == null) {
            console.warn(`hui Warning: Root element "${app.selector}" not found`);
            continue;
        }

        const restoreFocus = captureFocus(root);
        root.innerHTML = "";
        root.appendChild(app.component());
        restoreFocus?.();
    }
}

