import { createForm } from "../../../src/hui-forms.module.js";
import { button, div, fieldset, form, input, label, legend, option, p, select, span, when } from "../../../src/hui.module.js";
import { PRODUCTS, saveOrder } from "../api.js";
import { card, confirmLeave, errorMessage, fieldClass, fieldError, formatPrice, formField, pageTitle, primaryButton, secondaryButton, secondaryLink } from "../components.js";
import { router } from "../router.js";

const NEW_LINE = { product: "", amount: 1 };
const DELIVERIES = [["pickup", "Pick up at the store"], ["home", "Send to an address"]];

function validate({ client, delivery, address, lines }) {
    return {
        client: !client.trim() && "Write the name of the client",
        address: delivery === "home" && {
            street: !address.street.trim() && "Write the street and number",
            city: !address.city.trim() && "Write the city"
        },
        lines: lines.length === 0 ? "Add at least one product" : lines.map(({ product, amount }) => ({
            product: !product && "Choose a product",
            amount: !(amount >= 1) && "At least 1"
        }))
    };
}

function getTotal({ lines }) {
    return lines.reduce((total, { product, amount }) => total + amount * (PRODUCTS.find(({ name }) => name === product)?.price ?? 0), 0);
}

// The labels say the number of the line, which changes if a previous one is removed.
// At the ends, moving does nothing. The buttons are not disabled, because they would lose the focus of the keyboard
function orderLine(line, count) {
    const number = () => `line ${line.index() + 1}`;
    const iconButton = (...content) => button({ type: "button", class: "px-2 py-2 text-slate-500 hover:text-indigo-600 cursor-pointer aria-disabled:opacity-30" }, ...content);

    return div({ class: "flex items-start gap-2" },
        div({ class: "flex-1 min-w-0" },
            select({ "aria-label": () => `Product of ${number()}`, class: fieldClass },
                option({ value: "" }, "Choose a product"),
                PRODUCTS.map(({ name, price }) => option({ value: name }, `${name} (${formatPrice(price)})`))
            )
                .$field(line, "product"),
            fieldError(line, "product")
        ),
        div({ class: "w-16 sm:w-24 shrink-0" },
            input({ type: "number", min: 1, "aria-label": () => `Amount of ${number()}`, class: fieldClass })
                .$field(line, "amount"),
            fieldError(line, "amount")
        ),
        iconButton({ "aria-label": () => `Move ${number()} up`, "aria-disabled": () => String(line.index() === 0) }, "↑")
            .$onClick(() => line.moveTo(line.index() - 1)),
        iconButton({ "aria-label": () => `Move ${number()} down`, "aria-disabled": () => String(line.index() === count() - 1) }, "↓")
            .$onClick(() => line.moveTo(line.index() + 1)),
        iconButton({ "aria-label": () => `Remove ${number()}` }, "✕")
            .$onClick(line.remove)
    );
}

function deliveryField(order) {
    return fieldset(
        legend({ class: "mb-1 text-sm font-medium" }, "Delivery"),
        DELIVERIES.map(([value, text]) => label({ class: "flex items-center gap-2 py-1 text-sm" },
            input({ type: "radio", value }).$field(order, "delivery"),
            span(text)
        ))
    );
}

export function orderFormPage() {
    const goTo = router.navigateFromHere();
    const order = createForm({
        initial: { client: "", delivery: "pickup", address: { street: "", city: "" }, lines: [NEW_LINE], document: null },
        validate,
        save: saveOrder,
        refresh: ["orders"],
        onSaved: () => goTo("/orders", { replace: true })
    });
    const lines = order.list("lines");
    confirmLeave(order);

    return [
        pageTitle("New order"),
        card(
            errorMessage(order.saveError),
            form({ class: "space-y-4" },
                formField(order, "client", "Client", input()),
                deliveryField(order),
                when(() => order.values().delivery === "home", () => div({ class: "grid sm:grid-cols-2 gap-4" },
                    formField(order, "address.street", "Street and number", input()),
                    formField(order, "address.city", "City", input())
                )),
                div({ class: "space-y-3" },
                    p({ class: "text-sm font-medium" }, "Products"),
                    lines.each(line => orderLine(line, lines.count)),
                    fieldError(order, "lines"),
                    secondaryButton({ type: "button" }, "Add a product").$onClick(() => lines.add(NEW_LINE))
                ),
                formField(order, "document", "Purchase order (optional)", input({ type: "file" })),
                p({ class: "text-lg font-bold" }, "Total: ", () => formatPrice(getTotal(order.values()))),
                div({ class: "flex gap-2 pt-2" },
                    primaryButton({ disabled: order.isSaving }, () => order.isSaving() ? "Saving…" : "Save"),
                    secondaryLink({ href: router.href("/orders") }, "Cancel")
                )
            ).$form(order)
        )
    ];
}
