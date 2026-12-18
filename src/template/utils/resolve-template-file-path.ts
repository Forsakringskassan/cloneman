import path from "node:path";
import { getStoredFileName } from "./get-stored-file-name";

/**
 * Resolves a path as it appears in the application (e.g.
 * `.github/workflows/build.yml`) to the path where the file is stored in the
 * built template (e.g. `<filesDir>/_github/workflows/build.yml`).
 *
 * @internal
 * @param filesDir - The template files directory.
 * @param filePath - Path relative to the application root.
 * @returns The absolute path to the stored file.
 */
export function resolveTemplateFilePath(
    filesDir: string,
    filePath: string,
): string {
    /* only treat backslash as a separator on platforms where it is one, on
     * POSIX it is a valid filename character */
    const separated = filePath.split(path.sep).join("/");
    const normalized = path.posix.normalize(separated);
    return path.join(filesDir, getStoredFileName(normalized));
}
