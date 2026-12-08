import { describe, expect, it } from "vitest";
import { type TemplateConfig } from "../../config";
import { type PackageJson } from "../../utils";
import {
    type RenovateJson,
    updateRenovateConfig,
} from "./update-renovate-config";

describe("updateRenovateConfig", () => {
    it("should append dependency names except package name", () => {
        expect.hasAssertions();

        const renovateConfig: RenovateJson = {};
        const pkg: PackageJson = {
            name: "${name}",
            version: "1.0.0",
            dependencies: {
                "@aws-sdk/client-s3": "^3.0.0",
            },
            devDependencies: {
                "@aws-sdk/client-dynamodb": "^3.0.0",
                "my-template": "1.0.0",
            },
        };
        const templateConfig: TemplateConfig = {};

        const result = updateRenovateConfig(
            renovateConfig,
            [pkg],
            "my-template",
            templateConfig,
        );

        expect(result.ignoreDeps).toEqual([
            "@aws-sdk/client-dynamodb",
            "@aws-sdk/client-s3",
        ]);
    });

    it("should include managed dependencies", () => {
        expect.hasAssertions();

        const renovateConfig: RenovateJson = {};
        const pkg: PackageJson = {
            name: "${name}",
            version: "1.0.0",
            dependencies: {
                "awesome-dependency": "^1.0.0",
            },
        };
        const templateConfig: TemplateConfig = {};

        const result = updateRenovateConfig(
            renovateConfig,
            [pkg],
            "my-template",
            templateConfig,
        );

        expect(result.ignoreDeps).toEqual(["awesome-dependency"]);
    });

    it("should include managed devDependencies", () => {
        expect.hasAssertions();

        const renovateConfig: RenovateJson = {};
        const pkg: PackageJson = {
            name: "${name}",
            version: "1.0.0",
            devDependencies: {
                "awesome-dev-dependency": "^1.0.0",
            },
        };
        const templateConfig: TemplateConfig = {};

        const result = updateRenovateConfig(
            renovateConfig,
            [pkg],
            "my-template",
            templateConfig,
        );

        expect(result.ignoreDeps).toEqual(["awesome-dev-dependency"]);
    });

    it("should include managed peerDependencies", () => {
        expect.hasAssertions();

        const renovateConfig: RenovateJson = {};
        const pkg: PackageJson = {
            name: "${name}",
            version: "1.0.0",
            peerDependencies: {
                "awesome-peer-dependency": "^1.0.0",
            },
        };
        const templateConfig: TemplateConfig = {};

        const result = updateRenovateConfig(
            renovateConfig,
            [pkg],
            "my-template",
            templateConfig,
        );

        expect(result.ignoreDeps).toEqual(["awesome-peer-dependency"]);
    });

    it("should exclude dependencies configured to be ignored", () => {
        expect.hasAssertions();

        const renovateConfig: RenovateJson = {};
        const pkg: PackageJson = {
            name: "${name}",
            version: "1.0.0",
            dependencies: {
                "awesome-dependency": "^1.0.0",
                "ignored-dependency": "^1.0.0",
            },
        };
        const templateConfig: TemplateConfig = {
            ignoredDependencies: ["ignored-dependency"],
        };

        const result = updateRenovateConfig(
            renovateConfig,
            [pkg],
            "my-template",
            templateConfig,
        );

        expect(result.ignoreDeps).toEqual(["awesome-dependency"]);
    });

    it("should exclude patterns configured to be ignored", () => {
        expect.hasAssertions();

        const renovateConfig: RenovateJson = {};
        const pkg: PackageJson = {
            name: "${name}",
            version: "1.0.0",
            dependencies: {
                "awesome-dependency": "^1.0.0",
                "@example/foo": "^1.0.0",
                "@example/bar": "^1.0.0",
            },
        };
        const templateConfig: TemplateConfig = {
            ignoredDependencies: ["@example/*"],
        };

        const result = updateRenovateConfig(
            renovateConfig,
            [pkg],
            "my-template",
            templateConfig,
        );

        expect(result.ignoreDeps).toEqual(["awesome-dependency"]);
    });

    it("should not exclude dependencies matching a negation pattern in ignoredDependencies", () => {
        expect.hasAssertions();

        const renovateConfig: RenovateJson = {};
        const pkg: PackageJson = {
            name: "${name}",
            version: "1.0.0",
            dependencies: {
                "awesome-dependency": "^1.0.0",
                "@example/foo": "^1.0.0",
                "@example/bar": "^1.0.0",
            },
        };
        const templateConfig: TemplateConfig = {
            ignoredDependencies: ["@example/*", "!@example/bar"],
        };

        const result = updateRenovateConfig(
            renovateConfig,
            [pkg],
            "my-template",
            templateConfig,
        );

        expect(result.ignoreDeps).toEqual([
            "@example/bar",
            "awesome-dependency",
        ]);
    });

    it("should keep existing ignoreDeps and append new ones", () => {
        expect.hasAssertions();

        const renovateConfig: RenovateJson = {
            ignoreDeps: ["existing-dep"],
        };
        const pkg: PackageJson = {
            name: "${name}",
            version: "1.0.0",
            dependencies: {
                "new-dep": "^1.0.0",
            },
        };
        const templateConfig: TemplateConfig = {};

        const result = updateRenovateConfig(
            renovateConfig,
            [pkg],
            "my-template",
            templateConfig,
        );

        expect(result.ignoreDeps).toEqual(["existing-dep", "new-dep"]);
    });

    it("should handle package without dependencies", () => {
        expect.hasAssertions();

        const renovateConfig: RenovateJson = {};
        const pkg: PackageJson = {
            name: "${name}",
            version: "1.0.0",
        };
        const templateConfig: TemplateConfig = {};

        const result = updateRenovateConfig(
            renovateConfig,
            [pkg],
            "my-template",
            templateConfig,
        );

        expect(result.ignoreDeps).toEqual([]);
    });

    it("should consider all given package.json files", () => {
        expect.hasAssertions();

        const result = updateRenovateConfig(
            {},
            [
                { name: "a", version: "1.0.0", dependencies: { foo: "1" } },
                { name: "b", version: "1.0.0", devDependencies: { bar: "1" } },
                { name: "c", version: "1.0.0", dependencies: { foo: "1" } },
            ],
            "my-template",
            {},
        );

        expect(result.ignoreDeps).toEqual(["bar", "foo"]);
    });
});
