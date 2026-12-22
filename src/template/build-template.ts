import fs from "node:fs/promises";
import path from "node:path";
import {
    type NormalizedTemplateConfig,
    type TemplateConfig,
    normalizeTemplateConfig,
} from "../config";
import {
    ManagedFileMissingError,
    ParameterDuplicateKeyError,
    ParameterInvalidKeyError,
} from "../errors";
import { type Parameter } from "../types";
import {
    type PackageJson,
    assertPartiallyManagedFiles,
    findPackageJson,
    readJsonFile,
    replaceInFile,
    writeJsonFile,
} from "../utils";
import { installHook } from "./install-hook";
import { updateJson } from "./update-json";
import {
    copyFiles,
    createclonemanPackageJson,
    prepareTemplatePackageJson,
    resolveTemplateFilePath,
    updateRenovateConfig,
} from "./utils";
import { formatWithPrettier } from "./utils/format-with-prettier";
import { writeFile } from "./write-file";

/**
 * @public
 * @since v1.2.0
 */
export interface BuildTemplateResult {
    /**
     * Declares a parameter that this template requires from the user.
     *
     * Parameters are collected at `create`/`update` time (interactively or via
     * `--param key=value`).
     *
     * Parameters must not be used for sensitive information such as API keys,
     * passwords, etc. Parameters are persisted in plain-text in the
     * application.
     *
     * @example
     * ```ts
     * template.addParameter("foo", {
     *     description: "What should foo be set to",
     *     required: true,
     * });
     * ```
     *
     * @public
     * @since v1.17.0
     * @see https://github.com/Forsakringskassan/cloneman/blob/main/docs/templates.md#addparameter
     * @param key - Parameter key (used when retrieving parameter in other hooks). Key must be `[a-z0-9-]+`..
     * @param definition - The parameter definition.
     */
    addParameter(
        key: string,
        definition?: Partial<Omit<Parameter, "key">>,
    ): void;

    /**
     * Replaces content in file. Each occurrence of `pattern` is replaced by
     * `replacement`.
     *
     * When passing in a regular expression as pattern, make sure to use the
     * global flag `/g` if you intend to replace multiple matches. Default is to
     * replace the first occurrence only.
     *
     * Replacement occurs line-by-line.
     *
     * Since v1.24.0, the `replacement` parameter can be a function which in
     * addition to the matched `pattern` also receives each regular expression
     * capture group.
     *
     * @public
     * @since v1.20.0
     * @param filePath - Path relative to application root.
     * @param pattern - Pattern to replace in file.
     * @param replacement - Value to replace pattern with.
     * @returns A promise resolved when the updated file has been written.
     */
    replaceInFile(
        filePath: string,
        pattern: string | RegExp,
        replacement: string | ((match: string, ...args: string[]) => string),
    ): Promise<void>;

    /**
     * Replaces content in file. For each line matching `matcher`, each
     * occurrence of `pattern` is replaced by `replacement`.
     *
     * When passing in a regular expression as pattern make sure to use the
     * global flag `/g`.
     *
     * Replacement occurs line-by-line.
     *
     * Since v1.24.0, the `replacement` parameter can be a function which in
     * addition to the matched `pattern` also receives each regular expression
     * capture group.
     *
     * @public
     * @since v1.20.0
     * @param filePath - Path relative to application root.
     * @param matcher - RegExp to match a specific line to perform replacements on.
     * @param pattern - Pattern to replace in file.
     * @param replacement - Value to replace pattern with.
     * @returns A promise resolved when the updated file has been written.
     */
    replaceInFile(
        filePath: string,
        matcher: RegExp,
        pattern: string | RegExp,
        replacement: string | ((match: string, ...args: string[]) => string),
    ): Promise<void>;

    /**
     * Updates the content of the JSON file at given path with given content.
     *
     * - Objects are updated recursively, keys set to `undefined` are removed
     *   from the target object.
     * - Arrays are always replaced.
     *
     * Indentation and trailing newline is preserved if present.
     *
     * @public
     * @since v1.5.0
     * @param filePath - Path relative to application root.
     * @param content - Content to add to the existing JSON.
     * @returns A promise resolved when the updated file has been written.
     */
    updateJson(this: void, filePath: string, content: unknown): Promise<void>;

