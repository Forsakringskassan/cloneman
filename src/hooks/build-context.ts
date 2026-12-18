import { type Console } from "node:console";
import { type NormalizedTemplateConfig, type TemplateConfig } from "../config";
import { type BuildTemplateResult } from "../template";

/**
 * The `context` parameter for the build scripts in `.cloneman/build.mts`.
 *
 * @public
 * @since v1.9.0
 */
export interface BuildContext {
    /**
     * Builds a cloneman template.
     *
     * @param name - The name to publish this package as.
     * @param config - Template configuration.
     */
    buildTemplate(
        this: void,
        name: string,
        config?: TemplateConfig,
    ): Promise<BuildTemplateResult>;

    /**
     * Builds a cloneman template.
     *
     * @param name - The name to publish this package as.
     * @param config - A normalized template configuration.
     */
    buildTemplate(
        this: void,
        name: string,
        config: NormalizedTemplateConfig,
    ): Promise<BuildTemplateResult>;

    /**
     * A console instance to be used for logging (do not log directly on stdout
     * or stderr).
     */
    readonly logger: Console;

    /**
     * The template package name, as given by the `name` field in the
     * template's `package.json`.
     *
     * The value is read from disk each time the build hook runs. Use it
     * instead of importing `package.json` in the build script: a module
     * import is cached and can contain a stale value.
     *
     * @since %version%
     */
    readonly name: string;

    /**
     * The template package version, as given by the `version` field in the
     * template's `package.json`.
     *
     * The value is read from disk each time the build hook runs. Use it
     * instead of importing `package.json` in the build script: a module
     * import is cached and can contain a stale value, for example when
     * semantic-release bumps the version between two calls to `prepare()` in
     * the same process.
     *
     * @since %version%
     */
    readonly version: string;

    /**
     * The output directory where files will be written.
     */
    readonly targetDir: string;

    /**
     * The template directory, typically the root directory of the template
     * repository.
     */
    readonly templateDir: string;
}
