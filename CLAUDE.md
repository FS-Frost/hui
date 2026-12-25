# hui

Reactive HTML UI framework for simple web applications.

## Overview
- **hui** is a minimalist, build-free, vanilla JavaScript UI library.
- Provides fluent helper functions wrapping DOM elements (`div`, `p`, `button`, `input`, `table`, etc.).
- Reactive model based on signals: components run once, and `signal()`, `computed()`, `each()` and `when()` update only what changes.
- Uses Tailwind CSS (via Tailwind Play CDN) for styling in demo applications.

## Project Structure
- `src/hui.js`: Core library: signals, dynamic content, element builders and `newApp`. Internals live inside `createHui()`.
- `src/hui.module.js`: ES module that re-exports `hui.js`. Add every new public name to it, and expose it to scripts with `globalThis.name = ...`, not `var`, so that existing scripts can still declare that name.
- `src/hui-data.js`: Optional. `resource()`, `pagedResource()` and `action()`, to read and save data, with an optional cache (`refresh()`, `clearCache()`). `storedSignal()`: a signal kept in the browser. `liveSignal()`: a signal with what a connection receives. Adds its names to `globalThis.hui`.
- `src/hui-router.js`: Optional. `createRouter()`: screens with clean URLs and nested routes. `lazy()`: components downloaded when needed. Adds its names to `globalThis.hui`.
- `src/hui-forms.js`: Optional. `createForm()`, connected with `.$field(form, name)`: values, errors, saving, lists of rows and checks with the server.
- `src/hui-list.js`: Optional. `virtualList()`, for lists of thousands of rows of the same height.
- `src/hui-dialog.js`: Optional. `openDialog()`: opens a dialog and waits for its answer. `hui-router.js` sends the event `hui-navigate` to close it when the screen changes.
- `src/hui-popover.js`: Optional. `menu()` and `popover()`: a button that opens a list of actions, or a panel, next to it. They also close with `hui-navigate`.
- `src/hui-element.js`: Optional. `defineElement()`: turns a component into an HTML tag (web component) for any page.
- `src/hui-test.js`: Optional. `mountTest()`, to test components as a person would use them.
- `src/hui-dev.js`: Only for development. A panel with what changes in the page. It only shows what happens: it never changes how the app behaves. The core and the optional files report to it through `setInspector()`, without new public names, and must cost nothing without it.
- `src/hui-*.module.js`: ES modules of the optional files.
- `tests/`: Tests that run in the browser. `types.ts` has the mistakes that `bun check` must find. Open `tests/index.html`, or run `bun test` (`tests/browser.test.js`), which repeats them with the compressed files. GitHub runs them, `bun check` and `bun lint` before publishing (`.github/workflows/deploy.yml`). `tests/dev.html` is the page for the tests of `hui-dev.js`.
- `404.html`: Must stay at the root. On GitHub Pages, sends inner URLs to their app. List each app folder that uses the router in `APPS`. It also redirects the old `/backoffice/` URLs.
- `src/hui-globals.d.ts`: Types of the global functions of the optional files, for editors. Add every new public name of those files to it: a test checks it.
- `tools/`: Tools for developing hui, with Bun. `server.js` imitates GitHub Pages; `dev.js` (`bun dev`) uses it and reloads the open pages on save; `build.js` (`bun run build`) generates `dist/`.
- `package.json`, `tsconfig.json`, `bunfig.toml`: Configuration of Bun, the types, the tests and lint. Without dependencies.
- `demos/backoffice/`: Multi-screen demo in ES modules, with a simulated API (`api.js`).
- `index.html`: Main demo page with tabbed showcase and integrated source code viewer.
- `docs.html`: Shell of the documentation page (root element, theme setup, scripts).
- `docs/docsApp.js`: Documentation built with hui: guides, API reference, and live examples. Each example shows the source of the function it runs.
- `demos/todoApp.js`: Task manager example with filters and localStorage persistence.
- `demos/userTable.js`: User directory example demonstrating tables, search, inputs, and state updates with hui.
- `demos/counter.js`: Minimal quick start counter example.

## Development & Testing
- Pure client-side JavaScript. Using hui requires no build step or package manager.
- Before a commit, run `bun check`, `bun lint` and `bun test`.
- To test changes, open `index.html` in a web browser or serve via any static HTTP server (e.g. `bun dev`, `npx serve` or `python -m http.server 8000`).
- For automated testing / remote debugging with Microsoft Edge via DevTools Protocol (CDP), always in headless mode (`--headless=new`):
  ```bash
  msedge.exe --headless=new --remote-debugging-port=9222 --user-data-dir="C:\temp\edge-cdp-profile" "http://localhost:8000"
  ```
  Inspect targets and WebSocket endpoints at `http://localhost:9222/json`.

