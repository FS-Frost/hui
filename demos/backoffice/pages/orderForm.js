import { refresh } from "../../../src/hui-data.module.js";
import { createForm } from "../../../src/hui-forms.module.js";
import { button, div, form, input, label, option, p, select, span, tag, when } from "../../../src/hui.module.js";
import { PRODUCTS, saveOrder } from "../api.js";
import { card, confirmLeave, errorMessage, fieldClass, formatPrice, formField, pageTitle, primaryButton, secondaryButton, secondaryLink } from "../components.js";
import { router } from "../router.js";

const NEW_LINE = { product: "", amount: 1 };
const DELIVERIES = [["pickup", "Pick up at the store"], ["home", "Send to an address"]];

function validate({ client, delivery, address, lines }) {
    return {
        client: !client.trim() && "Write the name of the client",
        address: delivery === "home" && !address.trim() && "Write the address",
        lines: lines.length === 0 ? "Add at least one product" : lines.map(({ product, amount }) => ({
            product: !product && "Choose a product",
            amount: !(amount >= 1) && "At least 1"
        }))
    };
}

function getTotal({ lines }) {
    return lines.reduce((total, { product, amount }) => total + amount * (PRODUCTS.find(({ name }) => name === product)?.price ?? 0), 0);
}

function fieldError(error) {
    return p(error).$class("mt-1 text-sm text-rose-700 dark:text-rose-300");
}

// The labels say the number of the line, which changes if a previous one is removed
function orderLine(line) {
    const number = () => `line ${line.index() + 1}`;

    return div(
        div(
            select(option("Choose a product").$value(""), PRODUCTS.map(({ name, price }) => option(`${name} (${formatPrice(price)})`).$value(name)))
                .$field(line, "product")
                .$attr("aria-label", () => `Product of ${number()}`)
                .$class(fieldClass),
            fieldError(line.error("product"))
        ).$class("flex-1 min-w-0"),
        div(
            input()
                .$type("number")
                .$field(line, "amount")
                .$attr("min", 1)
                .$attr("aria-label", () => `Amount of ${number()}`)
                .$class(fieldClass),
            fieldError(line.error("amount"))
        ).$class("w-16 sm:w-24 shrink-0"),
        button("✕")
            .$attr("type", "button")
            .$attr("aria-label", () => `Remove ${number()}`)
            .$class("px-2 py-2 text-slate-500 hover:text-rose-600 cursor-pointer")
            .$onClick(line.remove)
    ).$class("flex items-start gap-2");
}

function deliveryField(order) {
    return tag("fieldset",
        tag("legend", "Delivery").$class("mb-1 text-sm font-medium"),
        DELIVERIES.map(([value, text]) => label(
            input().$type("radio").$value(value).$field(order, "delivery"),
            span(text)
        ).$class("flex items-center gap-2 py-1 text-sm"))
    );
}

export function orderFormPage() {
    const order = createForm({
        initial: { client: "", delivery: "pickup", address: "", lines: [NEW_LINE], document: null },
        validate,
        save: saveOrder
    });
    const lines = order.list("lines");
    const goTo = router.navigateFromHere();
    confirmLeave(order);

    async function submit() {
        if (!await order.submit()) return;
        refresh("orders");
        goTo("/orders", { replace: true });
    }

    return [
        pageTitle("New order"),
        card(
            errorMessage(order.saveError),
            form(
                formField(order, "client", "Client", input()),
                deliveryField(order),
                when(() => order.values().delivery === "home", () => formField(order, "address", "Address", input())),
                div(
                    p("Products").$class("text-sm font-medium"),
                    lines.each(orderLine),
                    fieldError(order.error("lines")),
                    secondaryButton("Add a product").$attr("type", "button").$onClick(() => lines.add(NEW_LINE))
                ).$class("space-y-3"),
                formField(order, "document", "Purchase order (optional)", input().$type("file")),
                p("Total: ", () => formatPrice(getTotal(order.values()))).$class("text-lg font-bold"),
                div(
                    primaryButton(() => order.isSaving() ? "Saving…" : "Save").$attr("disabled", order.isSaving),
                    secondaryLink("Cancel", router.href("/orders"))
                ).$class("flex gap-2 pt-2")
            ).$class("space-y-4").$attr("novalidate", true).$onSubmit(submit)
        )
    ];
}
