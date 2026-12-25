// hui-router: screens with clean addresses, such as /users/5. Optional, load it after hui.js.
// With modules, import from "./hui-router.module.js".

/**
 * An address inside the app.
 * @typedef {Object} RouteLocation
 * @property {string} url - The whole address, such as "/users/5?tab=notes".
 * @property {string} path - Without the query: "/users/5".
 * @property {string | null} route - The route it belongs to: "/users/:id". Null if there is none.
 * @property {Record<string, string>} params
 * @property {Record<string, string>} query
 */

/**
 * A component, or a group of routes. The layout of a group shows what its screens share, and stays while the user moves between them.
 * @typedef {((params: any) => Child) | { layout?: (params: any, view: () => Child) => Child, routes: Routes }} Route
 */

/** @typedef {{ [route: string]: Route }} Routes */

/**
 * The params of a route: those of "/users/:id" are { id: string }.
 * @template R
 * @typedef {R extends `${infer Part}/${infer Rest}` ? RouteParams<Part> & RouteParams<Rest> : R extends `:${infer Name}` ? { [N in Name]: string } : {}} RouteParams
 */

/**
 * A route with its params known, also the ones of the groups that contain it. Inner are the routes that it can contain.
 * @template P, Inner
 * @typedef {((params: P) => Child) | { layout?: (params: P, view: () => Child) => Child, routes: Inner }} TypedRoute
 */

/**
 * The routes of an app. The params of the first two levels are known; from the third one, any name is accepted.
 * @template R
 * @typedef {{ [K in keyof R]: TypedRoute<RouteParams<K>, { [L in keyof R[K]]: TypedRoute<RouteParams<K> & RouteParams<L>, Routes> }> }} TypedRoutes
 */

/**
 * The type of a signal of the query. The address can contain anything, so it is wider than its initial value.
 * @template T
 * @typedef {T extends string ? string : T extends number ? number : T extends boolean ? boolean : string[]} QueryValue
 */

/**
 * @typedef {Object} RouterOptions
 * @property {string} [base] - The folder of the app. By default, the folder of the page or its <base href>.
 * @property {(to: RouteLocation) => true | string} [canEnter] - Returns true, or the address to go to instead. It runs again when the signals it reads change.
 * @property {(params: { path: string }) => Child} [notFound] - Shown when no route matches.
 * @property {boolean} [preload] - Downloads the screens of lazy() when the user points at or focuses a link to them, instead of when it is clicked. Not their data.
 * @property {(error: any, retry: () => void) => Child} [onError] - Shown when a screen fails. Without it, the screen is left empty.
 */

