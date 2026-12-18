import { writeFile as nodeWriteFile } from "node:fs/promises";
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
    await nodeWriteFile(
        resolveTemplateFilePath(context.filesDir, filePath),
        content,
    );
}
