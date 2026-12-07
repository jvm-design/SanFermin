# 0009 — First iOS native build (true AR on iPhone)

Date: 2026-12-07. Status: in progress (simulator compile, then device).

## Context

No Android device available for now, so true-AR validation moves to iOS.
No paid Apple Developer account: route B of docs/AR.md (local Xcode build,
free Apple ID, iPhone over cable, app expires after 7 days). ARKit does
not run in the simulator, so the simulator build only proves the native
project compiles.

## Problems found and fixes

All in `apps/mobile/plugins/withIosPodfileFixes.js`, listed FIRST in
app.json plugins (first-listed mods run last).

1. **Viro pod paths (same root cause as 0008).** Viro's plugin writes
   `pod 'ViroKit', :path => '../node_modules/@reactvision/react-viro/...'`,
   i.e. apps/mobile/node_modules, but `node-linker=hoisted` puts it in the
   repo root → `No podspec found for ViroKit`. Our mod rewrites the path to
   the resolved package, relative to ios/.
   Gotcha: Viro writes the Podfile in an un-awaited `fs.readFile` callback,
   so its write lands after other mods. Our mod waits (bounded, 5 s) for
   Viro's pod lines before rewriting.

2. **Xcode 27 minimum deployment target.** Xcode 27 refuses
   `IPHONEOS_DEPLOYMENT_TARGET` below 15.0; AsyncStorage's resource bundle
   pod declares 13.4. A `post_install` hook raises every pod to >= 15.1.

Also: CocoaPods fails with `Unicode Normalization not appropriate for
ASCII-8BIT` unless the shell has a UTF-8 locale
(`export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8`).

3. **UIScene lifecycle (iOS 27).** Apps linked against the iOS 27 SDK
   must adopt UIScene or UIKit SIGTRAPs at launch
   (`_UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption`).
   Expo SDK 54's AppDelegate predates this. `plugins/withSceneLifecycle.js`
   adds a scene manifest to Info.plist and a `SceneDelegate` (appended to
   AppDelegate.swift, no Xcode project edits) that attaches the window Expo
   creates in didFinishLaunching to the scene. Creating the window in the
   scene instead does NOT work: expo-dev-launcher fatalErrors
   ("Cannot find the keyWindow") if no window exists at didFinishLaunching.
   URLs and user activities are forwarded to the AppDelegate so dev-client
   deep links keep working. Revisit when upgrading Expo (newer SDKs may
   adopt scenes natively; then drop this plugin).

Result: signed Debug build runs on iPhone 11 (iOS 27) without crashing.

4. **Rotated AR camera (side effect of 3).** ViroKit (prebuilt) reads the
   deprecated `UIApplication.statusBarOrientation`, which returns
   `.unknown` (0) under UIScene: camera feed rotated 90°, world axes too
   (opponent placed off to the side). `withSceneLifecycle.js` swizzles the
   getter to fall back to the window scene's orientation when unknown.
   Confirmed on device: log `original=0 scene=1`, camera upright, avatar
   in front.
