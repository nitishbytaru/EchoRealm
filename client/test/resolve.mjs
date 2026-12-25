// Lets Node run the app's TypeScript directly: understands "@/…" and imports without an extension.
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const SRC = pathToFileURL(process.env.TEST_SRC || new URL("../src", import.meta.url).pathname) + "/";

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/")) {
      const file = new URL(specifier.slice(2) + ".ts", SRC);
      if (existsSync(file)) return next(file.href, context);
    }
    if (specifier.startsWith(".") && context.parentURL?.startsWith(SRC)) {
      const file = new URL(specifier + ".ts", context.parentURL);
      if (existsSync(file)) return next(file.href, context);
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    if (!url.endsWith(".ts")) return next(url, context);
    const { outputText } = ts.transpileModule(readFileSync(fileURLToPath(url), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    });
    return { format: "module", source: outputText, shortCircuit: true };
  },
});
