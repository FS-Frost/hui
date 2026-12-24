import { resource } from "../../../src/hui-data.module.js";
import { div, each, li, p, span, ul, when } from "../../../src/hui.module.js";
import { getOrders, isTemporary } from "../api.js";
import { formatPrice, loaded, mutedClass, pageTitle, primaryLink } from "../components.js";
import { router } from "../router.js";
import { canEdit } from "../session.js";

function describeLines({ lines }) {
    return lines.map(({ product, amount }) => `${amount} × ${product}`).join(", ");
}

function orderRow(order) {
    return li(
        div(
            p(() => order().client).$class("font-medium"),
            p(() => describeLines(order())).$class(mutedClass)
        ).$class("min-w-0"),
        span(() => formatPrice(order().total)).$class("font-medium")
    ).$class("flex items-center justify-between gap-4 px-4 py-3");
}

export function ordersPage() {
    const orders = resource(() => "all", (all, { signal }) => getOrders(signal), {
        cache: "orders",
        keepFresh: true,
        retries: 2,
        shouldRetry: isTemporary
    });

    return [
        pageTitle("Orders", when(canEdit, () => primaryLink("New order", router.href("/orders/new")))),
        loaded(orders, () => ul(each(orders, order => order.id, orderRow))
            .$class("bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800"))
    ];
}
