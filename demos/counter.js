const count = signal(0);

function counterButton(text, onClick) {
    return button({ class: "px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm rounded-lg shadow-sm transition cursor-pointer" }, text)
        .$onClick(onClick);
}

function counter() {
    return div({ class: "p-6 bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 transition-colors duration-200" },
        h1({ class: "text-2xl font-bold text-slate-800 dark:text-slate-100" }, "Counter"),
        p({ class: "my-6 text-4xl font-black text-slate-900 dark:text-white" }, "Count: ", count),
        div({ class: "flex gap-2" },
            counterButton("-1", () => count.update(n => n - 1)),
            counterButton("+1", () => count.update(n => n + 1)),
            counterButton("Reset", () => count.set(0))
        )
    );
}

// eslint-disable-next-line no-unused-vars -- index.html uses it
function huiCounter(selector) {
    newApp(counter, selector);
}
