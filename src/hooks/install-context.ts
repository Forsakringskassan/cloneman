import { type Console } from "node:console";
import { type PackageJson } from "../utils";

/**
 * Options for renaming a file.
 *
 * @public
 */
export interface RenameFileOptions {
    /**
     * Suppress errors if the rename fails.
     *
     * @example
     *
     * ```ts
     * await context.renameFile("missing.txt", "new-name.txt", {
     *     graceful: true,
     * });
     * ```
     */
    graceful?: boolean;
}

/**
 * Options for replacing content in a file.
 *
 * @public
 */
export interface ReplaceInFileOptions {
    /**
     * Suppress errors if the file does not exist.
     *
     * @example
     *
     * ```ts
     * await context.replaceInFile("missing.txt", "foo", "bar", {
     *     graceful: true,
     * });
     * ```
     */
    graceful?: boolean;
}

/**
 * Options for ensuring a file exists.
 *
 * @public
 */
export interface EnsureFileOptions {
    /**
     * Content written to the file if it is created.
     * Existing files are never modified.
     *
     * @example
     *
     * ```ts
     * await context.ensureFile("config/local.json", { content: "{}" });
     * ```
     */
    content?: string;
}

/**
 * @public
 * @since v1.12.0
 */
export interface InstallContext {
    /**
     * Path to the application being created/updated
     */
    readonly targetDir: string;

    /**
     * Path to the application being created/updated, relative to cwd.
     */
    readonly relativeTargetDir: string;

    /**
     * A console instance to be used for logging (do not log directly on stdout
     * or stderr).
     */
    readonly logger: Console;

    /**
     * The command being issued by the user.
     */
    readonly command: "create" | "update";

    /**
     * Template version.
     *
     * When this is a newly created application (`npx cloneman create`) the
     * `oldVersion` field is `null`.
     *
     * @public
     * @since v1.13.0
     */
    readonly version: {
        readonly oldVersion: string | null;
        readonly newVersion: string;
    };

    /**
     * Create a file if it does not exist.
     *
     * The file is empty unless `content` is given in the options.
     *
     * Missing parent directories are created recursively.
     * Existing files are left unchanged.
     *
     * @public
     * @since v1.29.0
     * @param filePath - Path relative to application root.
     * @param options - Optional {@link EnsureFileOptions}.
     * @returns A promise resolved when the file exists.
     *
     * @example
     *
     * ```ts
     * await context.ensureFile("config/local.json");
     * ```
     */
    ensureFile(filePath: string, options?: EnsureFileOptions): Promise<void>;

    /**
     * Get the application name, e.g. the `name` field in `package.json`.
     *
     * @public
     * @since v1.13.0
     * @param options - Optional options:
     *   - `unscoped` - When `true`, the returned name is the package name without the scope. Default `false`.
     * @returns The application name.
     */
    getApplicationName(options?: { unscoped?: boolean }): string;

    /**
     * Returns a slug derived from the application name.
     *
     * - `foo` becomes `foo`
     * - `@scope/foo` becomes `scope--foo`.
     * - name is lowercased
     * - all non-alphanumeric characters except for hyphens and underscores are removed.
     *
     * @public
     * @since v1.13.0
     * @returns Application slug.
     */
    getApplicationSlug(): string;

    /**
     * Returns a CSS class selector derived from the application name.
     *
     * - `foo` becomes `.foo`
     * - `@scope/foo` becomes `.scope--foo`.
     * - name is lowercased
     * - all non-alphanumeric characters except for hyphens and underscores are removed.
     *
     * @public
     * @since v1.13.0
     * @returns Application CSS selector.
     */
    getApplicationSelector(): string;

    /**
     * Read file content.
     *
     * @public
     * @since v1.12.0
     * @param filePath - Path relative to application root.
     * @returns A promise resolved with the file content.
     *
     * @example
     *
     * ```ts
     * const content = await context.readFile("example.txt");
     * ```
     */
    readFile(filePath: string): Promise<string>;

    /**
     * Read and parse a JSON file.
     *
     * @public
     * @since v1.12.0
     * @param filePath - Path relative to application root.
     * @returns A promise resolved with the parsed file content.
     *
     * @example
     *
     * ```ts
     * const content = await context.readJsonFile("example.json");
     * ```
     */
    readJsonFile(filePath: "package.json"): Promise<PackageJson>;

    /**
     * Read and parse a JSON file.
     *
     * @public
     * @since v1.12.0
     * @param filePath - Path relative to application root.
     * @returns A promise resolved with the parsed file content.
     *
     * @example
     *
     * ```ts
     * const content = await context.readJsonFile("example.json");
     * ```
     */
    readJsonFile<T = unknown>(filePath: string): Promise<T>;

