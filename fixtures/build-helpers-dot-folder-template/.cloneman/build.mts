import { type BuildContext } from "cloneman";
import pkg from "../package.json" with { type: "json" };

export default async ({ buildTemplate }: BuildContext): Promise<void> => {
    const template = await buildTemplate(pkg.name, {
        managedFiles: [".github/workflows/build.yml"],
    });

    await template.replaceInFile(".github/workflows/build.yml", /foo/g, "bar");
    await template.replaceInFile("files/legacy.txt", /foo/g, "bar");
    await template.updateJson(".config/settings.json", {
        foo: "updated value",
    });
    await template.writeFile(".github/CODEOWNERS", "* @example\n");
};
