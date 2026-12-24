// Checks that the types of the compressed files find the same mistakes as those of src/. See types.ts.
import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { buildFiles } from "../tools/build.js";

const CONFIG = { compilerOptions: { strict: true, noEmit: true, target: "esnext", lib: ["esnext", "dom", "dom.iterable"], types: [] }, include: ["*.ts"] };

test("dist/hui.min.d.ts: has the same types as src/", async () => {
    const folder = await mkdtemp(path.join(tmpdir(), "hui-types-"));
    try {
        await Bun.write(path.join(folder, "hui.min.d.ts"), (await buildFiles()).get("hui.min.d.ts"));
        await Bun.write(path.join(folder, "types.ts"), Bun.file(path.join(import.meta.dir, "types.ts")));
        await Bun.write(path.join(folder, "tsconfig.json"), JSON.stringify(CONFIG));
        const { exitCode, stdout, stderr } = Bun.spawnSync([process.execPath, "check"], { cwd: folder });
        expect(exitCode === 0 ? "" : `${stdout}${stderr}`).toBe("");
    } finally {
        await rm(folder, { recursive: true, force: true });
    }
});
