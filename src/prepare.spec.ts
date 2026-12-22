import fs, { readFile } from "node:fs/promises";
import path from "node:path";
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    onTestFinished,
    vi,
} from "vitest";
import { prepare } from "./prepare";
import { createManagedFilesHash } from "./template/utils";
import {
    printTree,
    rmDir,
    temporaryDirectory,
    withFixture,
} from "./test-utils";
import {
    type PackageJson,
    type TemplatePackageJson,
    readJsonFile,
} from "./utils";

const fixtureDir = path.resolve(import.meta.dirname, "../fixtures");
const baseTemplate = path.join(fixtureDir, "base-template@1.0.0");
const baseTemplateUpdated = path.join(fixtureDir, "base-template@1.0.1");
const templateMissingFiles = path.join(fixtureDir, "missing-files-in-build");

let targetDir: string;

/* Increased timeout time since test involves a lot reading and writing to disc. */
vi.setConfig({ testTimeout: 10_000 });

beforeEach(() => {
    targetDir = temporaryDirectory();
});

afterEach(async () => {
    await rmDir(targetDir);
});

describe("prepare base template", () => {
    it("prepare", async () => {
        expect.assertions(2);

        const { output } = await prepare(baseTemplate, targetDir);
        expect(output).toMatchInlineSnapshot(`
          "Assembling cloneman template "@forsakringskassan/base-template@1.0.0"
            12 files copied (3 ignored)
          "
        `);

        expect(await printTree(targetDir)).toMatchInlineSnapshot(`
          "(root)
              ├── files
              │   ├── _dot
              │   │   ├── _env
              │   │   ├── _sub.file.txt
              │   │   └── file.txt
              │   ├── _gitignore
              │   ├── _npmrc
              │   ├── boilerplate.txt
              │   ├── glob
              │   │   ├── bar.json
              │   │   ├── foo.txt
              │   │   └── renovate.json
              │   ├── managed.txt
              │   ├── package.json
              │   ├── renovate.json
              │   └── sub-folder
              │       └── sub-file.txt
              ├── index.js
              └── package.json"
        `);
    });

    it("should create a massaged template package.json", async () => {
        expect.assertions(2);

        const { output } = await prepare(baseTemplate, targetDir);
        expect(output).toMatchInlineSnapshot(`
          "Assembling cloneman template "@forsakringskassan/base-template@1.0.0"
            12 files copied (3 ignored)
          "
        `);

        const packageJson = await readJsonFile<PackageJson>(
            path.join(targetDir, "files", "package.json"),
        );

        expect(packageJson).toMatchInlineSnapshot(`
          {
            "author": "Author Name <author.name@example.net>",
            "bugs": {
              "url": "https://example.net/base-template/bugs",
            },
            "cloneman": {},
            "dependencies": {
              "@forsakringskassan/api-lib-a": "1.0.0",
              "@forsakringskassan/api-lib-b": "1.0.0",
            },
            "description": "base template description",
            "devDependencies": {
              "@forsakringskassan/base-template": "1.0.0",
              "@forsakringskassan/lib-used-by-templates": "1.0.0",
              "cloneman": ".",
            },
            "files": [],
            "homepage": "https://example.net/base-template",
            "keywords": [
              "foo",
              "bar",
            ],
            "license": "MIT",
            "name": "\${name}",
            "private": true,
            "repository": "\${repository}",
            "scripts": {
              "a": "foo",
            },
            "version": "\${version}",
          }
        `);
    });

    it("should create a new package.json for NPM package", async () => {
        expect.assertions(14);

        const { output } = await prepare(baseTemplate, targetDir);
        expect(output).toMatchInlineSnapshot(`
          "Assembling cloneman template "@forsakringskassan/base-template@1.0.0"
            12 files copied (3 ignored)
          "
        `);

        const packageJson = await readJsonFile<PackageJson>(
            path.join(targetDir, "package.json"),
        );

        const {
            name,
            version,
            description,
            keywords,
            homepage,
            bugs,
            repository,
            license,
            author,
            type,
            exports,
            cloneman,
            ...remainder
        } = packageJson;

        /* these fields should be copied verbatim from template repository
         * package.json (see `fixtures/base-template@1.0.0/package.json`) */
        expect(name).toBe("@forsakringskassan/base-template");
        expect(version).toBe("1.0.0");
        expect(description).toBe("base template description");
        expect(keywords).toEqual(["foo", "bar"]);
        expect(homepage).toBe("https://example.net/base-template");
        expect(bugs).toEqual({
            url: "https://example.net/base-template/bugs",
        });
        expect(repository).toEqual({
            type: "git",
            url: "git+https://git.example.net/base-template",
        });
        expect(license).toBe("MIT");
        expect(author).toBe("Author Name <author.name@example.net>");

        /* generated fields */
        expect(type).toBe("module");
        expect(exports).toEqual({
            ".": "./index.js",
        });

        /* cloneman data */
        expect(cloneman).toMatchInlineSnapshot(`
          {
            "boilerplateFiles": [
              ".dot/.env",
              ".dot/.sub.file.txt",
              ".dot/file.txt",
              ".gitignore",
              ".npmrc",
              "boilerplate.txt",
              "glob/bar.json",
              "glob/foo.txt",
              "glob/renovate.json",
              "managed.txt",
              "renovate.json",
              "sub-folder/sub-file.txt",
            ],
            "ignoredDependencies": [],
            "managedFiles": [
              ".dot/.env",
              ".dot/.sub.file.txt",
              ".dot/file.txt",
              ".gitignore",
              "glob/foo.txt",
              "managed.txt",
              "renovate.json",
            ],
            "partiallyManagedFiles": [],
            "removeFiles": [],
            "uninstallDependencies": [],
          }
        `);

        /* sanity check: should be no keys left */
        expect(remainder).toEqual({});
    });

    it("should handle globs in managedFiles", async () => {
        expect.assertions(3);

        await prepare(baseTemplate, targetDir);

        const packageJson = await readJsonFile<TemplatePackageJson>(
            path.join(targetDir, "package.json"),
        );

        const { boilerplateFiles, managedFiles } = packageJson.cloneman;

        /* globs should match from root only, in subdirectories */
        expect(managedFiles).not.toContain("glob/renovate.json");
        expect(boilerplateFiles).toMatchInlineSnapshot(`
          [
            ".dot/.env",
            ".dot/.sub.file.txt",
            ".dot/file.txt",
            ".gitignore",
            ".npmrc",
            "boilerplate.txt",
            "glob/bar.json",
            "glob/foo.txt",
            "glob/renovate.json",
            "managed.txt",
            "renovate.json",
            "sub-folder/sub-file.txt",
          ]
        `);
        expect(managedFiles).toMatchInlineSnapshot(`
          [
            ".dot/.env",
            ".dot/.sub.file.txt",
            ".dot/file.txt",
            ".gitignore",
            "glob/foo.txt",
            "managed.txt",
            "renovate.json",
          ]
        `);
    });

    it("should add packageRules to managed renovate.json", async () => {
        expect.assertions(2);

        const { output } = await prepare(baseTemplate, targetDir);
        expect(output).toMatchInlineSnapshot(`
          "Assembling cloneman template "@forsakringskassan/base-template@1.0.0"
            12 files copied (3 ignored)
          "
        `);

        const renovateJson = await readJsonFile(
            path.join(targetDir, "files", "renovate.json"),
        );

        expect(renovateJson).toMatchInlineSnapshot(`
          {
            "enabledManagers": [
              "npm",
            ],
            "extends": [
              "local>forsakringskassan/renovate-config",
            ],
            "ignoreDeps": [
              "@forsakringskassan/api-lib-a",
              "@forsakringskassan/api-lib-b",
              "@forsakringskassan/lib-used-by-templates",
              "cloneman",
            ],
          }
        `);
    });
});

