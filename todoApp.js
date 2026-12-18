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

let tasks = loadTasks();
let currentFilter = "all"; // 'all' | 'active' | 'completed'
let newTodoInput = "";
let nextTaskId = tasks.length > 0 ? Math.max(...tasks.map(t => t.id)) + 1 : 1;

function saveTasks() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (e) {
        console.warn("Could not save to localStorage", e);
    }
}

function todoApp() {
    function addTask() {
        const trimmed = newTodoInput.trim();
        if (!trimmed) return;

        tasks.push({
            id: nextTaskId++,
            text: trimmed,
            completed: false
        });
        newTodoInput = "";
        saveTasks();
        render();
    }

    function toggleTask(id) {
        const item = tasks.find(t => t.id === id);
        if (item) {
            item.completed = !item.completed;
            saveTasks();
            render();
        }
    }

    function deleteTask(id) {
        tasks = tasks.filter(t => t.id !== id);
        saveTasks();
        render();
    }

    function clearCompleted() {
        tasks = tasks.filter(t => !t.completed);
        saveTasks();
        render();
    }

    function setFilter(filter) {
        currentFilter = filter;
        render();
    }

    // Filter calculations
    const activeCount = tasks.filter(t => !t.completed).length;
    const completedCount = tasks.filter(t => t.completed).length;

    const filteredTasks = tasks.filter(task => {
        if (currentFilter === "active") return !task.completed;
        if (currentFilter === "completed") return task.completed;
        return true;
    });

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
                    span(`${activeCount} pending`).$class("px-3 py-1 text-xs font-semibold rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/80 whitespace-nowrap inline-flex items-center")
                ).$class("shrink-0")
            ).$class("flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6"),

            // Add Input Bar
            div(
                input()
                    .$class("flex-1 px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-slate-800 transition")
                    .$placeholder("What needs to be done? (Press Enter to add)")
                    .$value(newTodoInput)
                    .$onInput((e) => newTodoInput = e.target.value)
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
                    button(`All (${tasks.length})`)
                        .$class(`px-3 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer ${
                            currentFilter === "all"
                                ? "bg-indigo-600 text-white shadow-sm"
                                : "text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                        }`)
                        .$onClick(() => setFilter("all")),
                    button(`Active (${activeCount})`)
                        .$class(`px-3 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer ${
                            currentFilter === "active"
                                ? "bg-indigo-600 text-white shadow-sm"
                                : "text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                        }`)
                        .$onClick(() => setFilter("active")),
                    button(`Completed (${completedCount})`)
                        .$class(`px-3 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer ${
                            currentFilter === "completed"
                                ? "bg-indigo-600 text-white shadow-sm"
                                : "text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                        }`)
                        .$onClick(() => setFilter("completed"))
                ).$class("flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg"),

                completedCount > 0 ? button("Clear Completed")
                    .$class("text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer")
                    .$onClick(clearCompleted) : div()
            ).$class("flex items-center justify-between gap-4 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800"),

            // Task List
            filteredTasks.length === 0 
                ? div(
                    p("No tasks in this view.").$class("text-sm text-slate-400 dark:text-slate-500 text-center py-8 italic")
                )
                : div(
                    ...filteredTasks.map(task =>
                        div(
                            div(
                                input()
                                    .$type("checkbox")
                                    .$checked(task.completed)
                                    .$class("w-4 h-4 text-indigo-600 rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-indigo-500 cursor-pointer")
                                    .$onChange(() => toggleTask(task.id)),
                                p(task.text).$class(`text-sm transition ${
                                    task.completed 
                                        ? "line-through text-slate-400 dark:text-slate-500" 
                                        : "text-slate-700 dark:text-slate-200 font-medium"
                                }`)
                            ).$class("flex items-center gap-3 flex-1"),

                            button("Delete")
                                .$class("px-2.5 py-1 text-xs font-medium text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded transition cursor-pointer")
                                .$onClick(() => deleteTask(task.id))
                        ).$class("flex items-center justify-between p-3 rounded-lg border border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700 hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition mb-2")
                    )
                ).$class("space-y-1")
        );
}

function initTodoApp(selector) {
    newApp(todoApp, selector);
}