    /**
     * Updates `ignoreDeps` and `enabledManagers` in `renovate.json`, so that Renovate
     * ignores dependencies both from NPM and Github Actions.
     *
     * @public
     * @since v1.33.0
     * @returns A promise resolved when "renovate.json" has been updated.
     */
    updateRenovateConfig(): Promise<void>;

    /**
     * Append template specific dependencies to the "ignoreDeps" array in the template's "renovate.json".
     *
     * @deprecated Use {@link BuildTemplateResult.updateRenovateConfig} instead.
     */
    renovateIgnoreDependencies(): Promise<void>;

    /**
     * List of files included in the template
     */
    readonly files: string[];

    /**
     * Writes a file to the template's file directory.
     *
     * @public
     * @since v1.8.0
     * @param filePath - Path relative to application root.
     * @param content - Content to write to the file.
     * @returns A promise resolved when the file has been written.
     */
    writeFile(filePath: string, content: string): Promise<void>;
}

/**
 * Builds a cloneman template.
 *
 * @internal
 */
export async function buildTemplate(options: {
    logger: Console;
    name: string;
    templateDir: string;
    targetDir: string;
    config: TemplateConfig | NormalizedTemplateConfig;
    parameters: Parameter[];
}): Promise<BuildTemplateResult> {
    const { logger, name, templateDir, targetDir, config, parameters } =
        options;
    const pkgJsonPath = path.join(templateDir, "package.json");
    const pkg = await readJsonFile<PackageJson>(pkgJsonPath);

    logger.group(`Assembling cloneman template "${name}@${pkg.version}"`);

    const filesDir = path.join(targetDir, "files");
    await prepareFolders(targetDir, filesDir);

    const templateConfig = normalizeTemplateConfig(config);
    const {
        managedFiles,
        ignoredFiles: templateIgnoredFiles,
        removeFiles,
        ignoredDependencies: templateIgnoredDependencies,
        uninstallDependencies,
        partiallyManagedFiles,
    } = templateConfig;

    const ignoredFiles = [
        ...templateIgnoredFiles,
        "package.json",
        ".cloneman/**",
    ];

    const files = await copyFiles(logger, templateDir, filesDir, ignoredFiles);
    const effectiveManagedFiles = files.filter((it) => {
        return managedFiles.some((pattern) => path.matchesGlob(it, pattern));
    });

    /* verify each pattern in managedFiles matches one or more files */
    for (const pattern of managedFiles) {
        if (files.every((it) => !path.matchesGlob(it, pattern))) {
            throw new ManagedFileMissingError({
                templateName: name,
                file: pattern,
            });
        }
    }

    await assertPartiallyManagedFiles({
        files,
        managedFiles,
        partiallyManagedFiles,
        templateName: name,
        filesDir,
    });

    const hooksDir = path.join(templateDir, ".cloneman");
    await installHook("install", { targetDir, hooksDir });

    const clonemanPackageJson = await createclonemanPackageJson(
        path.join(targetDir, "package.json"),
        {
            name,
            version: pkg.version,
            description: pkg.description,
            keywords: pkg.keywords,
            homepage: pkg.homepage,
            bugs: pkg.bugs,
            repository: pkg.repository,
            license: pkg.license,
            author: pkg.author,
            boilerplateFiles: files.toSorted((a, b) => a.localeCompare(b)),
            removeFiles,
            uninstallDependencies,
            ignoredDependencies: templateIgnoredDependencies,
            managedFiles: effectiveManagedFiles.toSorted((a, b) => {
                return a.localeCompare(b);
            }),
            partiallyManagedFiles,
        },
    );

    const massagedTemplatePackageJson = prepareTemplatePackageJson(
        clonemanPackageJson,
        pkg,
    );

    await writeJsonFile(
        path.join(filesDir, "package.json"),
        massagedTemplatePackageJson,
        {
            indent: 2,
            trailer: "\n",
        },
    );

    logger.groupEnd();

    return {
        addParameter(key, definition) {
            if (!/^[\da-z-]+$/.test(key)) {
                throw new ParameterInvalidKeyError({ key });
            }
            if (parameters.some((it) => it.key === key)) {
                throw new ParameterDuplicateKeyError({ key });
            }
            parameters.push({
                key,
                description: "",
                help: null,
                required: false,
                ...definition,
            });
        },
        async replaceInFile(
            filePath: string,
            ...args:
                | [
                      pattern: string | RegExp,
                      replacement:
                          | string
                          | ((match: string, ...args: string[]) => string),
                  ]
                | [
                      matcher: RegExp,
                      pattern: string | RegExp,
                      replacement:
                          | string
                          | ((match: string, ...args: string[]) => string),
                  ]
        ) {
            const [match, pattern, replacement] =
                args.length === 3 ? args : [undefined, ...args];
            const resolvedPath = await resolveReplaceInFilePath(
                logger,
                targetDir,
                filesDir,
                filePath,
            );
            return replaceInFile(resolvedPath, {
                match,
                pattern,
                replacement,
            });
        },
        updateJson: updateJson.bind(undefined, { filesDir }),
        updateRenovateConfig() {
            return writeRenovateConfig(
                massagedTemplatePackageJson,
                clonemanPackageJson.name,
                templateConfig,
                filesDir,
                managedFiles,
            );
        },
        renovateIgnoreDependencies() {
            return writeRenovateConfig(
                massagedTemplatePackageJson,
                clonemanPackageJson.name,
                templateConfig,
                filesDir,
                managedFiles,
            );
        },
        writeFile: writeFile.bind(undefined, { filesDir }),
        files,
    };
}

