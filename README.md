# jewckle

a mod for the flackle desktop app. it adds a settings panel, plugins, themes, quickcss and a
few extra bits.

this started as a copy of another client mod. i striped out the old branding and the plugins it
came with, so you get a clean base for your own. the account switcher is my own thing.

## whats in it

- plugins: drop a folder in `src/plugins` with an `index.ts` and it shows up. see
  [`src/plugins/README.md`](src/plugins/README.md)
- themes and quickcss, without touching flackles files
- settings panel inside flackle, a command palette and a toolbox button
- browser extention and userscript build from the same code
- account switcher in the profile menu, keeps both accounts signed in

## build

you need node 25.5 or newer, and pnpm.

```bash
pnpm install
pnpm testTsc     # type check
pnpm buildWeb    # extension, userscript and zip in dist/
```

the desktop build needs the installer exe too. put it at
`../Vackle Installer/bin/Release/net472/Vackle.exe`, or set `FM_LAUNCHER` to it. if neither is
there it reuses `dist/Vackle.exe` from the last build.

```bash
pnpm build       # writes dist/renderer.js and copies the launcher
```

## run

```bash
pnpm start       # re-apply the mod if flackle changed, then launch
pnpm shortcuts   # point the flackle shortcuts at the starter
```

`pnpm start` closes flackle if its open, reinstales `dist/` in `%LOCALAPPDATA%\Vackle`, then
launches flackle with the mod. plugins are baked in to `dist/renderer.js`, so they survive a
flackle update. plugin settings sit in flackles webview data and are left alone.

the shortcuts run `scripts/start-flackle.vbs`, which starts `scripts/start-flackle.mjs` with no
console window.

## accounts

click your avatar bottom left, then "switch account". it sits under "copy user id". pick a saved
account, or hit "add account" to sign in to a new one. you stay signed in to the others.

the starter saves each session in `%LOCALAPPDATA%\Vackle\accounts`. thats real login cookies, so
keep the pc to yourself.

## notes

the auto updater from the origional project is gone. updates come from `pnpm build` only, so an
upstream release cant wipe your plugins.

## licence

gpl-3.0-or-later, see [`LICENSE`](LICENSE). not afiliated with flackle or folkward llc. flackle
is their trademark.