describe("prepare base template 1.0.1", () => {
    it("should not contain ignored packages", async () => {
        expect.assertions(2);

        const { output } = await prepare(baseTemplateUpdated, targetDir);
        expect(output).toMatchInlineSnapshot(`
          "Assembling cloneman template "@forsakringskassan/base-template@1.0.1"
            2 files copied (2 ignored)
          "
        `);

        const packageJson = await readJsonFile<PackageJson>(
            path.join(targetDir, "files", "package.json"),
        );

        expect(packageJson).toMatchInlineSnapshot(`
          {
            "cloneman": {},
            "dependencies": {
              "@forsakringskassan/api-lib-a": "1.1.0",
              "@forsakringskassan/api-lib-b": "1.1.0",
            },
            "devDependencies": {
              "@forsakringskassan/base-template": "1.0.1",
              "@forsakringskassan/lib-used-by-templates": "1.0.0",
              "cloneman": ".",
            },
            "files": [],
            "license": "MIT",
            "name": "\${name}",
            "private": true,
            "repository": "\${repository}",
            "scripts": {
              "a": "foo",
              "b": "bar",
            },
            "version": "\${version}",
          }
        `);
    });
});

describe("prepare non-template package", () => {
    it("should throw error if package is not a template", async () => {
        expect.hasAssertions();
        const cwd = path.join(fixtureDir, "non-template-package");

        await expect(prepare(cwd, targetDir)).rejects.toThrow(
            /"[^"]*" is not a valid cloneman template \(missing ".cloneman"\)/,
        );
    });
});

