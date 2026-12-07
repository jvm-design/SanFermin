/**
 * Tomatina — iOS Podfile fixes (see docs/decisions/0009).
 *
 * 1. Viro pod paths for the hoisted pnpm layout (below).
 * 2. Raise every pod's IPHONEOS_DEPLOYMENT_TARGET to at least 15.1: Xcode 27
 *    refuses targets below 15.0, and some pods (AsyncStorage's resource
 *    bundle) still declare 13.4.
 */
const { withDangerousMod } = require("@expo/config-plugins");
const fs = require("fs");
const path = require("path");

const VIRO_ROOT = path.dirname(
  require.resolve("@reactvision/react-viro/package.json", { paths: [__dirname] }),
);

const MIN_TARGET_HOOK = `    # tomatina-min-deployment-target
    installer.pods_project.targets.each do |t|
      t.build_configurations.each do |bc|
        if bc.build_settings['IPHONEOS_DEPLOYMENT_TARGET'].to_f < 15.1
          bc.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '15.1'
        end
      end
    end
`;

/**
 * iOS counterpart of the same hoisting bug: Viro's plugin writes
 * `pod 'ViroKit', :path => '../node_modules/@reactvision/react-viro/...'`
 * into the Podfile, i.e. apps/mobile/node_modules, where nothing exists
 * under `node-linker=hoisted` ("No podspec found for `ViroKit`").
 * Viro's dangerous mod writes the Podfile inside an fs.readFile CALLBACK it
 * never awaits, so its write lands after every other mod, whatever the
 * plugin order. We therefore wait (bounded) until Viro's pod lines appear,
 * then point them at the resolved package, relative to ios/ so the Podfile
 * stays portable. Must be listed BEFORE "@reactvision/react-viro" in app.json
 * (first-listed mods run last, same rule as withViroFlatDir.js).
 * (Verified via `expo prebuild --platform ios` locally.)
 */
function withIosPodfileFixes(config) {
  return withDangerousMod(config, [
    "ios",
    async (c) => {
      const podfile = path.join(c.modRequest.platformProjectRoot, "Podfile");
      if (!fs.existsSync(podfile)) return c;
      const rel = path.relative(c.modRequest.platformProjectRoot, VIRO_ROOT);
      let contents = fs.readFileSync(podfile, "utf8");
      for (let i = 0; i < 100 && !contents.includes("pod 'ViroKit'"); i++) {
        await new Promise((r) => setTimeout(r, 50));
        contents = fs.readFileSync(podfile, "utf8");
      }
      if (!contents.includes("pod 'ViroKit'")) {
        throw new Error("withIosPodfileFixes: Viro never wrote its pods into the Podfile (5 s)");
      }
      let fixed = contents.replaceAll("'../node_modules/@reactvision/react-viro", `'${rel}`);
      if (!fixed.includes("# tomatina-min-deployment-target")) {
        fixed = fixed.replace(/post_install do \|installer\|\n/, (m) => `${m}${MIN_TARGET_HOOK}`);
      }
      if (fixed !== contents) fs.writeFileSync(podfile, fixed);
      return c;
    },
  ]);
}

module.exports = withIosPodfileFixes;
