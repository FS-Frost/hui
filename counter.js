let count = 0;

function setCount(value) {
    count = value;
    render();
}

function counterButton(text, onClick) {
    return button(text)
        .$class("px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm rounded-lg shadow-sm transition cursor-pointer")
        .$onClick(onClick);
}

function counter() {
    return div(
        h1("Counter").$class("text-2xl font-bold text-slate-800 dark:text-slate-100"),
        p(`Count: ${count}`).$class("my-6 text-4xl font-black text-slate-900 dark:text-white"),
        div(
            counterButton("-1", () => setCount(count - 1)),
            counterButton("+1", () => setCount(count + 1)),
            counterButton("Reset", () => setCount(0))
        ).$class("flex gap-2")
    ).$class("p-6 bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 transition-colors duration-200");
}

function huiCounter(selector) {
    newApp(counter, selector);
}