describe("prepare template-missing-build", () => {
    it("should throw error if build file is missing", async () => {
        expect.hasAssertions();
        const cwd = path.join(fixtureDir, "template-missing-build");

        await expect(prepare(cwd, targetDir)).rejects.toThrow(
            /No "build" hook found in "[^"]+"/,
        );
    });
});

describe("protected files", () => {
    it("should copy protected files from git history", async () => {
        expect.assertions(2);
        await withFixture("base-template@1.0.0", async (fixture) => {
            /* edit non-protected file */
            await fs.appendFile(
                path.join(fixture, "boilerplate.txt"),
                "\nThis line should be in the prepared template",
            );

            /* edit protected file */
            await fs.appendFile(
                path.join(fixture, ".npmrc"),
                "\nregistry=https://registry.npmjs.org/",
            );

            await prepare(fixture, targetDir);

            const npmrc = await fs.readFile(
                path.join(targetDir, "files", "_npmrc"),
                "utf8",
            );

            const boilerplate = await fs.readFile(
                path.join(targetDir, "files", "boilerplate.txt"),
                "utf8",
            );

            expect(boilerplate).toContain(
                "This line should be in the prepared template",
            );

            expect(npmrc).not.toContain("registry=https://registry.npmjs.org/");
        });
    });
});

describe("updateJson()", () => {
    it("should update json files before publish", async () => {
        expect.assertions(1);
        await withFixture("update-json-template", async (fixture) => {
            await prepare(fixture, targetDir);
            const filePath = path.join(targetDir, "files", "foo.json");
            const json = await readJsonFile(filePath);
            expect(json).toEqual({
                foo: "this value should be kept",
                bar: "overwritten value",
                nested: {
                    spam: "ham",
                },
            });
        });
    });
});

describe("build context", () => {
    it("should provide template name and version", async () => {
        expect.assertions(1);
        await withFixture("build-context-template", async (fixture) => {
            await prepare(fixture, targetDir);
            const content = await readFile(
                path.join(targetDir, "files", "version.txt"),
                "utf8",
            );
            expect(content).toBe(
                "@forsakringskassan/build-context-template@1.0.0",
            );
        });
    });

    it("should read version from package.json on each call", async () => {
        expect.assertions(2);
        await withFixture("build-context-template", async (fixture) => {
            const versionFile = path.join(targetDir, "files", "version.txt");

            await prepare(fixture, targetDir);
            expect(await readFile(versionFile, "utf8")).toBe(
                "@forsakringskassan/build-context-template@1.0.0",
            );

            /* simulate a version bump between two calls in the same process,
             * like semantic-release does between `verifyConditions` and
             * `publish` */
            const pkgJsonPath = path.join(fixture, "package.json");
            const pkg = await readJsonFile<PackageJson>(pkgJsonPath);
            await fs.writeFile(
                pkgJsonPath,
                JSON.stringify({ ...pkg, version: "1.1.0" }, null, 2),
            );
            await rmDir(targetDir);

            await prepare(fixture, targetDir);
            expect(await readFile(versionFile, "utf8")).toBe(
                "@forsakringskassan/build-context-template@1.1.0",
            );
        });
    });

    it.each(["name", "version"])(
        "should throw error if %s is missing in package.json",
        async (field) => {
            expect.assertions(1);
            const spy = vi
                .spyOn(console, "error")
                .mockImplementation(() => undefined);
            onTestFinished(() => {
                spy.mockRestore();
            });
            await withFixture("build-context-template", async (fixture) => {
                const pkgJsonPath = path.join(fixture, "package.json");
                const pkg = await readJsonFile<PackageJson>(pkgJsonPath);
                await fs.writeFile(
                    pkgJsonPath,
                    JSON.stringify({ ...pkg, [field]: undefined }, null, 2),
                );
                await expect(prepare(fixture, targetDir)).rejects.toThrow(
                    `missing or invalid "${field}" in package.json`,
                );
            });
        },
    );
});

