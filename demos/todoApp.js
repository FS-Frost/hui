// Load initial tasks from localStorage or provide sensible defaults
const STORAGE_KEY = "hui_tasks_data";

function loadTasks() {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) return JSON.parse(stored);
    } catch (e) {
        console.warn("Could not read from localStorage", e);
    }
    return [
        { id: 1, text: "Explore hui fluent builders", completed: true },
        { id: 2, text: "Build a reactive application", completed: false },
        { id: 3, text: "Deploy without any build step", completed: false }
    ];
}

const tasks = signal(loadTasks());
const currentFilter = signal("all"); // 'all' | 'active' | 'completed'
const newTodoInput = signal("");
let nextTaskId = Math.max(0, ...tasks().map(t => t.id)) + 1;

function saveTasks() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks()));
    } catch (e) {
        console.warn("Could not save to localStorage", e);
    }
}

function filterButton(text, filter) {
    return button(text)
        .$class(() => `px-3 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer ${
            currentFilter() === filter
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
        }`)
        .$onClick(() => currentFilter.set(filter));
}

function taskItem(task, onToggle, onDelete) {
    return div(
        div(
            input()
                .$type("checkbox")
                .$checked(() => task().completed)
                .$class("w-4 h-4 text-indigo-600 rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-indigo-500 cursor-pointer")
                .$onChange(onToggle),
            p(() => task().text).$class(() => `text-sm transition ${
                task().completed
                    ? "line-through text-slate-400 dark:text-slate-500"
                    : "text-slate-700 dark:text-slate-200 font-medium"
            }`)
        ).$class("flex items-center gap-3 flex-1"),

        button("Delete")
            .$class("px-2.5 py-1 text-xs font-medium text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded transition cursor-pointer")
            .$onClick(onDelete)
    ).$class("flex items-center justify-between p-3 rounded-lg border border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700 hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition mb-2");
}

function todoApp() {
    const activeTasks = computed(() => tasks().filter(t => !t.completed));
    const completedTasks = computed(() => tasks().filter(t => t.completed));

    const filteredTasks = computed(() => {
        if (currentFilter() === "active") return activeTasks();
        if (currentFilter() === "completed") return completedTasks();
        return tasks();
    });

    // Runs now and every time the tasks change
    effect(saveTasks);

    function addTask() {
        const text = newTodoInput().trim();
        if (!text) return;

        tasks.update(list => [...list, { id: nextTaskId++, text, completed: false }]);
        newTodoInput.set("");
    }

    function toggleTask(id) {
        tasks.update(list => list.map(t => t.id === id ? { ...t, completed: !t.completed } : t));
    }

    function deleteTask(id) {
        tasks.update(list => list.filter(t => t.id !== id));
    }

    function clearCompleted() {
        tasks.set(activeTasks());
    }

    return div()
        .$class("p-6 bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 transition-colors duration-200")
        .$append(
            // Header
            div(
                div(
                    h1("Task Manager").$class("text-2xl font-bold text-slate-800 dark:text-slate-100 mb-1"),
                    p("Interactive todo list demonstrating collections, filters, and localStorage persistence.").$class("text-slate-500 dark:text-slate-400 text-sm")
                ).$class("flex-1 min-w-0"),
                div(
                    span(() => `${activeTasks().length} pending`).$class("px-3 py-1 text-xs font-semibold rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/80 whitespace-nowrap inline-flex items-center")
                ).$class("shrink-0")
            ).$class("flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6"),

            // Add Input Bar
            div(
                input()
                    .$id("new-task")
                    .$class("flex-1 min-w-0 px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-slate-800 transition")
                    .$placeholder("What needs to be done? (Press Enter to add)")
                    .$value(newTodoInput)
                    .$onInput((e) => newTodoInput.set(e.target.value))
                    .$onKeyDown((e) => {
                        if (e.key === "Enter") addTask();
                    }),
                button("+ Add Task")
                    .$class("px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-medium text-sm rounded-lg shadow-sm transition cursor-pointer shrink-0")
                    .$onClick(addTask)
            ).$class("flex items-center gap-3 mb-6"),

            // Filter Tabs & Clear Actions
            div(
                div(
                    filterButton(() => `All (${tasks().length})`, "all"),
                    filterButton(() => `Active (${activeTasks().length})`, "active"),
                    filterButton(() => `Completed (${completedTasks().length})`, "completed")
                ).$class("flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg"),

                when(
                    () => completedTasks().length > 0,
                    () => button("Clear Completed")
                        .$class("text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer")
                        .$onClick(clearCompleted)
                )
            ).$class("flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800"),

            // Task List
            when(
                () => filteredTasks().length === 0,
                () => p("No tasks in this view.").$class("text-sm text-slate-400 dark:text-slate-500 text-center py-8 italic")
            ),
            div(
                each(filteredTasks, task => task.id, task =>
                    taskItem(task, () => toggleTask(task().id), () => deleteTask(task().id))
                )
            ).$class("space-y-1")
        );
}

function initTodoApp(selector) {
    newApp(todoApp, selector);
}
