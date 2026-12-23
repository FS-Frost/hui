# hui

Reactive HTML UI framework for simple web applications.

## Overview
- **hui** is a minimalist, build-free, vanilla JavaScript UI library.
- Provides fluent helper functions wrapping DOM elements (`div`, `p`, `button`, `input`, `table`, etc.).
- Reactive model based on `newApp(component, selector)` and manual/triggered `render()`.
- Uses Tailwind CSS (via Tailwind Play CDN) for styling in demo applications.

## Project Structure
- `hui.js`: Core library implementation containing element builders and application registry (`newApp`, `render`).
- `index.html`: Main demo page with tabbed showcase and integrated source code viewer.
- `docs.html`: Shell of the documentation page (root element, theme setup, scripts).
- `docsApp.js`: Documentation built with hui: guides, API reference, and live examples. Each example shows the source of the function it runs.
- `todoApp.js`: Task manager example with filters and localStorage persistence.
- `userTable.js`: User directory example demonstrating tables, search, inputs, and state updates with hui.
- `counter.js`: Minimal quick start counter example.

## Development & Testing
- Pure client-side JavaScript. No build step or package manager required.
- To test changes, open `index.html` in a web browser or serve via any static HTTP server (e.g. `npx serve`, `python -m http.server 8000`, or Node.js).
- For automated testing / remote debugging with Microsoft Edge via DevTools Protocol (CDP):
  ```bash
  msedge.exe --headless=new --remote-debugging-port=9222 --user-data-dir="C:\temp\edge-cdp-profile" "http://localhost:8000"
  ```
  Inspect targets and WebSocket endpoints at `http://localhost:9222/json`.

## Code Conventions
- Use standard vanilla JavaScript (ES6+).
- Maintain JSDoc annotations for element builder functions in `hui.js`.
- Element builders follow the fluent interface pattern (`element.$method(...)` returning `element`).
- Avoid adding third-party build tooling or heavy external dependencies unless explicitly requested.

## Assistant Rules
- NEVER scan `node_modules`, `build` or `.git`.
- Before acting on any instruction, problem or plan, answer three things: what it is in one line, the exact files/symbols you would touch, and what you are assuming. If you are missing one, you did not understand it yet — interrogate pedantically to close the gaps before writing code.
- Always respond in the language of the user's query or request.
- Do NOT ask to update CLAUDE.md or README.md unless explicitly requested by the user.
- If a repo has no CLAUDE.md or README.md, ask to create them as soon as possible.
- When asking something and giving options, ALWAYS mark one as "(Recommended)".