    /**
     * Renames the extension of each file matching a glob.
     * Directories are ignored and a glob with no matches does nothing.
     * Existing destination files may be overwritten.
     *
     * @public
     * @param pattern - Glob relative to the application root.
     * @param extension - New extension, including the leading dot.
     * @returns A promise resolved when all matching files have been renamed.
     *
     * @example
     *
     * ```ts
     * await context.renameExtension("src/*.mts", ".ts");
     * ```
     */
    renameExtension(pattern: string, extension: string): Promise<void>;

    /**
     * Renames a file in the application.
     *
     * @public
     * @since v1.28.0
     * @param oldPath - Path of the existing file, relative to application root.
     * @param newPath - New path, relative to application root.
     * @param options - Optional {@link RenameFileOptions}.
     *
     * @returns A promise resolved when the file has been renamed.
     */
    renameFile(
        oldPath: string,
        newPath: string,
        options?: RenameFileOptions,
    ): Promise<void>;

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
     * @since v1.16.0
     * @param filePath - Path relative to application root.
     * @param pattern - Pattern to replace in file.
     * @param replacement - Value to replace pattern with.
     * @param options - Optional {@link ReplaceInFileOptions}.
     * @returns A promise resolved when the updated file has been written.
     */
    replaceInFile(
        filePath: string,
        pattern: string | RegExp,
        replacement: string | ((match: string, ...args: string[]) => string),
        options?: ReplaceInFileOptions,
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
     * @since v1.16.0
     * @param filePath - Path relative to application root.
     * @param matcher - RegExp to match a specific line to perform replacements on.
     * @param pattern - Pattern to replace in file.
     * @param replacement - Value to replace pattern with.
     * @param options - Optional {@link ReplaceInFileOptions}.
     * @returns A promise resolved when the updated file has been written.
     */
    replaceInFile(
        filePath: string,
        matcher: RegExp,
        pattern: string | RegExp,
        replacement: string | ((match: string, ...args: string[]) => string),
        options?: ReplaceInFileOptions,
    ): Promise<void>;

    /**
     * Write content to file.
     *
     * @public
     * @since v1.12.0
     * @param filePath - Path relative to application root.
     * @param content - File content to write.
     * @returns A promise resolved when the file has been written.
     *
     * @example
     *
     * ```ts
     * await context.writeFile("example.txt", "lorem ipsum");
     * ```
     */
    writeFile(filePath: string, content: string): Promise<void>;

    /**
     * Serialize JSON and write to file.
     *
     * If the file exists, the existing indentation and trailing newline are
     * preserved when writing the new file. If the file does not exist, it is
     * written without a trailing newline.
     *
     * @public
     * @since v1.12.0
     * @param filePath - Path relative to application root.
     * @param content - File content to write.
     * @returns A promise resolved when the file has been written.
     *
     * @example
     *
     * ```ts
     * await context.writeJsonFile("example.json", {
     *   foo: "lorem ipsum"
     * });
     * ```
     */
    writeJsonFile(filePath: string, content: unknown): Promise<void>;

    /**
     * Updates the content of the JSON file at given path with given content.
     *
     * - Objects are updated recursively, keys set to `undefined` are removed
     *   from the target object.
     * - Arrays are always replaced.
     *
     * Trailing newline is preserved if present.
     *
     * @public
     * @since v1.12.0
     * @param filePath - Path relative to the application root.
     * @param content - Content to add to the existing JSON.
     * @returns A promise resolved when the updated file has been written.
     *
     * @example
     *
     * ```ts
     * await context.updateJsonFile("example.json", {
     *   foo: "lorem ipsum"
     * });
     * ```
     */
    updateJsonFile(filePath: string, content: object): Promise<void>;

    /**
     * Override the default message shown to the user after successfully
     * creating/updating the application.
     *
     * @example
     *
     * ```ts
     * context.setMessage("lorem ipsum");
     * ```
     *
     * @public
     * @since v1.15.0
     * @param text - Text to show. When passing in an array it is joined by `delimiter`.
     * @param delimiter - Optional delimiter to use for arrays, default `\n`.
     */
    setMessage(text: string | string[], delimiter?: string): void;

    /**
     * Get a parameter value by key.
     *
     * Parameters are declared by the template using `addParameter()` in the
     * build hook and collected from the user before the install hook runs.
     *
     * Throws an error if the parameter key was not declared by the template.
     *
     * @public
     * @since v1.17.0
     * @param key - The parameter key as declared with `addParameter()` in the build hook.
     * @returns The parameter value.
     */
    getParameter(key: string): string;
}
