// Optional local server that answers like GitHub Pages, including 404.html.
// Run "node dev-server.js", or "node dev-server.js 3000" to choose the port. There is nothing to install.

const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");

const ROOT = __dirname;
const PORT = Number(process.argv[2] ?? 8000);

const CONTENT_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".md": "text/plain; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".ico": "image/x-icon"
};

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

function send(response, status, filePath, content) {
    response.writeHead(status, {
        "Content-Type": CONTENT_TYPES[path.extname(filePath).toLowerCase()] ?? "application/octet-stream",
        "Cache-Control": "no-store"
    });
    response.end(content);
}

async function sendNotFound(response) {
    const filePath = path.join(ROOT, "404.html");
    const content = await fs.readFile(filePath).catch(() => "Page not found");
    send(response, 404, filePath, content);
}

async function handleRequest(request, response) {
    const { pathname, search } = new URL(request.url.replace(/^\/+/, "/"), "http://localhost");
    const filePath = toFilePath(pathname);
    const stats = filePath && await fs.stat(filePath).catch(() => null);
    if (!stats) return sendNotFound(response);

    if (stats.isDirectory() && !pathname.endsWith("/")) {
        response.writeHead(301, { Location: `${pathname}/${search}` });
        return response.end();
    }

    const file = stats.isDirectory() ? path.join(filePath, "index.html") : filePath;
    const content = await fs.readFile(file).catch(() => null);
    if (content === null) return sendNotFound(response);
    send(response, 200, file, content);
}

const server = http.createServer((request, response) => {
    handleRequest(request, response).catch((error) => {
        console.error(error);
        response.writeHead(500).end("Server error");
    });
});

server.on("error", (error) => {
    console.error(error.code === "EADDRINUSE" ? `Port ${PORT} is in use. Try "node dev-server.js ${PORT + 1}".` : error);
    process.exitCode = 1;
});

server.listen(PORT, "127.0.0.1", () => console.log(`http://localhost:${PORT}`));
