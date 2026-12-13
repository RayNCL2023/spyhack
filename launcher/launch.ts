/**
 * Runs all three desks at once and serves a switcher page that shows them side by side in tabs.
 *
 *   bun run desks          development servers (hot reload)
 *   bun run desks:prod     production builds (builds any desk that has no build yet)
 *
 * Each desk stays its own app, repo and origin: nothing inside the projects changes.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Subprocess } from "bun";

const ROOT = join(import.meta.dir, "..");
const PROD = process.argv.includes("--prod");
const SWITCHER_PORT = 4100;

export const DESKS = [
    { id: "dead-drop", name: "DEAD DROP", port: 4101 },
    { id: "verity", name: "VERITY", port: 4102 },
    { id: "registry", name: "THE REGISTRY", port: 4103 },
];

const children: Subprocess[] = [];

function shutdown(code = 0) {
    for (const child of children) {
        // On Windows `bun run` leaves the Next server running when only the wrapper is killed: take the whole tree.
        if (process.platform === "win32") {
            Bun.spawnSync(["taskkill", "/pid", String(child.pid), "/T", "/F"], { stdout: "ignore", stderr: "ignore" });
        } else {
            child.kill();
        }
    }
    process.exit(code);
}
process.on("SIGINT", () => shutdown());
process.on("SIGTERM", () => shutdown());

async function portFree(port: number) {
    try {
        await fetch(`http://localhost:${port}`, { signal: AbortSignal.timeout(800) });
        return false;
    } catch {
        return true;
    }
}

function pipe(stream: ReadableStream<Uint8Array>, label: string) {
    const decoder = new TextDecoder();
    void (async () => {
        for await (const chunk of stream) {
            for (const line of decoder.decode(chunk).split(/\r?\n/)) {
                if (line.trim()) {
                    console.log(`${label} ${line}`);
                }
            }
        }
    })();
}

for (const desk of [...DESKS.map((d) => d.port), SWITCHER_PORT]) {
    if (!(await portFree(desk))) {
        console.error(`Port ${desk} is already in use. Stop whatever is running there, or close an earlier launcher.`);
        process.exit(1);
    }
}

for (const desk of DESKS) {
    const cwd = join(ROOT, "apps", desk.id);
    const label = `[${desk.id}]`.padEnd(12);

    if (PROD && !existsSync(join(cwd, ".next", "BUILD_ID"))) {
        console.log(`${label} no production build yet, building…`);
        const build = Bun.spawnSync(["bun", "run", "build"], { cwd, stdout: "inherit", stderr: "inherit" });
        if (build.exitCode !== 0) {
            console.error(`${label} build failed.`);
            shutdown(1);
        }
    }

    const child = Bun.spawn(["bun", "run", PROD ? "start" : "dev", "--port", String(desk.port)], {
        cwd,
        stdout: "pipe",
        stderr: "pipe",
        env: { ...process.env, FORCE_COLOR: "0" },
    });
    pipe(child.stdout, label);
    pipe(child.stderr, label);
    void child.exited.then((code) => {
        console.error(`${label} stopped (exit ${code}). Shutting the others down.`);
        shutdown(code ?? 1);
    });
    children.push(child);
}

const page = await Bun.file(join(import.meta.dir, "switcher.html")).text();
Bun.serve({
    port: SWITCHER_PORT,
    fetch: () => new Response(page.replace("__DESKS__", JSON.stringify(DESKS)), { headers: { "Content-Type": "text/html; charset=utf-8" } }),
});

// Wait until every desk answers, then open the switcher.
const ready = async (port: number) => {
    for (let i = 0; i < 240; i++) {
        try {
            await fetch(`http://localhost:${port}`, { signal: AbortSignal.timeout(3000) });
            return;
        } catch {
            await Bun.sleep(500);
        }
    }
};
await Promise.all(DESKS.map((d) => ready(d.port)));

const url = `http://localhost:${SWITCHER_PORT}`;
console.log(`\nAll three desks are up. Switcher: ${url}  (Ctrl+C stops everything)\n`);
for (const d of DESKS) {
    console.log(`  ${d.name.padEnd(13)} http://localhost:${d.port}`);
}
if (!process.argv.includes("--no-open")) {
    Bun.spawn(process.platform === "win32" ? ["cmd", "/c", "start", "", url] : [process.platform === "darwin" ? "open" : "xdg-open", url]);
}