/** @param {ReturnType<typeof createHui>} hui */
function createHuiRouter({ signal, computed, effect, onCleanup, untracked, flushUpdates, guard, p }) {
    /**
     * What lazy() adds to its component, so that the router can download it before showing it.
     * @typedef {Object} LazyPart
     * @property {() => boolean} hasResult - Its component, or an error that nobody has seen yet.
     * @property {() => Promise<void>} start - Downloads it, only once.
     * @property {() => void} preload - Downloads it before it is needed. If it fails, nobody sees it, and start() tries again.
     * @property {() => boolean} isDownloading
     */

    /** @typedef {((params: Record<string, string>) => Child) & { huiLazy?: LazyPart }} ScreenComponent */
    /** @typedef {((params: Record<string, string>, view: () => Child) => Child) & { huiLazy?: LazyPart }} Layout */
    /** @typedef {{ component: ScreenComponent, layouts: { layout: Layout }[] }} ScreenParts */

    /**
     * An address split in its parts. The url has no folder, and starts with "/".
     * @typedef {{ url: string, path: string, search: string, hash: string }} ParsedAddress
     */

    /** @typedef {{ route: string, segments: string[], layout: Layout }} LayoutGroup */

    /**
     * A screen of the app: its whole route, split in segments, and the groups that contain it, from the outside in.
     * @typedef {{ route: string, segments: string[], component: ScreenComponent, layouts: LayoutGroup[] }} CompiledRoute
     */

    /**
     * The screen of an address. The route is null if there is none, and then the component is notFound.
     * @typedef {Object} Match
     * @property {string} path
     * @property {string | null} route
     * @property {Record<string, string>} params
     * @property {ScreenComponent} component
     * @property {OpenLayout[]} layouts
     */

    /** @typedef {{ layout: Layout, params: Record<string, string>, key: string }} OpenLayout */

    /**
     * What is kept in the tab to continue after a reload. The positions are the scroll of each step of the history.
     * @typedef {{ url: string, index: number, positions: [number, number][] }} Visit
     */

    const RESTORED_ROUTE = "hui-route"; // 404.html passes the requested route in this query parameter
    const MAX_SCROLL_WAIT = 3000; // Milliseconds that the data of a screen can take to restore its position
    const MAX_REDIRECTS = 10;
    const LEAVE_MESSAGE = "You have unsaved changes. Leave this page?";

    /**
     * A component whose file is downloaded the first time it is needed:
     * "/users": lazy(() => import("./pages/users.js"), "usersPage").
     * The router keeps the previous screen until the new one is ready.
     * @template Module
     * @template {keyof Module & string} [Name="default" & keyof Module]
     * @param {() => Promise<Module>} load
     * @param {Name} [name] - The name that the file exports. By default, its default export.
     * @returns {(...args: Module[Name] extends (...args: infer Args) => any ? Args : any[]) => Child}
     */
    function lazy(load, name) {
        /** @typedef {(...args: any[]) => Child} Component - Of the app, so it receives whatever the app passes. */
        const result = signal(/** @type {{ component?: Component, error?: unknown } | null} */ (null)); // Null while it is downloading
        /** @type {Promise<void> | null} */
        let request = null;
        let isErrorShown = false; // Then, the next use downloads it again
        let isEarly = false; // Nobody needs it yet, so an error is not shown

        const hasResult = () => result.peek() !== null && !isErrorShown;

        /** Downloads the file and keeps its component, or its error. */
        async function download() {
            try {
                const module = /** @type {any} */ (await load());
                /** @type {Component} */
                const component = module?.[name ?? "default"];
                if (typeof component !== "function") {
                    throw new Error(`hui: lazy() did not find the component "${name ?? "default"}" in the file`);
                }
                result.set({ component });
            } catch (error) {
                if (isEarly) request = null; // The next use tries again
                else result.set({ error });
            }
        }

        /** Downloads the file before it is needed. */
        function preload() {
            if (request) return;
            isEarly = true;
            request = download();
        }

        /**
         * Downloads the file, only once. It never fails: the error appears where the component is used.
         * @returns {Promise<void>}
         */
        function start() {
            isEarly = false;
            if (isErrorShown) {
                isErrorShown = false;
                request = null;
                result.set(null);
            }
            request ??= download();
            return request;
        }

        /**
         * What the app uses: shows nothing until the file arrives.
         * @param {any[]} args - What the app passes to its component.
         * @returns {() => Child}
         */
        function component(...args) {
            start();
            return () => {
                const current = result();
                if (!current) return null;
                const view = current.component;
                if (view) return untracked(() => view(...args));
                isErrorShown = true;
                throw current.error;
            };
        }

        return Object.assign(component, { huiLazy: { hasResult, start, preload, isDownloading: () => result() === null } });
    }

    /**
     * Downloads what a screen is missing. Returns null if there is nothing to download.
     * @param {ScreenParts} screen
     * @returns {Promise<void[]> | null}
     */
    function downloadParts(screen) {
        const parts = getLazyParts(screen).filter(part => !part.hasResult());
        return parts.length > 0 ? Promise.all(parts.map(part => part.start())) : null;
    }

    /**
     * The parts of a screen that are downloaded when needed
     * @param {ScreenParts} screen
     * @returns {LazyPart[]}
     */
    function getLazyParts({ component, layouts }) {
        return [...layouts.map(({ layout }) => layout), component].flatMap(part => part.huiLazy ?? []);
    }

    /**
     * Shows a component for each address. Links inside the app change the screen without loading the page again.
     * @template const R
     * @param {RouterOptions & { routes: TypedRoutes<R> }} options - routes: a component for each route, such as "/users/:id". It receives the params.
     */
    function createRouter({ routes, base, canEnter = () => true, notFound = () => p("Page not found"), preload = false, onError }) {
        const baseUrl = new URL(base ?? ".", document.baseURI);
        const root = baseUrl.pathname.replace(/\/+$/, ""); // "" when the app is at the root of the site
        const compiledRoutes = compileRoutes(/** @type {Routes} */ (routes));

        /** @type {Set<{ isDirty: () => boolean, ask: () => boolean | Promise<boolean> }>} */
        const leaveChecks = new Set();
        let isAskingToLeave = false;
        let isUndoingBack = false;

        const defaultTitle = document.title;
        /** @type {{ text: string }[]} */
        const titles = []; // The ones set by the screen and its layouts, from the outside in
        const announcer = createAnnouncer();
        let isFirstScreen = true;
        let isFocusPending = false;

        const isPreparing = signal(false); // Downloading the screen of a navigation
        let navigationId = 0; // Only the last navigation opens its screen

        // --- Current address ---

        const storageKey = `hui-router ${root}`;
        const previousVisit = readVisit();
        const isRestored = restoreRoute();
        const currentUrl = window.location.href;

        // After reloading through 404.html, the browser no longer has the state of this step of the history
        const isReloaded = isRestored && previousVisit?.url === currentUrl;
        /** @type {number} */
        let historyIndex = history.state?.huiIndex ?? (isReloaded ? previousVisit.index : 0);
        history.replaceState({ ...history.state, huiIndex: historyIndex }, "");

        /** @type {Map<number, number>} */
        const scrollPositions = new Map(previousVisit?.positions); // By step of the history
        let stopScrolling = () => {};

        const location = signal(readLocation());
        const path = computed(() => location().path);
        const match = computed(() => findRoute(path()));
        const query = computed(() => readQuery(location().search));

        // True, or the address to go to instead
        const permission = computed(() => askPermission(location().url, match(), query()));

        // It only changes with the path, so a new query keeps the screen
        const screen = computed(() => permission() === true ? match() : null);

        // Open dialogs belong to the previous screen, so hui-dialog.js closes them
        let shownPath = path.peek();
        const stopAnnouncing = effect(() => {
            if (path() === shownPath) return;
            shownPath = path();
            untracked(() => document.dispatchEvent(new Event("hui-navigate")));
        });

        const stopRedirects = effect(() => {
            const answer = permission();
            if (answer === true) return;

            const target = parse(answer);
            if (target.url === location.peek().url) {
                throw new Error(`hui: canEnter() redirects ${target.url} to itself`);
            }
            untracked(() => {
                cancelNavigation();
                open(target, true);
            });
        });

        /**
         * Calls canEnter() and checks its answer: true, or the address to go to instead.
         * @param {string} url
         * @param {Match} match
         * @param {Record<string, string>} query
         * @returns {true | string}
         */
        function askPermission(url, { path, route, params }, query) {
            const answer = canEnter({ url, path, route, params, query });
            if (answer === true || typeof answer === "string") return answer;
            throw new Error("hui: canEnter() must return true or the address to go to instead");
        }

        /**
         * The address of the browser, inside the app.
         * @returns {ParsedAddress}
         */
        function readLocation() {
            const { pathname, search, hash } = window.location;
            const isInside = pathname === root || pathname.startsWith(`${root}/`);
            return isInside ? parse((pathname.slice(root.length) || "/") + search + hash) : parse("/");
        }

        /**
         * A static host such as GitHub Pages answers /app/users/5 with 404.html, which goes to /app/?hui-route=/users/5
         * @returns {boolean} True if there was a route to restore.
         */
        function restoreRoute() {
            const route = new URLSearchParams(window.location.search).get(RESTORED_ROUTE);
            if (!route?.startsWith("/")) return false;
            history.replaceState(history.state, "", root + parse(route + window.location.hash).url);
            return true;
        }

        /**
         * Kept in the tab, to continue after reloading or coming back from another site
         * @returns {Visit | null}
         */
        function readVisit() {
            try {
                return JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
            } catch {
                return null;
            }
        }

        /** Keeps the position of each step of the history, for readVisit(). */
        function saveVisit() {
            scrollPositions.set(historyIndex, window.scrollY);
            try {
                const visit = { url: window.location.href, index: historyIndex, positions: [...scrollPositions] };
                sessionStorage.setItem(storageKey, JSON.stringify(visit));
            } catch {
                // Without storage, only the position is lost
            }
        }

        /**
         * The route of a path with its params, component and layouts, or notFound.
         * @param {string} path
         * @returns {Match}
         */
        function findRoute(path) {
            const parts = splitPath(path);
            for (const { route, segments, component, layouts } of compiledRoutes) {
                const params = matchSegments(segments, parts);
                if (params) return { path, route, params, component, layouts: layouts.map(group => openLayout(group, parts)) };
            }
            return { path, route: null, params: { path }, component: /** @type {ScreenComponent} */ (notFound), layouts: [] };
        }

        /**
         * The key changes with the params of the layout, but not with the ones of its screens
         * @param {LayoutGroup} group
         * @param {string[]} parts - The ones of the path.
         * @returns {OpenLayout}
         */
        function openLayout({ route, segments, layout }, parts) {
            const ownParts = parts.slice(0, segments.length);
            return { layout, params: matchSegments(segments, ownParts) ?? {}, key: `layout ${route} ${ownParts.join("/")}` };
        }

        // --- Navigation ---

        /**
         * Changes the address and the screen, without asking or downloading anything.
         * @param {ParsedAddress} target
         * @param {boolean} mustReplace - Back does not return to the current address.
         */
        function open(target, mustReplace) {
            const isSameAddress = target.url === location.peek().url;
            const isNewStep = !mustReplace && !isSameAddress;
            stopScrolling();
            scrollPositions.set(historyIndex, window.scrollY);
            historyIndex = getBrowserIndex() + (isNewStep ? 1 : 0);
            history[isNewStep ? "pushState" : "replaceState"]({ huiIndex: historyIndex }, "", root + target.url);
            if (!isSameAddress) location.set(target);
        }

        /**
         * While Back downloads its screen, the browser is already in another step of the history
         * @returns {number}
         */
        function getBrowserIndex() {
            return history.state?.huiIndex ?? historyIndex;
        }

        /**
         * Downloads what the screen needs, so that the current one stays until then. False if another navigation started.
         * @param {ParsedAddress} target
         * @returns {Promise<boolean>}
         */
        async function prepare(target) {
            const id = ++navigationId;
            const download = downloadParts(findDestination(target));
            isPreparing.set(download !== null);
            if (!download) return true;

            await download;
            if (id !== navigationId) return false;
            isPreparing.set(false);
            return true;
        }

        /** Forgets the navigation that is downloading its screen. */
        function cancelNavigation() {
            navigationId++;
            isPreparing.set(false);
        }

        /**
         * Follows canEnter(), so as not to download a screen that the user cannot see
         * @param {ParsedAddress} target
         * @returns {ScreenParts}
         */
        function findDestination(target) {
            /** @type {ScreenParts} */
            const nothing = { component: /** @type {ScreenComponent} */ (notFound), layouts: [] };
            if (compiledRoutes.every(route => getLazyParts(route).length === 0)) return nothing;

            try {
                for (let count = 0; count < MAX_REDIRECTS; count++) {
                    const found = findRoute(target.path);
                    const answer = untracked(() => askPermission(target.url, found, readQuery(target.search)));
                    if (answer === true) return found;
                    target = parse(answer);
                }
            } catch {
                // It will fail again when the address opens, where the error is shown
            }
            return nothing;
        }

        /**
         * Asks the current screen if it has unsaved changes. False if the user decides to stay.
         * @param {ParsedAddress} target
         * @returns {Promise<boolean>}
         */
        async function canLeave(target) {
            if (target.path === location.peek().path) return true;

            const checks = [...leaveChecks].filter(check => untracked(check.isDirty));
            if (checks.length === 0) return true;

            isAskingToLeave = true;
            try {
                for (const { ask } of checks) {
                    if (!await ask()) return false;
                }
                return true;
            } finally {
                isAskingToLeave = false;
            }
        }

        /**
         * The content of a level: 0 is the outermost layout, and the last one is the screen. It changes only when its own part of the address does.
         * @param {number} depth
         * @returns {() => Child}
         */
        function createLevelView(depth) {
            const key = computed(() => {
                const current = screen();
                return current && (current.layouts[depth]?.key ?? `screen ${current.path}`);
            });
            return () => {
                key();
                const current = screen.peek();
                return current && untracked(() => showLevel(current, depth));
            };
        }

        /**
         * Creates the layout or screen of a level, between two marks that let moveFocus() find it.
         * @param {Match} current
         * @param {number} depth
         * @returns {Child}
         */
        function showLevel(current, depth) {
            const { component, params, layouts } = current;
            downloadParts(current); // All at the same time, instead of the screen after its layout
            const group = layouts[depth];
            const build = () => group ? group.layout(group.params, createLevelView(depth + 1)) : component(params);
            const start = document.createComment("");
            const end = document.createComment("");
            moveFocus(start, end);
            return [start, onError ? guard(build, onError) : build(), end];
        }

        /**
         * Several levels can change at once: the outermost, which is the first one, contains the others
         * @param {Comment} start
         * @param {Comment} end
         */
        function moveFocus(start, end) {
            if (isFocusPending) return;
            isFocusPending = true;
            const isFirst = isFirstScreen;
            isFirstScreen = false;

            queueMicrotask(async () => { // Once it is in the page
                isFocusPending = false;
                if (isFirst) return;

                // After a redirect, the screen can still be downloading
                const parts = getLazyParts(match.peek()).filter(part => part.isDownloading());
                if (parts.length > 0) {
                    await Promise.all(parts.map(part => part.start()));
                    flushUpdates();
                }
                focusScreen(start, end);
            });
        }

        /**
         * Without this, the keyboard and screen readers would stay in a link that may no longer exist
         * @param {Comment} start
         * @param {Comment} end
         */
        function focusScreen(start, end) {
            const area = start.parentElement;
            if (!start.isConnected || !area) return;

            const isInScreen = (/** @type {Element} */ element) =>
                Boolean(start.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING
                    && end.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_PRECEDING);

            const heading = [...area.querySelectorAll("h1")].find(isInScreen);
            const { activeElement } = document;
            const hasOwnFocus = activeElement !== null && activeElement !== document.body && isInScreen(activeElement);
            if (!hasOwnFocus) focusOnce(heading ?? area);

            // The focused heading is already read aloud
            const isTitleRead = !hasOwnFocus && heading?.textContent.trim() === document.title.trim();
            announcer.announce(isTitleRead ? "" : document.title);
        }

        /**
         * Goes to an address of the app.
         * @param {string} to - Such as "/users/5?tab=notes".
         * @param {{ replace?: boolean }} [options] - replace: Back does not return to the current address.
         * @returns {Promise<boolean>} False if the user decided to stay, or went somewhere else meanwhile.
         */
        async function navigate(to, { replace = false } = {}) {
            const target = parse(to);
            if (isAskingToLeave || !await prepare(target)) return false;
            if (!await canLeave(target)) {
                undoBack();
                return false;
            }

            const previousPath = path.peek();
            open(target, replace);
            flushUpdates();
            scrollToTarget(target, previousPath);
            return true;
        }

        /**
         * Returns a navigate() that does nothing once the current screen is closed: a save that finishes late
         * must not move the user, who is already somewhere else or on the way. Call it inside a component.
         */
        function navigateFromHere() {
            let isHere = true;
            onCleanup(() => { isHere = false; });

            /** @type {typeof navigate} */
            return async (to, options) => isHere && !isPreparing.peek() ? navigate(to, options) : false;
        }

        /**
         * Goes to the element of the #hash or, in a new screen, to the top.
         * @param {ParsedAddress} target
         * @param {string} previousPath
         */
        function scrollToTarget(target, previousPath) {
            const id = decode(target.hash.slice(1));
            const element = id ? document.getElementById(id) : null;
            if (element) element.scrollIntoView();
            else if (target.path !== previousPath) window.scrollTo(0, 0);
        }

        /**
         * The page may be too short until its data arrives, so it keeps trying, unless the user moves first
         * @param {number} [position]
         */
        function restoreScroll(position = 0) {
            stopScrolling();
            const userEvents = ["wheel", "touchstart", "pointerdown", "keydown"];
            const startTime = Date.now();
            /** @type {number | undefined} */
            let timer;

            stopScrolling = () => {
                clearTimeout(timer);
                for (const event of userEvents) window.removeEventListener(event, stopScrolling);
                stopScrolling = () => {};
            };
            for (const event of userEvents) window.addEventListener(event, stopScrolling);

            const tryAgain = () => {
                window.scrollTo({ top: position, behavior: "instant" });
                const isDone = Math.abs(window.scrollY - position) < 2 || Date.now() - startTime > MAX_SCROLL_WAIT;
                if (isDone) stopScrolling();
                else timer = setTimeout(tryAgain, 50);
            };
            tryAgain();
        }

        /** Back and Forward: the browser has already changed the address */
        async function handlePopState() {
            if (isUndoingBack) {
                isUndoingBack = false;
                return;
            }
            if (isAskingToLeave) return; // The answer decides

            // The user wrote another #hash in the address bar
            if (history.state?.huiIndex === undefined) {
                history.replaceState({ huiIndex: historyIndex + 1 }, "");
            }

            const target = readLocation();
            if (!await prepare(target)) return;
            if (!await canLeave(target)) return undoBack();

            stopScrolling();
            scrollPositions.set(historyIndex, window.scrollY);
            historyIndex = getBrowserIndex();

            // The previous screen could change its query while this one was downloading
            if (readLocation().url !== target.url) history.replaceState(history.state, "", root + target.url);
            if (target.url !== location.peek().url) location.set(target);
            flushUpdates();
            restoreScroll(scrollPositions.get(historyIndex));
        }

        /** The user stays, so the browser returns to the address of the current screen */
        function undoBack() {
            const steps = historyIndex - getBrowserIndex();
            if (steps === 0) return;
            isUndoingBack = true;
            history.go(steps);
        }

        /**
         * Finds the link of an event, which can be inside a web component or an SVG.
         * @param {Event} event
         * @returns {Element | null}
         */
        function findLink(event) {
            const links = event.composedPath().filter(node => node instanceof Element && node.matches("a[href]"));
            return /** @type {Element} */ (links[0]) ?? null;
        }

        /**
         * The address of the app that the link of an event opens. Null if there is no link, or the browser has to open it.
         * @param {Event} event
         * @returns {ParsedAddress | null}
         */
        function findTarget(event) {
            const link = findLink(event);
            if (!link) return null;
            if (!["_self", "", null].includes(link.getAttribute("target")) || link.hasAttribute("download")) return null;

            const url = new URL(link.getAttribute("href") ?? "", document.baseURI);
            if (url.origin !== window.location.origin) return null;
            if (url.pathname !== root && !url.pathname.startsWith(`${root}/`)) return null;

            // The browser opens what is not a screen, such as a file in the folder of the app
            const target = parse((url.pathname.slice(root.length) || "/") + url.search + url.hash);
            return findRoute(target.path).route === null ? null : target;
        }

        /**
         * Opens the links of the app without loading the page again, and leaves the others to the browser.
         * @param {MouseEvent} event
         */
        function handleClick(event) {
            if (event.defaultPrevented || event.button !== 0) return;
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return; // New tab or download

            const target = findTarget(event);
            if (!target) return;
            event.preventDefault();
            navigate(target.url);
        }

        /**
         * Downloads the screen of a link that the user is probably going to open.
         * @param {Event} event
         */
        function handleInterest(event) {
            const connection = /** @type {{ saveData?: boolean } | undefined} */ (/** @type {any} */ (navigator).connection);
            const target = connection?.saveData ? null : findTarget(event);
            if (!target) return;
            const found = findRoute(target.path);
            const parts = getLazyParts(found).filter(part => !part.hasResult());
            if (parts.length === 0) return;
            if (untracked(() => askPermission(target.url, found, readQuery(target.search))) === true) parts.forEach(part => part.preload());
        }

        /**
         * Asks before closing the tab or reloading with unsaved changes.
         * @param {BeforeUnloadEvent} event
         */
        function handleBeforeUnload(event) {
            const isDirty = [...leaveChecks].some(check => untracked(check.isDirty));
            if (isDirty) event.preventDefault(); // The browser asks with its own text
        }

        const stopListening = effect(() => {
            window.addEventListener("popstate", handlePopState);
            window.addEventListener("beforeunload", handleBeforeUnload);
            window.addEventListener("pagehide", saveVisit);
            document.addEventListener("click", handleClick);
            const interests = preload ? ["pointerover", "focusin"] : [];
            for (const name of interests) document.addEventListener(name, handleInterest);

            // The browser would restore the position before the screen is ready
            const { scrollRestoration } = history;
            history.scrollRestoration = "manual";

            onCleanup(() => {
                stopScrolling();
                history.scrollRestoration = scrollRestoration;
                window.removeEventListener("pagehide", saveVisit);
                window.removeEventListener("popstate", handlePopState);
                window.removeEventListener("beforeunload", handleBeforeUnload);
                document.removeEventListener("click", handleClick);
                for (const name of interests) document.removeEventListener(name, handleInterest);
            });
        });

        const [visit] = performance.getEntriesByType("navigation");
        const isReturning = isReloaded || /** @type {PerformanceNavigationTiming} */ (visit)?.type !== "navigate";
        if (isReturning && previousVisit?.url === currentUrl) {
            queueMicrotask(() => restoreScroll(scrollPositions.get(historyIndex))); // Once the app is mounted
        }

        return {
            navigate,
            navigateFromHere,

            /**
             * The place where the screens are shown: main(router.view()).
             * @returns {() => Child}
             */
            view: () => createLevelView(0),

            /**
             * The address of a link: a({ href: router.href("/users/5") }, "Ana").
             * @param {string} to
             */
            href: (to) => root + parse(to).url,

            /**
             * True while a screen made with lazy() is downloading, for example to show a bar.
             */
            isLoading() {
                const current = screen();
                return isPreparing() || (current !== null && getLazyParts(current).some(part => part.isDownloading()));
            },

            /** The current path, such as "/users/5". */
            path: () => path(),

            /** The current query: for ?q=ana, { q: "ana" }. */
            query: () => query(),

            /**
             * Changes some values of the query and keeps the screen. An empty value removes its name.
             * @param {Record<string, string | number | null | undefined>} changes
             * @param {{ replace?: boolean }} [options] - replace: false adds a step that Back can undo.
             */
            setQuery(changes, { replace = true } = {}) {
                const { path, search, hash } = location.peek();
                const values = new URLSearchParams(search);
                for (const [name, value] of Object.entries(changes)) {
                    if (value === null || value === undefined || value === "") values.delete(name);
                    else values.set(name, String(value));
                }
                const text = values.toString();
                open(parse(path + (text && `?${text}`) + hash), replace);
            },

            /**
             * A signal connected with a value of the query, for searches, filters and pages that can be shared: input().$bind(router.querySignal("q", "")).
             * @template {string | number | boolean | string[]} T
             * @param {string} name
             * @param {T} initialValue - Used while the address does not have the value, or it is not valid. It gives the type, and is not written in the address.
             * @param {{ replace?: boolean }} [options] - replace: false adds a step that Back can undo.
             * @returns {Signal<QueryValue<T>>}
             */
            querySignal(name, initialValue, { replace = true } = {}) {
                if (!["string", "number", "boolean"].includes(typeof initialValue) && !Array.isArray(initialValue)) {
                    throw new Error(`hui: querySignal("${name}") needs an initial value: a text, a number, true or false, or a list of texts`);
                }
                // Two steps, so that a list is the same object until its own part of the address changes
                const text = computed(() => JSON.stringify(new URLSearchParams(location().search).getAll(name)));
                const value = /** @type {any} */ (computed(() => readQueryValue(JSON.parse(text()), initialValue)));

                value.set = (/** @type {unknown} */ next) => {
                    const { path, search, hash } = location.peek();
                    const values = new URLSearchParams(search);
                    values.delete(name);
                    if (JSON.stringify(next) !== JSON.stringify(initialValue)) {
                        const texts = Array.isArray(next) && next.length > 0 ? next : [Array.isArray(next) ? "" : next ?? ""];
                        for (const text of texts) values.append(name, String(text));
                    }
                    const nextSearch = values.toString();
                    open(parse(path + (nextSearch && `?${nextSearch}`) + hash), replace);
                };
                value.update = (/** @type {(current: any) => unknown} */ change) => value.set(change(value.peek()));
                value.change = (/** @type {(draft: any) => void} */ modify) => {
                    const draft = signal(value.peek());
                    draft.change(modify);
                    value.set(draft.peek());
                };
                return value;
            },

            /**
             * Tells if an address, or one inside it, is open: "/users" is active in "/users/5".
             * @param {string} to
             * @param {{ exact?: boolean }} [options] - exact: only the address itself, for example in the first tab of a section.
             */
            isActive(to, { exact = false } = {}) {
                const target = parse(to).path;
                return path() === target || (!exact && target !== "/" && path().startsWith(`${target}/`));
            },

            /**
             * Asks before leaving the current screen with unsaved changes. Call it inside a component.
             * @param {() => boolean} isDirty
             * @param {() => boolean | Promise<boolean>} [ask] - Returns true to leave. By default, the dialog of the browser.
             */
            confirmLeave(isDirty, ask = () => window.confirm(LEAVE_MESSAGE)) {
                const check = { isDirty, ask };
                onCleanup(() => leaveChecks.delete(check));
                leaveChecks.add(check);
            },

            /**
             * Sets the title of the page while the current screen is shown. Call it inside a component.
             * The one of a screen wins over the one of its layout.
             * @param {string | (() => string)} title - A function keeps it up to date: () => user()?.name ?? "User".
             */
            setTitle(title) {
                const entry = { text: "" };
                const show = () => { document.title = titles.at(-1)?.text ?? defaultTitle; };
                titles.push(entry);
                onCleanup(() => {
                    titles.splice(titles.indexOf(entry), 1);
                    show();
                });
                effect(() => {
                    entry.text = typeof title === "function" ? title() : title;
                    show();
                });
            },

            /** Stops following the address. */
            stop() {
                cancelNavigation();
                announcer.remove();
                stopRedirects();
                stopAnnouncing();
                stopListening();
            }
        };
    }

    /**
     * Creates a text that only screen readers perceive, to tell that the screen changed.
     * @returns {{ announce: (text: string) => void, remove: () => void }}
     */
    function createAnnouncer() {
        const element = document.createElement("div");
        element.setAttribute("role", "status");
        element.style.cssText = "position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap;";

        return {
            announce: (text) => {
                if (!element.isConnected) document.body.append(element);
                element.textContent = text;
            },
            remove: () => element.remove()
        };
    }

    /**
     * Focuses an element that normally cannot be, leaving it as it was afterwards
     * @param {HTMLElement} element
     */
    function focusOnce(element) {
        if (!element.hasAttribute("tabindex")) {
            element.setAttribute("tabindex", "-1");
            element.addEventListener("blur", () => element.removeAttribute("tabindex"), { once: true });
        }
        element.focus({ preventScroll: true });
    }

    /**
     * Splits an address and cleans it, so that it can never point outside the app
     * @param {string} to
     * @returns {ParsedAddress}
     */
    function parse(to) {
        if (typeof to !== "string" || !to.startsWith("/")) {
            throw new Error(`hui: an address must start with "/", but it is ${JSON.stringify(to)}`);
        }
        const { pathname, search, hash } = new URL(`http://app${to}`);
        const path = pathname.replace(/\/{2,}/g, "/").replace(/(.)\/$/, "$1");
        return { url: path + search + hash, path, search, hash };
    }

    /**
     * Reads a value of the query with the type of its initial value.
     * @param {string[]} texts - What the address has: none, or several in a list.
     * @param {string | number | boolean | string[]} initialValue
     */
    function readQueryValue(texts, initialValue) {
        const text = texts.at(-1);
        if (text === undefined) return initialValue;
        if (Array.isArray(initialValue)) return texts.filter(item => item !== ""); // An empty list is ?role=
        if (typeof initialValue === "string") return text;
        if (typeof initialValue === "boolean") return text === "true" || (text !== "false" && initialValue);
        if (text === "") return null; // As in $bind(), when a field with a number is empty
        return Number.isFinite(Number(text)) ? Number(text) : initialValue;
    }

    /**
     * The values of a query: for ?q=ana, { q: "ana" }.
     * @param {string} search
     * @returns {Record<string, string>}
     */
    function readQuery(search) {
        return Object.fromEntries(new URLSearchParams(search));
    }

    /**
     * The parts of a path: ["users", "5"].
     * @param {string} path
     * @returns {string[]}
     */
    function splitPath(path) {
        return path.split("/").filter(part => part !== "");
    }

    /**
     * Prepares the routes in the order in which they are compared.
     * @param {Routes} routes
     * @returns {CompiledRoute[]}
     */
    function compileRoutes(routes) {
        // Fixed parts go first: /users/new wins over /users/:id
        const getOrder = (/** @type {CompiledRoute} */ { segments }) => segments.map(segment => segment.startsWith(":") ? "1" : "0").join("");
        return flattenRoutes(routes, "", []).sort((a, b) => getOrder(a).localeCompare(getOrder(b)));
    }

    /**
     * Returns each screen with its complete route and the layouts around it
     * @param {Routes} routes
     * @param {string} parentRoute - The route of the group, or "".
     * @param {LayoutGroup[]} layouts - The ones of the groups that contain it.
     * @returns {CompiledRoute[]}
     */
    function flattenRoutes(routes, parentRoute, layouts) {
        return Object.entries(routes).flatMap(([ownRoute, value]) => {
            if (!ownRoute.startsWith("/")) throw new Error(`hui: the route "${ownRoute}" must start with "/"`);
            const segments = splitPath(parentRoute + ownRoute);
            const route = `/${segments.join("/")}`;
            if (typeof value === "function") return { route, segments, component: value, layouts };

            if (!value?.routes) throw new Error(`hui: the route "${route}" needs a component, or { layout, routes }`);
            const { layout, routes } = value;
            return flattenRoutes(routes, route, layout ? [...layouts, { route, segments, layout }] : layouts);
        });
    }

    /**
     * Returns the params, or null if the path is another one
     * @param {string[]} segments - Of a route: ["users", ":id"].
     * @param {string[]} parts - Of a path: ["users", "5"].
     * @returns {Record<string, string> | null}
     */
    function matchSegments(segments, parts) {
        if (segments.length !== parts.length) return null;

        /** @type {Record<string, string>} */
        const params = {};
        for (const [index, segment] of segments.entries()) {
            const value = decode(parts[index]);
            if (value === null) return null;
            if (segment.startsWith(":")) params[segment.slice(1)] = value;
            else if (segment !== value) return null;
        }
        return params;
    }

    /**
     * Decodes a part of an address. Null if it is not valid.
     * @param {string} text
     * @returns {string | null}
     */
    function decode(text) {
        try {
            return decodeURIComponent(text);
        } catch {
            return null; // Written by hand, such as %E0%A4%A
        }
    }

    return { createRouter, lazy };
}

{
    const page = /** @type {any} */ (globalThis);
    if (!page.hui) throw new Error("hui: load hui.js before hui-router.js");
    if (!page.hui.createRouter) Object.assign(page.hui, createHuiRouter(page.hui));
    page.lazy = page.hui.lazy; // Not var, so that a script can declare that name for itself
}

// eslint-disable-next-line no-unused-vars -- global, for the scripts of the page
var { createRouter } = /** @type {ReturnType<typeof createHuiRouter>} */ (/** @type {any} */ (globalThis).hui);
