import path from "node:path";
import isCI from "is-ci";
import {
    InvalidClonemanFieldError,
    MissingClonemanFieldError,
    TemplateDependencyMissingError,
    TemplateVersionMismatchError,
} from "./errors";
import {
    type ApplicationPackageJson,
    getBranchName,
    isClientMetadata,
    isRenovateBranch,
    readJsonFile,
} from "./utils";

/**
 * @internal
 * @returns `true` if the application is up-to-date.
 */
export async function verify(options: {
    /** The path to the user's application. */
    applicationPath: string;
}): Promise<void> {
    const { applicationPath } = options;
    const filePath = path.join(applicationPath, "package.json");
    const pkg = await readJsonFile<ApplicationPackageJson>(filePath);
    const { cloneman, devDependencies = {} } = pkg;

    if (cloneman === undefined) {
        throw new MissingClonemanFieldError();
    }
    if (!isClientMetadata(cloneman)) {
        throw new InvalidClonemanFieldError(cloneman);
    }

    const dependencyVersion = devDependencies[cloneman.template];
    const templateVersion = cloneman.version;
    const templateName = cloneman.template;

    if (!dependencyVersion) {
        throw new TemplateDependencyMissingError({
            templateName,
            templateVersion,
        });
    }

    /* eslint-disable-next-line unicorn/prefer-early-return -- Technical Debt */
    if (dependencyVersion !== templateVersion) {
        const branchName = await getBranchName(applicationPath);
        const error = new TemplateVersionMismatchError({
            templateName,
            templateVersion,
            dependencyVersion,
            branchName,
            isRenovateBranch: isRenovateBranch(branchName),
        });

        if (isCI) {
            throw error;
        }

        /* eslint-disable-next-line no-console -- expected to log */
        console.error(error.prettyMessage());
    }
}
