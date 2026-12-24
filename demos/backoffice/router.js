import { createRouter } from "../../src/hui-router.module.js";
import { canEdit, session } from "./session.js";
import { errorPage } from "./pages/error.js";
import { homePage } from "./pages/home.js";
import { loginPage } from "./pages/login.js";
import { notFoundPage } from "./pages/notFound.js";
import { userPage } from "./pages/user.js";
import { userFormPage } from "./pages/userForm.js";
import { usersPage } from "./pages/users.js";

const EDIT_ROUTES = ["/users/new", "/users/:id/edit"];

// Only addresses of this app are accepted
function getNextUrl({ next }) {
    return next?.startsWith("/") ? next : "/";
}

export const router = createRouter({
    routes: {
        "/": homePage,
        "/login": loginPage,
        "/users": usersPage,
        "/users/new": userFormPage,
        "/users/:id": userPage,
        "/users/:id/edit": userFormPage
    },
    notFound: notFoundPage,
    onError: errorPage,

    // This only decides which screen to show. A real API must check the permissions again
    canEnter(to) {
        if (to.route === "/login") return session() ? getNextUrl(to.query) : true;
        if (!session()) return `/login?next=${encodeURIComponent(to.url)}`;
        if (EDIT_ROUTES.includes(to.route) && !canEdit()) return "/users";
        return true;
    }
});
