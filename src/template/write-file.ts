import fs from "node:fs/promises";
import path from "node:path";
import { resolveTemplateFilePath } from "./utils/resolve-template-file-path";

export interface WriteFileContext {
    readonly filesDir: string;
}

/**
 * @internal
 */
export async function writeFile(
    context: WriteFileContext,
    filePath: string,
    content: string,
): Promise<void> {
    const dst = resolveTemplateFilePath(context.filesDir, filePath);
    await fs.mkdir(path.dirname(dst), { recursive: true });
    await fs.writeFile(dst, content);
}
