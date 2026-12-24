// Serves the repository like GitHub Pages, including 404.html. tools/dev.js and the tests use it.
import { stat } from "node:fs/promises";
import path from "node:path";
import { buildFiles } from "./build.js";

const ROOT = path.join(import.meta.dir, "..");
const RELOAD_PATH = "/__reload"; // The pages listen to it to know when to reload

const RELOAD_SCRIPT = `<script>new EventSource("${RELOAD_PATH}").onmessage = () => location.reload();</script>`;

// Returns the file of an address, or null if it is hidden, invalid or outside the folder
function toFilePath(pathname) {
    let decodedPath;
    try {
        decodedPath = decodeURIComponent(pathname);
    } catch {
        return null;
    }
    const isHidden = decodedPath.split(/[\\/]/).some(part => part.startsWith("."));
    if (isHidden || decodedPath.includes("\0")) return null;

    const filePath = path.join(ROOT, decodedPath);
    return filePath.startsWith(ROOT) ? filePath : null;
}

/**
 * Starts the server. With isLive, the open pages reload when reloadPages() is called.
 * @param {{ port?: number, isLive?: boolean }} [options] - Port 0 chooses a free one.
 */
export function startServer({ port = 0, isLive = false } = {}) {
    const listeners = new Set(); // One for each open page

    async function send(filePath, status = 200) {
        const headers = { "Cache-Control": "no-store" };
        if (filePath.endsWith(".md")) headers["Content-Type"] = "text/plain; charset=utf-8"; // To read it instead of downloading it
        const file = Bun.file(filePath);
        if (!isLive || !filePath.endsWith(".html")) return new Response(file, { status, headers });

        headers["Content-Type"] = "text/html; charset=utf-8";
        return new Response(await file.text() + RELOAD_SCRIPT, { status, headers });
    }

    function listen() {
        let listener;
        const body = new ReadableStream({
            start(controller) {
                listener = controller;
                listeners.add(listener);
                listener.enqueue(": connected\n\n");
            },
            cancel() {
                listeners.delete(listener);
            }
        });
        return new Response(body, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-store" } });
    }

    // GitHub generates these files when publishing. Here, they are always the ones of the current code
    async function sendBuilt(name) {
        const text = (await buildFiles()).get(name);
        if (text === undefined) return send(path.join(ROOT, "404.html"), 404);
        return new Response(text, { headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store" } });
    }

    const server = Bun.serve({
        port,
        hostname: "127.0.0.1",
        idleTimeout: 0, // The pages stay connected to know when to reload
        async fetch(request) {
            const { pathname, search } = new URL(request.url);
            if (isLive && pathname === RELOAD_PATH) return listen();
            if (pathname.startsWith("/dist/")) return sendBuilt(pathname.slice("/dist/".length));

            const filePath = toFilePath(pathname);
            const stats = filePath && await stat(filePath).catch(() => null);
            if (stats?.isFile()) return send(filePath);
            if (stats?.isDirectory()) {
                if (!pathname.endsWith("/")) return new Response(null, { status: 301, headers: { Location: `${pathname}/${search}` } });
                const index = path.join(filePath, "index.html");
                if (await Bun.file(index).exists()) return send(index);
            }
            return send(path.join(ROOT, "404.html"), 404);
        },
        error(error) {
            console.error(error);
            return new Response("Server error", { status: 500 });
        }
    });

    return {
        url: `http://localhost:${server.port}`,
        reloadPages() {
            for (const listener of listeners) listener.enqueue("data: reload\n\n");
        },
        stop: () => server.stop(true),
        async [Symbol.asyncDispose]() { await server.stop(true); }
    };
}
