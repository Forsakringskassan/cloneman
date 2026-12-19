import path from "node:path";
import { describe, expect, it } from "vitest";
import { resolveTemplateFilePath } from "./resolve-template-file-path";

const filesDir = path.join("/", "target", "files");

describe("resolveTemplateFilePath", () => {
    it("resolves plain path relative to files directory", () => {
        expect.assertions(1);
        const result = resolveTemplateFilePath(filesDir, "README.md");
        expect(result).toBe(path.join(filesDir, "README.md"));
    });

    it("maps dot-folders to stored name", () => {
        expect.assertions(1);
        const result = resolveTemplateFilePath(
            filesDir,
            ".github/workflows/build.yml",
        );
        expect(result).toBe(
            path.join(filesDir, "_github", "workflows", "build.yml"),
        );
    });

    it("maps dotfiles to stored name", () => {
        expect.assertions(1);
        const result = resolveTemplateFilePath(filesDir, ".nvmrc");
        expect(result).toBe(path.join(filesDir, "_nvmrc"));
    });

    it("leaves already stored names as-is", () => {
        expect.assertions(1);
        const result = resolveTemplateFilePath(
            filesDir,
            "_github/workflows/build.yml",
        );
        expect(result).toBe(
            path.join(filesDir, "_github", "workflows", "build.yml"),
        );
    });

    it("handles leading ./", () => {
        expect.assertions(1);
        const result = resolveTemplateFilePath(filesDir, "./.github/foo.yml");
        expect(result).toBe(path.join(filesDir, "_github", "foo.yml"));
    });

    it.runIf(path.sep === "\\")("handles native separators on windows", () => {
        expect.assertions(1);
        const result = resolveTemplateFilePath(
            filesDir,
            ".github\\workflows\\build.yml",
        );
        expect(result).toBe(
            path.join(filesDir, "_github", "workflows", "build.yml"),
        );
    });

    it.runIf(path.sep === "/")(
        "preserves backslash in filenames on posix",
        () => {
            expect.assertions(1);
            const result = resolveTemplateFilePath(filesDir, "a\\b.txt");
            expect(result).toBe(path.join(filesDir, "a\\b.txt"));
        },
    );

    it.each(["..", "../foo.txt", "foo/../../bar.txt", "./.."])(
        "rejects path %s escaping the application root",
        (filePath) => {
            expect.assertions(1);
            expect(() => resolveTemplateFilePath(filesDir, filePath)).toThrow(
                `Path "${filePath}" must not refer to a location outside the application root`,
            );
        },
    );

    it("allows .. that stays within the application root", () => {
        expect.assertions(1);
        const result = resolveTemplateFilePath(filesDir, "foo/../.nvmrc");
        expect(result).toBe(path.join(filesDir, "_nvmrc"));
    });

    it.each(["", ".", "./", "foo/..", "foo/../"])(
        "rejects path %j referring to the application root",
        (filePath) => {
            expect.assertions(1);
            expect(() => resolveTemplateFilePath(filesDir, filePath)).toThrow(
                `Path "${filePath}" must refer to a file`,
            );
        },
    );
});
