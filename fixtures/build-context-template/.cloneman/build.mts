import { type BuildContext } from "cloneman";

export default async ({
    buildTemplate,
    name,
    version,
}: BuildContext): Promise<void> => {
    const template = await buildTemplate(name);
    await template.writeFile("version.txt", `${name}@${version}`);
};
