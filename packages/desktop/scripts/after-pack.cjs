/**
 * Puts TypeScript's default library declarations back into the packed app.
 *
 * electron-builder's app copier excludes every `*.d.ts` file (app-builder-lib's
 * `excludedExts`), so the compiler staged at `dist/node_modules/typescript/lib/` loses
 * its `lib.*.d.ts` files and ships with `typescript.js` alone. The compiler then cannot
 * find any global type (TS2318 Cannot find global type 'Array'), and every workflow and
 * plugin the desktop app tries to compile or check fails — including the built-in ones.
 * This hook runs after the app files are copied and before the installer is built, and
 * copies just those declarations from the staged payload beside them.
 */
const fs = require("node:fs");
const path = require("node:path");

/** The packed `resources/app` directory for this platform's layout. */
function packedAppDir(context) {
  const flat = path.join(context.appOutDir, "resources", "app");
  if (fs.existsSync(path.join(flat, "package.json"))) return flat;
  const product = context.packager?.appInfo?.productFilename;
  if (product) {
    const mac = path.join(context.appOutDir, `${product}.app`, "Contents", "Resources", "app");
    if (fs.existsSync(path.join(mac, "package.json"))) return mac;
  }
  return flat;
}

exports.default = async function afterPack(context) {
  const staged = path.join(
    context.packager.projectDir,
    "dist",
    "node_modules",
    "typescript",
    "lib",
  );
  if (!fs.existsSync(staged)) return; // build-assets has not staged the compiler; nothing to restore.
  const dest = path.join(packedAppDir(context), "dist", "node_modules", "typescript", "lib");
  fs.mkdirSync(dest, { recursive: true });
  let copied = 0;
  for (const name of fs.readdirSync(staged)) {
    if (!name.endsWith(".d.ts")) continue;
    fs.copyFileSync(path.join(staged, name), path.join(dest, name));
    copied += 1;
  }
  console.log(
    `[afterPack] restored ${copied} TypeScript lib declaration files into ${dest}`,
  );
};
