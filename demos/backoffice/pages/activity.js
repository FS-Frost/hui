import { div, input, p, span } from "../../../src/hui.module.js";
import { pagedResource } from "../../../src/hui-data.module.js";
import { virtualList } from "../../../src/hui-list.module.js";
import { getActivity, isTemporary } from "../api.js";
import { fieldClass, loaded, mutedClass, pageTitle } from "../components.js";
import { router } from "../router.js";

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

function activityRow(entry) {
    return div({ class: "flex items-center justify-between gap-4 h-full px-4 text-sm border-b border-slate-200 dark:border-slate-800" },
        span({ class: "truncate" }, () => `${entry().person} ${entry().action}`),
        span({ class: `${mutedClass} shrink-0` }, () => dateFormat.format(new Date(entry().date)))
    );
}

// There are 5,000 entries. They are loaded in pages, and only the ones near the visible part are drawn
export function activityPage() {
    const search = () => router.query().q ?? "";
    const activity = pagedResource(search, (text, { cursor, signal }) => getActivity(text, cursor, signal), {
        keepPrevious: true,
        delay: 300,
        retries: 2,
        shouldRetry: isTemporary
    });

    const status = () => {
        if (activity().length === 0) return "No entries found.";
        return `${activity().length.toLocaleString("en")} entries${activity.hasMore() ? ". Scroll down to load more" : ""}`;
    };

    return [
        pageTitle("Activity"),
        input({
            type: "search",
            placeholder: "Search by person or action",
            "aria-label": "Search the activity",
            class: `${fieldClass} mb-4`
        })
            .$value(search)
            .$onInput(e => router.setQuery({ q: e.target.value })),
        loaded(activity, () => div({ class: () => activity.isLoading() ? "opacity-60" : "" },
            virtualList(() => activity() ?? [], entry => entry.id, activityRow, { rowHeight: 44, height: "60vh", resetOn: search, onEnd: activity.loadMore })
                .$attr("aria-label", "Activity")
                .$class("bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800"),
            p({ class: `${mutedClass} mt-3` }, () => activity.isLoadingMore() ? "Loading more…" : status())
        ), activity.loadMore)
    ];
}
