import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { entries } from "tar";
import { type TemplatePackageJson } from "./package-json";

/**
 * Read `package.json` from a local `.tgz` tarball in memory.
 *
 * @internal
 * @param tarballPath - Path to the `.tgz` file.
 */
export async function readPackageJsonFromTarball(
    tarballPath: string,
): Promise<TemplatePackageJson> {
    if (!existsSync(tarballPath)) {
        throw new Error(`Tarball not found at path "${tarballPath}"`);
    }

    const tarball = await readFile(tarballPath);
    for await (const entry of entries(tarball)) {
        if (entry.path === "package/package.json") {
            return JSON.parse(await entry.text()) as TemplatePackageJson;
        }
    }

    throw new Error(`Could not find package.json in tarball "${tarballPath}"`);
}
