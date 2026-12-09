# jewckle

a mod for the flackle desktop app. it adds a settings panel, plugins, themes, quickcss and a
few extra bits.

> [!WARNING]
> The compact theme does not currently work that well, use with cautioun,

## whats in it

- plugins: drop a folder in `src/plugins` with an `index.ts` and it shows up. see
  [`src/plugins/README.md`](src/plugins/README.md)
- themes and quickcss, without touching flackles files
- settings panel inside flackle, a command palette and a toolbox button
- browser extention and userscript build from the same code
- account switcher in the profile menu, keeps both accounts signed in

## setup

head over to the releases section, where you should see a .exe file which does all the installing for you.

## launcher

the launcher starts flackle with jewckle and keeps it alive. the installer puts it in
`%LOCALAPPDATA%\Jewckle`. if the shortcut ever plays up, run `Jewckle.cmd` from this folder and it
starts the app, or brings the open window back to the front. whats going on goes in
`%LOCALAPPDATA%\Jewckle\launcher.log`.

## accounts

click your avatar bottom left, then "switch account". it sits under "copy user id". pick a saved
account, or hit "add account" to sign in to a new one. you stay signed in to the others.

the starter saves each session in `%LOCALAPPDATA%\Jewckle\accounts`. thats real login cookies, so
keep the pc to yourself.

## notes

if you make any plugins we'd love it if you attempted to get it merged into the offical app, with a website coming hopefully soon!

## licence

gpl-3.0-or-later, see [`LICENSE`](LICENSE). not afiliated with flackle or folkward llc. flackle
is their trademark.
