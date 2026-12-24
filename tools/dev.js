// The local server: "bun dev", or "bun dev 3000" to choose the port. The open pages reload when a file is saved.
import { watch } from "node:fs";
import path from "node:path";
import { startServer } from "./server.js";

const ROOT = path.join(import.meta.dir, "..");
const WATCHED_FILE = /\.(html|js|css|svg|png|jpg|ico|md)$/;
const port = Number(process.argv[2] ?? 8000);

let server;
try {
    server = startServer({ port, isLive: true });
} catch (error) {
    if (error.code !== "EADDRINUSE") throw error;
    console.error(`Port ${port} is in use. Try "bun dev ${port + 1}".`);
    process.exit(1);
}

// Saving once can send several events, and an editor can save several files at the same time
let timer;
watch(ROOT, { recursive: true }, (event, file) => {
    const isHidden = file?.split(/[\\/]/).some(part => part.startsWith(".") || part === "node_modules" || part === "dist");
    if (!file || isHidden || !WATCHED_FILE.test(file)) return;
    clearTimeout(timer);
    timer = setTimeout(server.reloadPages, 50);
});

console.log(server.url);