describe("writeFile()", () => {
    it("should write files to the template's file directory", async () => {
        expect.assertions(2);
        await withFixture("write-file-template", async (fixture) => {
            await prepare(fixture, targetDir);
            const ovewrittenFile = await readFile(
                path.join(targetDir, "files", "foo.txt"),
                "utf8",
            );
            expect(ovewrittenFile).toBe("Overwritten file");

            const newFile = await readFile(
                path.join(targetDir, "files", "new-file.txt"),
                "utf8",
            );
            expect(newFile).toBe("new file");
        });
    });

    it("should include writeFile() mutations of managed files in the fileHash", async () => {
        expect.assertions(1);
        await withFixture("write-file-template", async (fixture) => {
            await prepare(fixture, targetDir);

            const filesDir = path.join(targetDir, "files");
            const templatePackageJson = await readJsonFile<TemplatePackageJson>(
                path.join(targetDir, "package.json"),
            );
            const massagedPackageJson = await readJsonFile<PackageJson>(
                path.join(filesDir, "package.json"),
            );

            const expectedHash = await createManagedFilesHash(
                filesDir,
                path.join(fixture, ".cloneman"),
                templatePackageJson.cloneman.managedFiles,
                massagedPackageJson,
            );

            const { default: templateInfo } = (await import(
                path.join(targetDir, "index.js")
            )) as { default: { fileHash: string } };

            expect(templateInfo.fileHash).toBe(expectedHash);
        });
    });
});

describe("build helpers with dot-folders", () => {
    it("should map dot-folders to their stored name", async () => {
        expect.assertions(4);
        await withFixture(
            "build-helpers-dot-folder-template",
            async (fixture) => {
                await prepare(fixture, targetDir);
                const filesDir = path.join(targetDir, "files");

                const workflow = await readFile(
                    path.join(filesDir, "_github", "workflows", "build.yml"),
                    "utf8",
                );
                expect(workflow).toContain("run: bar");

                const settings = await readJsonFile(
                    path.join(filesDir, "_config", "settings.json"),
                );
                expect(settings).toEqual({ foo: "updated value" });

                const codeowners = await readFile(
                    path.join(filesDir, "_github", "CODEOWNERS"),
                    "utf8",
                );
                expect(codeowners).toBe("* @example\n");

                await expect(
                    fs.stat(path.join(filesDir, ".github")),
                ).rejects.toThrow("ENOENT");
            },
        );
    });
});

describe("replaceInFile() with deprecated files/ prefix", () => {
    const fixtureName = "replace-in-file-legacy-path-template";

    it("should resolve path relative to the template build directory", async () => {
        expect.assertions(2);
        await withFixture(fixtureName, async (fixture) => {
            const { output } = await prepare(fixture, targetDir);
            const filesDir = path.join(targetDir, "files");
            const content = await readFile(
                path.join(filesDir, "legacy.txt"),
                "utf8",
            );
            expect(content.trimEnd()).toBe("legacy bar");
            expect(output).toContain(
                'replaceInFile("files/legacy.txt"): paths prefixed with "files/" are deprecated',
            );
        });
    });

    it("should map dot-folders to their stored name", async () => {
        expect.assertions(2);
        await withFixture(fixtureName, async (fixture) => {
            const { output } = await prepare(fixture, targetDir);
            const filesDir = path.join(targetDir, "files");
            const content = await readFile(
                path.join(filesDir, "_github", "workflows", "build.yml"),
                "utf8",
            );
            expect(content).toContain("run: bar");
            expect(output).toContain(
                'replaceInFile("files/.github/workflows/build.yml"): paths prefixed with "files/" are deprecated',
            );
        });
    });

    it("should prefer application file and warn when both exist", async () => {
        expect.assertions(3);
        await withFixture(fixtureName, async (fixture) => {
            const { output } = await prepare(fixture, targetDir);
            const filesDir = path.join(targetDir, "files");
            const application = await readFile(
                path.join(filesDir, "files", "collision.txt"),
                "utf8",
            );
            const legacy = await readFile(
                path.join(filesDir, "collision.txt"),
                "utf8",
            );
            expect(application.trimEnd()).toBe("application bar");
            expect(legacy.trimEnd()).toBe("stored foo");
            expect(output).toContain(
                'replaceInFile("files/collision.txt"): path is resolved relative to the application root, but paths prefixed with "files/" are deprecated and previously referred to "collision.txt"',
            );
        });
    });
});

