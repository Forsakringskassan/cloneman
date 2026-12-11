import nodeFs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fs as memfs, vol } from "memfs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { type InstallContext } from "../hooks";
import { createInstallContext } from "./create-install-context";

const fs = memfs.promises;

let context: InstallContext;

beforeEach(() => {
    vol.reset();
    context = createInstallContext({
        command: "create",
        targetDir: "/application",
        name: "example",
        version: { oldVersion: null, newVersion: "1.0.0" },
        fs: fs as unknown as typeof nodeFs,
        parameters: new Map(),
        setMessage: () => undefined,
    });
});

describe("ensureFile()", () => {
    it("creates a file and missing parent directories", async () => {
        expect.assertions(1);

        await context.ensureFile("config/local.json");

        await expect(
            fs.readFile("/application/config/local.json", "utf8"),
        ).resolves.toBe("");
    });

    it("creates a file with given content", async () => {
        expect.assertions(1);

        await context.ensureFile("config.txt", { content: "hello" });

        await expect(
            fs.readFile("/application/config.txt", "utf8"),
        ).resolves.toBe("hello");
    });

    it("does not overwrite an existing file when content is given", async () => {
        expect.assertions(1);
        vol.fromJSON({ "/application/config.txt": "existing content" });

        await context.ensureFile("config.txt", { content: "new" });

        await expect(
            fs.readFile("/application/config.txt", "utf8"),
        ).resolves.toBe("existing content");
    });

    it("does not change an existing file", async () => {
        expect.assertions(1);
        vol.fromJSON({ "/application/config.txt": "existing content" });

        await context.ensureFile("config.txt");

        await expect(
            fs.readFile("/application/config.txt", "utf8"),
        ).resolves.toBe("existing content");
    });
});

describe("renameFile()", () => {
    it("renames a file", async () => {
        expect.assertions(2);
        vol.fromJSON({ "/application/old.txt": "content" });

        await context.renameFile("old.txt", "new.txt");

        expect(await fs.readFile("/application/new.txt", "utf8")).toBe(
            "content",
        );
        expect(memfs.existsSync("/application/old.txt")).toBe(false);
    });

    it("throws when the source file does not exist by default", async () => {
        expect.assertions(1);

        await expect(
            context.renameFile("missing.txt", "new.txt"),
        ).rejects.toThrow();
    });

    it("does not throw when the source file does not exist and graceful is true", async () => {
        expect.assertions(1);

        await expect(
            context.renameFile("missing.txt", "new.txt", { graceful: true }),
        ).resolves.toBeUndefined();
    });
});

describe("renameExtension()", () => {
    it("renames matching file extensions while preserving contents and directories", async () => {
        expect.assertions(7);
        vol.fromJSON({
            "/application/src/one.mts": "one",
            "/application/src/two.mts": "two",
            "/application/src/other.js": "other",
            "/application/src/nested/three.mts": "three",
        });
        vol.mkdirSync("/application/src/directory.mts");

        await context.renameExtension("src/*.mts", ".ts");

        expect(await fs.readFile("/application/src/one.ts", "utf8")).toBe(
            "one",
        );
        expect(await fs.readFile("/application/src/two.ts", "utf8")).toBe(
            "two",
        );
        expect(memfs.existsSync("/application/src/one.mts")).toBe(false);
        expect(memfs.existsSync("/application/src/two.mts")).toBe(false);
        expect(memfs.existsSync("/application/src/other.js")).toBe(true);
        expect(memfs.existsSync("/application/src/nested/three.mts")).toBe(
            true,
        );
        expect(
            memfs.statSync("/application/src/directory.mts").isDirectory(),
        ).toBe(true);
    });

    it("supports recursive globs and replaces only the final extension", async () => {
        expect.assertions(2);
        vol.fromJSON({
            "/application/src/nested/file.test.mts": "content",
        });

        await context.renameExtension("src/**/*.mts", ".ts");

        expect(
            await fs.readFile("/application/src/nested/file.test.ts", "utf8"),
        ).toBe("content");
        expect(memfs.existsSync("/application/src/nested/file.test.mts")).toBe(
            false,
        );
    });

    it("does nothing when no files match", async () => {
        expect.assertions(2);
        vol.fromJSON({ "/application/src/file.js": "content" });

        await expect(
            context.renameExtension("src/*.mts", ".ts"),
        ).resolves.toBeUndefined();
        expect(await fs.readFile("/application/src/file.js", "utf8")).toBe(
            "content",
        );
    });

    it("propagates rename errors", async () => {
        expect.assertions(2);
        vol.fromJSON({ "/application/src/file.mts": "content" });
        const rename = vi
            .spyOn(fs, "rename")
            .mockRejectedValueOnce(new Error("rename failed"));

        await expect(
            context.renameExtension("src/*.mts", ".ts"),
        ).rejects.toThrow("rename failed");
        expect(memfs.existsSync("/application/src/file.mts")).toBe(true);
        rename.mockRestore();
    });

    it("renames files using the Node.js filesystem", async () => {
        expect.assertions(2);
        const targetDir = await nodeFs.mkdtemp(
            path.join(os.tmpdir(), "cloneman-rename-extension-"),
        );
        try {
            await nodeFs.mkdir(path.join(targetDir, "src"));
            await nodeFs.writeFile(
                path.join(targetDir, "src", "main.mts"),
                "content",
            );
            const realContext = createInstallContext({
                command: "create",
                targetDir,
                name: "example",
                version: { oldVersion: null, newVersion: "1.0.0" },
                fs: nodeFs,
                parameters: new Map(),
                setMessage: () => undefined,
            });

            await realContext.renameExtension("src/*.mts", ".ts");

            await expect(
                nodeFs.readFile(path.join(targetDir, "src", "main.ts"), "utf8"),
            ).resolves.toBe("content");
            await expect(
                nodeFs.access(path.join(targetDir, "src", "main.mts")),
            ).rejects.toThrow();
        } finally {
            await nodeFs.rm(targetDir, { recursive: true, force: true });
        }
    });
});
