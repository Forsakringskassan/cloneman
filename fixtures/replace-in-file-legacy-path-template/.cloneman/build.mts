import { type BuildContext } from "cloneman";
import pkg from "../package.json" with { type: "json" };

export default async ({ buildTemplate }: BuildContext): Promise<void> => {
    const template = await buildTemplate(pkg.name);

    await template.replaceInFile("files/legacy.txt", /foo/g, "bar");
    await template.replaceInFile(
        "files/.github/workflows/build.yml",
        /foo/g,
        "bar",
    );
    await template.replaceInFile("files/collision.txt", /foo/g, "bar");
};