describe("build script", () => {
    it("should handle build script with default export", async () => {
        expect.assertions(1);
        await withFixture("with-default-build-script", async (fixture) => {
            await prepare(fixture, targetDir);
            const filePath = path.join(targetDir, "files", "foo.txt");
            const content = await fs.readFile(filePath, "utf8");
            expect(content).toBe("generated file");
        });
    });

    it("should handle build script with named export", async () => {
        expect.assertions(1);
        await withFixture("with-named-build-script", async (fixture) => {
            await prepare(fixture, targetDir);
            const filePath = path.join(targetDir, "files", "foo.txt");
            const content = await fs.readFile(filePath, "utf8");
            expect(content).toBe("generated file");
        });
    });
});

describe("hooks", () => {
    it("should store install hook in template package", async () => {
        expect.assertions(2);
        const template = path.join(fixtureDir, "with-install-hook@1.0.0");
        await prepare(template, targetDir);
        expect(await printTree(targetDir)).toMatchInlineSnapshot(`
          "(root)
              ├── files
              │   └── package.json
              ├── hooks
              │   └── install.mjs
              ├── index.js
              └── package.json"
        `);
        const scriptPath = path.join(targetDir, "hooks", "install.mjs");
        const content = await fs.readFile(scriptPath, "utf8");
        expect(content).toMatchInlineSnapshot(`
          "

          export default async (context                )                => {
              await context.writeFile("install.txt", "install script at v1.0.0");
              context.setMessage("custom instruction from v1.0.0");
          };
          "
        `);
    });
});

describe("parameters", () => {
    it("should be saved to template package.json", async () => {
        expect.assertions(1);
        const template = path.join(fixtureDir, "with-parameters@1.0.0");
        await prepare(template, targetDir);
        const packageJson = await readJsonFile<TemplatePackageJson>(
            path.join(targetDir, "package.json"),
        );
        expect(packageJson.cloneman.parameters).toEqual([
            {
                key: "repository",
                description: "Repository url",
                help: "This should be a valid URL to a Git repository",
                pattern: "git[+]https://.+",
                required: true,
            },
            {
                key: "description",
                description: "Project description",
                help: null,
                required: false,
                defaultValue: "Awesome project",
            },
        ]);
    });
});

describe("missing files in build", () => {
    it("should throw error if build script tries to copy non-existing files", async () => {
        expect.assertions(1);
        await expect(prepare(templateMissingFiles, targetDir)).rejects.toThrow(
            /Managed file\(s\) is missing from template/,
        );
    });

    it("should throw error if a partially managed file is also managed", async () => {
        expect.assertions(1);
        await withFixture(
            "partially-managed-file-also-managed",
            async (fixture) => {
                await expect(prepare(fixture, targetDir)).rejects.toThrow(
                    /partially managed file "\.gitignore" is also listed in managedFiles/i,
                );
            },
        );
    });

    it("should throw error if a partially managed file has invalid markers", async () => {
        expect.assertions(1);
        await withFixture(
            "partially-managed-file-invalid-markers",
            async (fixture) => {
                await expect(prepare(fixture, targetDir)).rejects.toThrow(
                    /partially managed file "\.gitignore" does not contain valid matching markers/i,
                );
            },
        );
    });

    it("should throw error if a partially managed file has duplicate markers", async () => {
        expect.assertions(1);
        await withFixture(
            "partially-managed-file-duplicate-markers",
            async (fixture) => {
                await expect(prepare(fixture, targetDir)).rejects.toThrow(
                    /partially managed file "\.gitignore" does not contain valid matching markers/i,
                );
            },
        );
    });

    it("should throw error if a partially managed file is missing", async () => {
        expect.assertions(1);
        await withFixture("partially-managed-file-missing", async (fixture) => {
            await expect(prepare(fixture, targetDir)).rejects.toThrow(
                /Managed file\(s\) is missing from template/,
            );
        });
    });
});
