let users = [
    { id: 1, name: "Alice Freeman", role: "Engineering", age: 28, mail: "alice@example.com", status: "Active" },
    { id: 2, name: "Bob Smith", role: "Product Design", age: 34, mail: "bob@example.com", status: "Active" },
    { id: 3, name: "Charlie Davis", role: "Marketing", age: 26, mail: "charlie@example.com", status: "Pending" },
    { id: 4, name: "Diana Prince", role: "Operations", age: 31, mail: "diana@example.com", status: "Active" }
];

let searchQuery = "";
let nextId = 5;

let addFormData = {
    name: "",
    role: "",
    age: "",
    mail: ""
};

let editFormData = {
    id: null,
    name: "",
    role: "",
    age: "",
    mail: "",
    status: "Active"
};

let deleteTarget = null;

function userTableApp() {
    // Add Member Modal handlers
    function openAddModal() {
        const modal = document.getElementById("add-member-modal");
        if (modal) modal.showModal();
    }

    function closeAddModal() {
        const modal = document.getElementById("add-member-modal");
        if (modal) modal.close();
        addFormData = { name: "", role: "", age: "", mail: "" };
    }

    function addMember() {
        if (addFormData.name && addFormData.age && addFormData.mail) {
            users.push({
                id: nextId++,
                name: addFormData.name,
                role: addFormData.role || "General",
                age: parseInt(addFormData.age, 10),
                mail: addFormData.mail,
                status: "Active"
            });
            closeAddModal();
            render();
        } else {
            alert("Please fill all required fields (Name, Age, Email)");
        }
    }

    // Edit Member Modal handlers
    function openEditModal(user) {
        editFormData = { ...user };
        render();
        const modal = document.getElementById("edit-member-modal");
        if (modal) modal.showModal();
    }

    function closeEditModal() {
        const modal = document.getElementById("edit-member-modal");
        if (modal) modal.close();
    }

    function saveEdit() {
        if (editFormData.name && editFormData.age && editFormData.mail) {
            const idx = users.findIndex(u => u.id === editFormData.id);
            if (idx !== -1) {
                users[idx] = {
                    ...users[idx],
                    name: editFormData.name,
                    role: editFormData.role || "General",
                    age: parseInt(editFormData.age, 10),
                    mail: editFormData.mail,
                    status: editFormData.status
                };
            }
            closeEditModal();
            render();
        } else {
            alert("Please fill all required fields");
        }
    }

    // Delete Confirmation Modal handlers
    function openDeleteConfirm(user) {
        deleteTarget = user;
        render();
        const modal = document.getElementById("delete-confirm-modal");
        if (modal) modal.showModal();
    }

    function closeDeleteModal() {
        const modal = document.getElementById("delete-confirm-modal");
        if (modal) modal.close();
        deleteTarget = null;
    }

    function confirmDelete() {
        if (deleteTarget) {
            users = users.filter(u => u.id !== deleteTarget.id);
            closeDeleteModal();
            render();
        }
    }

    // Filter users based on search
    const filteredUsers = users.filter(user => {
        const query = searchQuery.toLowerCase().trim();
        if (!query) return true;
        return user.name.toLowerCase().includes(query) ||
               user.mail.toLowerCase().includes(query) ||
               user.role.toLowerCase().includes(query);
    });

    return div()
        .$class("p-6 bg-white rounded-xl shadow-sm border border-slate-200")
        .$append(
            // Top Bar
            div(
                div(
                    h1("User Directory").$class("text-2xl font-bold text-slate-800 mb-1"),
                    p("Interactive management table with search, role badges, edit modals, and delete confirmations.").$class("text-slate-500 text-sm")
                ),
                div(
                    button("+ Add Member")
                        .$class("px-4 py-2 font-medium text-sm rounded-lg transition shadow-sm cursor-pointer bg-indigo-600 text-white hover:bg-indigo-700 active:scale-95")
                        .$onClick(openAddModal)
                )
            ).$class("flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6"),

            // Search Filter Bar
            div(
                div(
                    input()
                        .$class("w-full sm:w-80 px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition")
                        .$placeholder("Search by name, role or email...")
                        .$value(searchQuery)
                        .$onInput((e) => {
                            searchQuery = e.target.value;
                            render();
                        })
                ),
                div(
                    span(`Showing ${filteredUsers.length} of ${users.length} members`).$class("text-xs font-medium text-slate-500")
                )
            ).$class("flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5"),

            // 1. Native HTML5 Modal: Add Member
            dialog(
                div(
                    div(
                        div(
                            h1("New Team Member").$class("text-lg font-bold text-slate-900"),
                            p("Fill in the member's profile to add them to the team directory.").$class("text-xs text-slate-500")
                        ),
                        button("✕")
                            .$class("text-slate-400 hover:text-slate-700 text-base font-bold p-1 rounded-lg hover:bg-slate-100 transition cursor-pointer")
                            .$onClick(closeAddModal)
                    ).$class("flex items-center justify-between pb-4 border-b border-slate-100 mb-5"),

                    div(
                        div().$class("space-y-1.5").$append(
                            label("Full Name").$class("block text-xs font-semibold text-slate-600 uppercase tracking-wide"),
                            input()
                                .$class("w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition")
                                .$placeholder("e.g. Elena Rostova")
                                .$value(addFormData.name)
                                .$onInput((e) => addFormData.name = e.target.value)
                        ),
                        div().$class("space-y-1.5").$append(
                            label("Role / Team").$class("block text-xs font-semibold text-slate-600 uppercase tracking-wide"),
                            input()
                                .$class("w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition")
                                .$placeholder("e.g. Engineering")
                                .$value(addFormData.role)
                                .$onInput((e) => addFormData.role = e.target.value)
                        ),
                        div(
                            div().$class("space-y-1.5").$append(
                                label("Age").$class("block text-xs font-semibold text-slate-600 uppercase tracking-wide"),
                                input()
                                    .$class("w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition")
                                    .$type("number")
                                    .$placeholder("28")
                                    .$value(addFormData.age)
                                    .$onInput((e) => addFormData.age = e.target.value)
                            ),
                            div().$class("space-y-1.5").$append(
                                label("Email Address").$class("block text-xs font-semibold text-slate-600 uppercase tracking-wide"),
                                input()
                                    .$class("w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition")
                                    .$type("email")
                                    .$placeholder("elena@example.com")
                                    .$value(addFormData.mail)
                                    .$onInput((e) => addFormData.mail = e.target.value)
                            )
                        ).$class("grid grid-cols-1 sm:grid-cols-2 gap-4")
                    ).$class("space-y-4 mb-6"),

                    div(
                        button("Cancel")
                            .$class("px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition cursor-pointer")
                            .$onClick(closeAddModal),
                        button("Save Member")
                            .$class("px-5 py-2 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-medium text-sm rounded-lg shadow-sm transition cursor-pointer")
                            .$onClick(addMember)
                    ).$class("flex items-center justify-end gap-3 pt-4 border-t border-slate-100")
                ).$class("p-6")
            )
            .$id("add-member-modal")
            .$class("rounded-2xl shadow-2xl border border-slate-200 backdrop:bg-slate-900/40 backdrop:backdrop-blur-sm max-w-lg w-full bg-white p-0"),

            // 2. Native HTML5 Modal: Edit Member
            dialog(
                div(
                    div(
                        div(
                            h1("Edit Team Member").$class("text-lg font-bold text-slate-900"),
                            p("Update the member's profile details and directory status.").$class("text-xs text-slate-500")
                        ),
                        button("✕")
                            .$class("text-slate-400 hover:text-slate-700 text-base font-bold p-1 rounded-lg hover:bg-slate-100 transition cursor-pointer")
                            .$onClick(closeEditModal)
                    ).$class("flex items-center justify-between pb-4 border-b border-slate-100 mb-5"),

                    div(
                        div().$class("space-y-1.5").$append(
                            label("Full Name").$class("block text-xs font-semibold text-slate-600 uppercase tracking-wide"),
                            input()
                                .$class("w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition")
                                .$value(editFormData.name)
                                .$onInput((e) => editFormData.name = e.target.value)
                        ),
                        div().$class("space-y-1.5").$append(
                            label("Role / Team").$class("block text-xs font-semibold text-slate-600 uppercase tracking-wide"),
                            input()
                                .$class("w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition")
                                .$value(editFormData.role)
                                .$onInput((e) => editFormData.role = e.target.value)
                        ),
                        div(
                            div().$class("space-y-1.5").$append(
                                label("Age").$class("block text-xs font-semibold text-slate-600 uppercase tracking-wide"),
                                input()
                                    .$class("w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition")
                                    .$type("number")
                                    .$value(editFormData.age.toString())
                                    .$onInput((e) => editFormData.age = e.target.value)
                            ),
                            div().$class("space-y-1.5").$append(
                                label("Email Address").$class("block text-xs font-semibold text-slate-600 uppercase tracking-wide"),
                                input()
                                    .$class("w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition")
                                    .$type("email")
                                    .$value(editFormData.mail)
                                    .$onInput((e) => editFormData.mail = e.target.value)
                            )
                        ).$class("grid grid-cols-1 sm:grid-cols-2 gap-4"),
                        div().$class("space-y-1.5").$append(
                            label("Member Status").$class("block text-xs font-semibold text-slate-600 uppercase tracking-wide"),
                            div(
                                button("Active")
                                    .$class(`flex-1 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer border ${
                                        editFormData.status === "Active"
                                            ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                                            : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                                    }`)
                                    .$onClick(() => {
                                        editFormData.status = "Active";
                                        render();
                                        const modal = document.getElementById("edit-member-modal");
                                        if (modal) modal.showModal();
                                    }),
                                button("Pending")
                                    .$class(`flex-1 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer border ${
                                        editFormData.status === "Pending"
                                            ? "bg-amber-600 text-white border-amber-600 shadow-sm"
                                            : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                                    }`)
                                    .$onClick(() => {
                                        editFormData.status = "Pending";
                                        render();
                                        const modal = document.getElementById("edit-member-modal");
                                        if (modal) modal.showModal();
                                    })
                            ).$class("flex gap-2")
                        )
                    ).$class("space-y-4 mb-6"),

                    div(
                        button("Cancel")
                            .$class("px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition cursor-pointer")
                            .$onClick(closeEditModal),
                        button("Save Changes")
                            .$class("px-5 py-2 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-medium text-sm rounded-lg shadow-sm transition cursor-pointer")
                            .$onClick(saveEdit)
                    ).$class("flex items-center justify-end gap-3 pt-4 border-t border-slate-100")
                ).$class("p-6")
            )
            .$id("edit-member-modal")
            .$class("rounded-2xl shadow-2xl border border-slate-200 backdrop:bg-slate-900/40 backdrop:backdrop-blur-sm max-w-lg w-full bg-white p-0"),

            // 3. Native HTML5 Modal: Delete Confirmation
            dialog(
                div(
                    div(
                        div(
                            span("⚠️").$class("text-2xl"),
                            div(
                                h1("Delete Member").$class("text-lg font-bold text-slate-900"),
                                p(`Are you sure you want to remove ${deleteTarget ? deleteTarget.name : "this member"} from the directory?`).$class("text-xs text-slate-500")
                            )
                        ).$class("flex items-start gap-3.5"),
                        button("✕")
                            .$class("text-slate-400 hover:text-slate-700 text-base font-bold p-1 rounded-lg hover:bg-slate-100 transition cursor-pointer")
                            .$onClick(closeDeleteModal)
                    ).$class("flex items-start justify-between pb-4 border-b border-slate-100 mb-4"),

                    p("This action is permanent and cannot be undone.").$class("text-xs text-rose-600 font-medium mb-6 bg-rose-50 p-2.5 rounded-lg border border-rose-100"),

                    div(
                        button("Cancel")
                            .$class("px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition cursor-pointer")
                            .$onClick(closeDeleteModal),
                        button("Yes, Delete Member")
                            .$class("px-4 py-2 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-medium text-sm rounded-lg shadow-sm transition cursor-pointer")
                            .$onClick(confirmDelete)
                    ).$class("flex items-center justify-end gap-3 pt-3 border-t border-slate-100")
                ).$class("p-6")
            )
            .$id("delete-confirm-modal")
            .$class("rounded-2xl shadow-2xl border border-slate-200 backdrop:bg-slate-900/40 backdrop:backdrop-blur-sm max-w-md w-full bg-white p-0"),

            // Data Table
            div(
                table()
                    .$class("w-full text-left border-collapse text-sm text-slate-600")
                    .$append(
                        thead(
                            tr(
                                th("ID").$class("px-4 py-3 bg-slate-50 font-semibold text-slate-700 text-center w-16 border-b border-slate-200"),
                                th("Member").$class("px-4 py-3 bg-slate-50 font-semibold text-slate-700 border-b border-slate-200"),
                                th("Role").$class("px-4 py-3 bg-slate-50 font-semibold text-slate-700 border-b border-slate-200"),
                                th("Status").$class("px-4 py-3 bg-slate-50 font-semibold text-slate-700 text-center border-b border-slate-200 w-28"),
                                th("Age").$class("px-4 py-3 bg-slate-50 font-semibold text-slate-700 border-b border-slate-200 w-20"),
                                th("Email").$class("px-4 py-3 bg-slate-50 font-semibold text-slate-700 border-b border-slate-200"),
                                th("Actions").$class("px-4 py-3 bg-slate-50 font-semibold text-slate-700 text-center w-36 border-b border-slate-200")
                            )
                        ),
                        tbody(
                            ...(filteredUsers.length === 0
                                ? [
                                    tr(
                                        td("No members match the search query.").$class("px-4 py-8 text-center text-slate-400 italic")
                                    )
                                ]
                                : filteredUsers.map(user => 
                                    tr(
                                        td(user.id.toString()).$class("px-4 py-3 border-b border-slate-100 text-center font-mono text-xs text-slate-400"),
                                        td(user.name).$class("px-4 py-3 border-b border-slate-100 font-semibold text-slate-900"),
                                        td(user.role).$class("px-4 py-3 border-b border-slate-100 text-slate-600"),
                                        td(
                                            span(user.status).$class(`px-2.5 py-0.5 text-xs font-semibold rounded-full ${
                                                user.status === "Active"
                                                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                                    : "bg-amber-50 text-amber-700 border border-amber-200"
                                            }`)
                                        ).$class("px-4 py-3 border-b border-slate-100 text-center"),
                                        td(user.age.toString()).$class("px-4 py-3 border-b border-slate-100 text-slate-600"),
                                        td(user.mail).$class("px-4 py-3 border-b border-slate-100 text-slate-500 font-mono text-xs"),
                                        td(
                                            button("Edit")
                                                .$class("px-2.5 py-1 text-xs font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-md transition cursor-pointer mr-1.5")
                                                .$onClick(() => openEditModal(user)),
                                            button("Delete")
                                                .$class("px-2.5 py-1 text-xs font-medium text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-md transition cursor-pointer")
                                                .$onClick(() => openDeleteConfirm(user))
                                        ).$class("px-4 py-3 border-b border-slate-100 text-center whitespace-nowrap")
                                    ).$class("hover:bg-slate-50/70 transition")
                                )
                            )
                        )
                    )
            ).$class("overflow-x-auto rounded-lg border border-slate-200")
        );
}

function initUserTable(selector) {
    newApp(userTableApp, selector);
}
