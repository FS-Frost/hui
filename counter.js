let count = 0;
const GOAL = 100;

function counter() {
    function add(amount) {
        count += amount;
        render();
    }

    function sub(amount) {
        count -= amount;
        render();
    }

    function reset() {
        count = 0;
        render();
    }

    const percentage = Math.min(100, Math.max(0, Math.round((count / GOAL) * 100)));
    const remaining = Math.max(0, GOAL - count);
    const isCompleted = count >= GOAL;
    const isEven = count % 2 === 0;

    return div()
        .$class("p-6 bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 transition-colors duration-200")
        .$append(
            // Top Header
            div(
                div(
                    h1("Goal Tracker & Counter").$class("text-2xl font-bold text-slate-800 dark:text-slate-100 mb-1"),
                    p("Interactive counter demonstrating reactive state calculations and dynamic progress tracking.").$class("text-slate-500 dark:text-slate-400 text-sm")
                ).$class("flex-1 min-w-0"),
                div(
                    span(isCompleted ? "Goal Reached!" : `${percentage}% Completed`)
                        .$class(`px-3 py-1 text-xs font-semibold rounded-full whitespace-nowrap inline-flex items-center ${
                            isCompleted
                                ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/80"
                                : "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/80"
                        }`)
                ).$class("shrink-0")
            ).$class("flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6"),

            // Progress Bar Section
            div(
                div(
                    span("Progress toward goal (100)").$class("text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide"),
                    span(`${count} / ${GOAL}`).$class("text-xs font-bold text-slate-700 dark:text-slate-200 font-mono")
                ).$class("flex items-center justify-between mb-2"),

                div(
                    div()
                        .$class(`h-full rounded-full transition-all duration-300 ${
                            isCompleted ? "bg-emerald-500" : "bg-indigo-600"
                        }`)
                        .$style("width", `${percentage}%`)
                ).$class("w-full bg-slate-100 dark:bg-slate-800 rounded-full h-3.5 p-0.5 border border-slate-200 dark:border-slate-700 overflow-hidden mb-6")
            ),

            // Controls Toolbar
            div(
                // Increment Group
                div(
                    span("Increment:").$class("text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mr-1"),
                    button("+1")
                        .$class("px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-medium text-xs rounded-md shadow-sm transition cursor-pointer")
                        .$onClick(() => add(1)),
                    button("+5")
                        .$class("px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-medium text-xs rounded-md shadow-sm transition cursor-pointer")
                        .$onClick(() => add(5)),
                    button("+10")
                        .$class("px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-medium text-xs rounded-md shadow-sm transition cursor-pointer")
                        .$onClick(() => add(10))
                ).$class("flex items-center gap-1.5"),

                // Decrement Group
                div(
                    span("Decrement:").$class("text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mr-1"),
                    button("-1")
                        .$class("px-3 py-1.5 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-medium text-xs rounded-md shadow-sm transition cursor-pointer")
                        .$onClick(() => sub(1)),
                    button("-5")
                        .$class("px-3 py-1.5 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-medium text-xs rounded-md shadow-sm transition cursor-pointer")
                        .$onClick(() => sub(5)),
                    button("-10")
                        .$class("px-3 py-1.5 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-medium text-xs rounded-md shadow-sm transition cursor-pointer")
                        .$onClick(() => sub(10))
                ).$class("flex items-center gap-1.5"),

                // Reset Action
                div(
                    button("Reset to 0")
                        .$class("px-3.5 py-1.5 bg-slate-600 hover:bg-slate-700 active:scale-95 text-white font-medium text-xs rounded-md shadow-sm transition cursor-pointer")
                        .$onClick(reset)
                )
            ).$class("flex flex-wrap items-center justify-between gap-4 p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-800 mb-6"),

            // Derived Metrics Cards Grid
            div(
                // Metric 1: Current Count
                div(
                    p("Current Value").$class("text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1"),
                    p(count.toString()).$class("text-2xl font-black text-slate-900 dark:text-white tracking-tight")
                ).$class("p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200/80 dark:border-slate-800"),

                // Metric 2: Remaining
                div(
                    p("Remaining to Goal").$class("text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1"),
                    p(remaining.toString()).$class("text-2xl font-black text-slate-900 dark:text-white tracking-tight")
                ).$class("p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200/80 dark:border-slate-800"),

                // Metric 3: Progress %
                div(
                    p("Target Reached").$class("text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1"),
                    p(`${percentage}%`).$class("text-2xl font-black text-indigo-600 dark:text-indigo-400 tracking-tight")
                ).$class("p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200/80 dark:border-slate-800"),

                // Metric 4: Parity / Status
                div(
                    p("Number Parity").$class("text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1"),
                    span(isEven ? "Even number" : "Odd number")
                        .$class(`px-2 py-0.5 text-xs font-semibold rounded-md inline-block ${
                            isEven
                                ? "bg-indigo-100/70 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300"
                                : "bg-amber-100/70 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300"
                        }`)
                ).$class("p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200/80 dark:border-slate-800")
            ).$class("grid grid-cols-2 sm:grid-cols-4 gap-3")
        );
}

function huiCounter(selector) {
    newApp(counter, selector);
}
