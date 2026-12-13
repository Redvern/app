# redvern

a mod for the flackle desktop app. it adds a settings panel, plugins, themes, quickcss and a
few extra bits.

> [!WARNING]
> The compact theme does not currently work that well, use with cautioun,

## whats in it

- plugins: drop a folder in `src/plugins` with an `index.ts` and it shows up. see
  [`src/plugins/README.md`](src/plugins/README.md)
- themes and quickcss, without touching flackles files
- settings panel inside flackle, a command palette and a toolbox button
- the redvern developer badge next to developer names, always on with no switch
- the redvern mark in the app, on the flackle window in the taskbar, and on the flackle shortcuts
- a join button for the flackle server, top of the redvern settings
- browser extention and userscript build from the same code
- account switcher in the profile menu, keeps both accounts signed in
- automatic updates: redvern and flackle check for a newer build and install it when flackle closes or on the next start

## setup

head over to the releases section, where `Redvern-Setup-<version>.exe` does all the installing for you.
the setup is unsigned, so windows may show a smart screen warning. choose "more info" and then
"run anyway".

coming from jewckle? the first install moves `%LOCALAPPDATA%\Jewckle` to `%LOCALAPPDATA%\Redvern`
when it can, and copies it when windows still holds the old folder open. either way, settings and
saved accounts come along, and the old startup entry goes away.

## launcher

you can start flackle the normal way, from its own shortcut or the exe, and redvern follows along.
a small background host waits in the background and jumps on flackle when it opens. windows runs it
when you sign in, and a scheduled task called `redvern` brings it back if it ever stops. so you open
flackle and redvern is already there.

the installer puts everything in `%LOCALAPPDATA%\Redvern` and sets one user variable
(`WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS`) so flackle opens a local debug port redvern can talk to.
if a flackle window was already open before the install, close it and open it again. if redvern ever
does not show up, run `Redvern.cmd` from this folder and it starts the app, or brings the open window
back to the front. whats going on goes in `%LOCALAPPDATA%\Redvern\launcher.log`.

## updates

redvern checks its github releases and flackle checks flackle.com for a newer build. a newer setup
downloads in the background and installs when flackle closes, or the next time redvern starts while
flackle is closed.
the updates card on the overview page shows both versions, and you can check or update from there.

## accounts

click your avatar bottom left, then "switch account". it sits under "copy user id". pick a saved
account, or hit "add account" to sign in to a new one. you stay signed in to the others.

the starter saves each session in `%LOCALAPPDATA%\Redvern\accounts`. thats real login cookies, so
keep the pc to yourself.

## notes

if you make any plugins we'd love it if you attempted to get it merged into the offical app, with a website coming hopefully soon!

## release

the release ships from three repos and the profile.

1. in `Jewckle/app`, commit the change, then run `node scripts/build/build.mjs`,
   `node scripts/build/buildWeb.mjs` and `node scripts/build/buildInstaller.mjs`. the version is the
   commit count, so build after the commit.
2. tag `v<version>` and push the tag. put the setup, `Redvern.user.js` and the extension zip on the
   github release.
3. in `Jewckle/android`, copy `dist/RedvernMods.js` to `app/src/main/assets/RedvernMods.js`,
   bump `versionCode` and `versionName` in `app/build.gradle`, then push `main`. the workflow
   checks the bundle for every plugin, builds the apk and publishes the release.
4. in `Jewckle/ios`, run `npm run buildIos` in `Jewckle/app` and copy `dist/RedvernMods.js` to
   `Redvern/RedvernMods.js`, bump `MARKETING_VERSION` and `CURRENT_PROJECT_VERSION` in
   `Redvern.xcodeproj/project.pbxproj`, then push `main`. the workflow builds the ipa and publishes
   the release.
5. in `Jewckle/.github`, update the versions and the previews in `profile/README.md`, then push.

## licence

gpl-3.0-or-later, see [`LICENSE`](LICENSE). not afiliated with flackle or folkward llc. flackle
is their trademark.
