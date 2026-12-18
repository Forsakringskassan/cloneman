# BuildContext interface

The `context` parameter for build scripts in `.cloneman/build.mts`.

```ts
interface BuildContext {
    readonly logger: Console;
    readonly name: string;
    readonly targetDir: string;
    readonly templateDir: string;
    readonly version: string;
    buildTemplate(
        this: void,
        name: string,
        config?: TemplateConfig,
    ): Promise<BuildTemplateResult>;
    buildTemplate(
        this: void,
        name: string,
        config: NormalizedTemplateConfig,
    ): Promise<BuildTemplateResult>;
}
```

## logger property

A console instance to use for logging.

> [!CAUTION]
> Do not write directly to stdout or stderr.

**Value**

```js
logger: Console;
```

**Example:**

```ts
context.logger.info("Building template");
```

## name property

The template package name, from the `name` field in the template's `package.json`.

The value is read from disk each time the build hook runs.

**Value**

```js
name: string;
```

**Example:**

```ts
const template = await context.buildTemplate(context.name);
```

## targetDir property

The output directory where files are written.

**Value**

```js
targetDir: string;
```

**Example:**

```ts
context.logger.info(context.targetDir);
```

## templateDir property

The template directory, typically the root of the template repository.

**Value**

```js
templateDir: string;
```

**Example:**

```ts
context.logger.info(context.templateDir);
```

## version property

The template package version, from the `version` field in the template's `package.json`.

The value is read from disk each time the build hook runs.
Use it instead of importing `package.json` in the build script.
A module import is cached, so it can have a stale value.
For example, semantic-release bumps the version between two calls to `prepare()` in the same process.

**Value**

```js
version: string;
```

**Example:**

```ts
const template = await context.buildTemplate(context.name);
await template.writeFile("VERSION", context.version);
```

## buildTemplate method

Builds a cloneman template.

**Syntax**

```js
buildTemplate(name, [config]);
```

**Parameters**

: `name: string`
The name to publish this package as.

: `config: TemplateConfig` (optional)
Template configuration.

: `config: NormalizedTemplateConfig`
A normalized template configuration.

**Return value**

A promise resolved with the built template result as [`BuildTemplateResult`](./build-template-result.md).

**Example:**

```ts
const template = await context.buildTemplate("my-template");
await template.writeFile("README.md", "# My template");
```