/**
 * Resolves the path for `replaceInFile`. Paths are relative to the application
 * root but older versions resolved them relative to the build target directory,
 * so callers had to pass `files/...`. That form still works but is deprecated.
 */
async function resolveReplaceInFilePath(
    logger: Console,
    targetDir: string,
    filesDir: string,
    filePath: string,
): Promise<string> {
    const resolved = resolveTemplateFilePath(filesDir, filePath);
    const legacy = resolveTemplateFilePath(targetDir, filePath);
    const isLegacyPath = path
        .normalize(filePath)
        .startsWith(`files${path.sep}`);
    const resolvedExists = await exists(resolved);
    const legacyExists = isLegacyPath && (await exists(legacy));
    const suggested = path.relative("files", filePath);

    if (resolvedExists) {
        /* the application has a file at this path, but so does the template
         * via the deprecated `files/` prefix: the application file wins but
         * older versions would have used the other one */
        if (legacyExists) {
            logger.warn(
                `replaceInFile("${filePath}"): path is resolved relative to the application root, but paths prefixed with "files/" are deprecated and previously referred to "${suggested}". Use "${suggested}" if that is the intended file.`,
            );
        }
        return resolved;
    }

    if (legacyExists) {
        logger.warn(
            `replaceInFile("${filePath}"): paths prefixed with "files/" are deprecated, use a path relative to the application root instead (e.g. "${suggested}").`,
        );
        return legacy;
    }

    return resolved;
}

async function exists(filePath: string): Promise<boolean> {
    try {
        await fs.access(filePath);
        return true;
    } catch {
        return false;
    }
}

async function prepareFolders(
    targetDir: string,
    filesDir: string,
): Promise<void> {
    await fs.rm(targetDir, { recursive: true, force: true });
    await fs.mkdir(filesDir, { recursive: true });
}

async function writeRenovateConfig(
    rootPackageJson: PackageJson,
    templatePackageName: string,
    templateConfig: TemplateConfig,
    filesDir: string,
    managedFiles: string[],
): Promise<void> {
    if (!managedFiles.includes("renovate.json")) {
        return;
    }

    const renovateFilePath = path.join(filesDir, "renovate.json");

    const renovateConfig =
        await readJsonFile<Record<string, unknown>>(renovateFilePath);

    const nestedPackageJsons = await findPackageJson(filesDir);
    const nestedPackagesContent = nestedPackageJsons.map(
        (it) => it.packageJson,
    );
    const newConfig = updateRenovateConfig(
        renovateConfig,
        [rootPackageJson, ...nestedPackagesContent],
        templatePackageName,
        templateConfig,
    );
    await writeJsonFile(renovateFilePath, newConfig, {
        indent: 4,
        trailer: "\n",
    });

    await formatWithPrettier(renovateFilePath);
}
