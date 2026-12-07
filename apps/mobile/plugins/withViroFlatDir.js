/**
 * Tomatina — ViroReact Android build fix (see docs/decisions/0008).
 *
 * ViroReact 2.56 ships its 4 Android modules (viro_renderer, react_viro,
 * arcore_client, gvr_common) as prebuilt .aar files wrapped in legacy
 * Gradle projects (`configurations.create("default")`, no variant
 * attributes). Gradle 8.14 / AGP 8.11 (Expo SDK 54) use strict
 * variant-aware resolution and reject them with "No variants exist".
 *
 * This config plugin runs AFTER @reactvision/react-viro and rewrites the
 * Android build so the AARs are consumed through a `flatDir` repository
 * (name+ext based), which bypasses variant matching entirely — the
 * standard workaround for local AARs on modern Gradle.
 *
 * IMPORTANT ordering: this plugin must be listed in app.json plugins
 * BEFORE "@reactvision/react-viro". Expo composes same-type mods so the
 * first-listed plugin's mod runs LAST — so listing us first makes our
 * app/build.gradle edits run AFTER Viro has injected its project deps,
 * letting us strip them. (Verified via `expo prebuild` locally.)
 */
const { withProjectBuildGradle, withAppBuildGradle } = require("@expo/config-plugins");
const path = require("path");

/**
 * Resolve the installed react-viro package instead of hardcoding a relative
 * path. The monorepo uses pnpm with `node-linker=hoisted` (see root .npmrc),
 * so the package lives in the REPO ROOT node_modules, not apps/mobile's —
 * the old "$rootDir/../node_modules/..." guess pointed two levels short and
 * build 22 failed with "Could not find :viro_renderer-release:".
 * Prebuild (and thus this plugin) runs on the same machine that compiles,
 * locally and on EAS, so an absolute path is always correct.
 */
const VIRO_ANDROID = path.join(
  path.dirname(require.resolve("@reactvision/react-viro/package.json", { paths: [__dirname] })),
  "android",
);

const FLATDIR_BLOCK = `
        // viro-flatdir
        flatDir {
            dirs(
                "${VIRO_ANDROID}/viro_renderer",
                "${VIRO_ANDROID}/react_viro",
                "${VIRO_ANDROID}/arcore_client",
                "${VIRO_ANDROID}/gvr_common"
            )
        }`;

const AAR_DEPS = `    // viro-flatdir-deps
    implementation(name: 'viro_renderer-release', ext: 'aar')
    implementation(name: 'react_viro-release', ext: 'aar')
    implementation(name: 'core-1.43.0', ext: 'aar')
    implementation(name: 'sdk-common-1.180.0', ext: 'aar')`;

/** Add the flatDir repository into allprojects { repositories { ... } }. */
function withFlatDirRepo(config) {
  return withProjectBuildGradle(config, (c) => {
    if (c.modResults.language !== "groovy") return c;
    if (c.modResults.contents.includes("// viro-flatdir")) return c;
    c.modResults.contents = c.modResults.contents.replace(
      /allprojects\s*\{\s*repositories\s*\{/,
      (m) => `${m}\n${FLATDIR_BLOCK}`,
    );
    return c;
  });
}

/**
 * After everything else has written app/build.gradle, rewrite it on disk:
 * swap Viro's variant-less `project(:...)` deps for flatDir AAR deps.
 */
function withAarDeps(config) {
  return withAppBuildGradle(config, (c) => {
    if (c.modResults.language !== "groovy") return c;
    let contents = c.modResults.contents;
    // Remove Viro's four project(...) references (robust to spacing).
    contents = contents
      .replace(/^[ \t]*implementation project\(['"]:gvr_common['"]\).*\n?/m, "")
      .replace(/^[ \t]*implementation project\(['"]:arcore_client['"]\).*\n?/m, "")
      .replace(/^[ \t]*implementation project\(path: ['"]:react_viro['"]\).*\n?/m, "")
      .replace(/^[ \t]*implementation project\(path: ['"]:viro_renderer['"]\).*\n?/m, "");
    if (!contents.includes("// viro-flatdir-deps")) {
      contents = contents.replace(/dependencies\s*\{/, (m) => `${m}\n${AAR_DEPS}`);
    }
    c.modResults.contents = contents;
    return c;
  });
}

module.exports = function withViroFlatDir(config) {
  return withAarDeps(withFlatDirRepo(config));
};
