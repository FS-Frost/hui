import { computed, div, input, p, span } from "../../../src/hui.module.js";
import { resource } from "../../../src/hui-data.module.js";
import { virtualList } from "../../../src/hui-list.module.js";
import { getActivity, isTemporary } from "../api.js";
import { fieldClass, loaded, mutedClass, pageTitle } from "../components.js";
import { router } from "../router.js";

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

function activityRow(entry) {
    return div(
        span(() => `${entry().person} ${entry().action}`).$class("truncate"),
        span(() => dateFormat.format(new Date(entry().date))).$class(`${mutedClass} shrink-0`)
    ).$class("flex items-center justify-between gap-4 h-full px-4 text-sm border-b border-slate-200 dark:border-slate-800");
}

// 5,000 entries, but only the ones near the visible part are in the page
export function activityPage() {
    const search = () => router.query().q ?? "";
    const activity = resource(() => "all", (_, { signal }) => getActivity(signal), {
        cache: "activity",
        retries: 2,
        shouldRetry: isTemporary
    });
    const found = computed(() => {
        const text = search().trim().toLowerCase();
        return (activity() ?? []).filter(({ person, action }) => `${person} ${action}`.toLowerCase().includes(text));
    });

    return [
        pageTitle("Activity"),
        input()
            .$type("search")
            .$placeholder("Search by person or action")
            .$attr("aria-label", "Search the activity")
            .$class(`${fieldClass} mb-4`)
            .$value(search)
            .$onInput(e => router.setQuery({ q: e.target.value })),
        loaded(activity, () => div(
            virtualList(found, entry => entry.id, activityRow, { rowHeight: 44, height: "60vh" })
                .$attr("aria-label", "Activity")
                .$class("bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800"),
            p(() => `${found().length.toLocaleString("en")} entries`).$class(`${mutedClass} mt-3`)
        ))
    ];
}
