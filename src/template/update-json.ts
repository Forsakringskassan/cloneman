import { updateJsonFile } from "../utils";
import { resolveTemplateFilePath } from "./utils/resolve-template-file-path";

export interface UpdateJsonContext {
    readonly filesDir: string;
}

/**
 * @internal
 */
export function updateJson(
    context: UpdateJsonContext,
    filePath: string,
    content: object,
): Promise<void> {
    const { filesDir } = context;
    return updateJsonFile(resolveTemplateFilePath(filesDir, filePath), content);
}
