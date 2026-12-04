import { entries } from "tar";
import { type PackageJson, type TemplatePackageJson } from "./package-json";

/**
 * The contents extracted from a cloneman template tarball.
 *
 * @internal
 */
export interface TarballContents {
    /** The parsed `package.json` from the tarball. */
    tarballPackageJson: TemplatePackageJson;
    /** The parsed `files/package.json` from the tarball (the template for consumer projects). */
    tmplPackageJson: PackageJson;

    /** Map of tarball entry paths (e.g. `package/files/managed.txt`) to their file contents. */
    files: Map<string, Buffer>;
}

/**
 * Parses a cloneman template tarball in-memory, extracting the `package.json`
 * and all files under `package/files/`.
 *
 * @internal
 * @param buffer - The raw tarball contents.
 * @returns The parsed package.json and a map of file paths to their contents.
 */
export async function parseTarball(buffer: Buffer): Promise<TarballContents> {
    const files = new Map<string, Buffer>();
    let tarballPackageJson: TemplatePackageJson | undefined;
    let tmplPackageJson: PackageJson | undefined;

    for await (const entry of entries(buffer)) {
        const body = Buffer.from(await entry.bytes());
        files.set(entry.path, body);
        if (entry.path === "package/package.json") {
            const text = body.toString("utf8");
            tarballPackageJson = JSON.parse(text) as TemplatePackageJson;
        } else if (entry.path === "package/files/package.json") {
            const text = body.toString("utf8");
            tmplPackageJson = JSON.parse(text) as PackageJson;
        }
    }

    if (!tarballPackageJson) {
        throw new Error("Could not find package.json in tarball");
    }

    if (!tmplPackageJson) {
        throw new Error("Could not find files/package.json in tarball");
    }

    console.log({ tarballPackageJson, tmplPackageJson, files });

    return { tarballPackageJson, tmplPackageJson, files };
}