## Code Conventions
- Use standard vanilla JavaScript (ES6+).
- Maintain JSDoc annotations for element builder functions in `hui.js`.
- Every function in `src/` has a `/** */` comment, and every public name appears in `docs/docsApp.js`: a test checks it. The documentation shows those comments.
- Element builders follow the fluent interface pattern (`element.$method(...)` returning `element`).
- Classes and attributes go first, in an optional object: `div({ class: "p-4", "aria-label": "Menu" }, ...children)`. Several objects can go first, and they are combined: classes are added up, and in the rest the last one wins. So a component that wraps a builder receives `...content` and accepts the same as it: `button({ class: primaryClass }, ...content)`. `$class()` and `$attr()` are for adding something to an element already created.
- That object only accepts classes and attributes. Events, values, fields, styles and animations are `$` methods, and putting events or field values in the object throws an error that names the method to use.
- There is only one way to do each thing: what is an attribute goes in the object, without a `$` method of its own such as `$href()`. The fixed `value` of an `option()` or a radio is an attribute; `$value()` is only for what the user can change.
- The error of a field is shown with `$error(form, name)`, which also connects it with the field for screen readers.
- A field inside an object of a form is named with a dot: `$field(form, "address.city")`. There are no groups. A wrong name must be an error of `bun check`.
- A value kept in the query of the address is a signal: `router.querySignal(name, initialValue)`, which keeps the type of its initial value and leaves it out of the address. `setQuery()` is for changing several at once. By default, neither adds a step to the history.
- The API must be easy to use and work well with TypeScript: a common mistake must be an error of `bun check`, and if the types cannot see it, hui warns or the documentation says so.
- To remove nodes from a region of the page, use `removeNodes()`, not `remove()`: it waits for `$animate()`. Nodes in `leavingNodes` are still in the page, but are not content.
- Bun is only for developing hui: server, tests, types and lint. It is the only tool, without npm dependencies or Node.js. Using hui never needs it: the files of `src/` run in the browser as they are, with a plain `<script>`.
- Modern code such as `import`, top-level `await` and `await using` goes in the tools. The files of `src/` must keep loading with a plain `<script>`.
- The compressed files (`dist/`) are optional, generated when publishing, and never stored in git. hui is not published in npm.
- The types of `src/` are checked in strict mode. Do not format the code with `bun fmt`: it would rewrite almost every line.
- Keep `hui.js` a small core that works with a plain `<script>`. App-level pieces (router, data loading) go in optional files.
- App routes are clean URLs (History API), never `#` routes, and must work on GitHub Pages without a build step.
- The views of `each()`, `when()` and `whenLoaded()` receive an item: `item.name` is a function that reads a field and updates the page, and `item()` the whole value. Without parentheses, `if (item.name)` is always true.
- State held in a signal is never mutated in place. `set()`/`update()` replace it, and `change()` modifies a draft, for a field inside an object or a list: the original stays the same.
- hui has no versions: the current one is always the one in `main`. Do not create tags or write version numbers.
- Changes that break existing code are allowed when they improve hui. Say which code breaks, and update the tests, demos and documentation with them.
- hui includes no validation rules: `validate` is a function of the app.
- hui includes no texts or designs of its own, such as a ready-made confirmation or "Loading…": the app writes them. That includes dragging: hui moves the rows of a form with `line.moveTo(index)`, and the app decides how the user asks for it.
- The name is always written "hui", in lower case, also in titles and logos.
- Reloading data on its own and animations are opt-in, for each `resource()` or element. Animations are CSS classes of the app.
- Only reads may retry on their own (`resource()`). Never retry a save automatically: it could be stored twice.
- Options that change how requests behave, such as `timeout` or `cancelable`, are off by default. `setRequestDefaults()` only changes reads. A save that was cancelled or ran out of time may have been stored anyway: say so in the documentation.
- Pass signals or functions to builders (`p(count)`), not their values (`p(count())`), when they must update.
- Web components: attributes go in the object, as in any element, and objects and lists go with `$prop(name, value)`. The ones created with hui (`defineElement()`, in the optional `src/hui-element.js`) use the styles of the page, unless they ask for `{ shadow: true }`.
- Types check the params of the routes, but not the addresses of `router.href()` and `router.navigate()`, which are plain text.
- What floats next to a button wraps it, and returns the same button: `menu(button("Actions"), view)` for a list of actions, `popover(button("Filters"), view)` for any other content. They use the popover of the browser, not a `z-index`, and the app writes their design.
- To listen to `window` or `document`, use `listen(target, event, handler)`, which stops with its component. In an element, `$on()`.

## Assistant Rules
- NEVER scan `node_modules`, `build` or `.git`.
- Before acting on any instruction, problem or plan, answer three things: what it is in one line, the exact files/symbols you would touch, and what you are assuming. If you are missing one, you did not understand it yet — interrogate pedantically to close the gaps before writing code.
- Always respond in the language of the user's query or request.
- Do NOT ask to update CLAUDE.md or README.md unless explicitly requested by the user.
- If a repo has no CLAUDE.md or README.md, ask to create them as soon as possible.
- When asking something and giving options, ALWAYS mark one as "(Recommended)".
