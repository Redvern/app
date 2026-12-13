# Plugins

Every folder in this directory is a plugin. The build makes a list of the folders here, so a
plugin exists as soon as its folder has an `index.ts`.

This copy ships with 91 plugins. Add your own or turn on what you need.
The Redvern developer badge is part of the app, not a plugin, so it always shows.
Add a folder with an `index.ts` to create another plugin.
Several plugins include code from Vackle by Xrm0s and contributors under GPL-3.0-or-later; their source attribution headers are retained.

## Make a plugin

1. Make a folder, for example `src/plugins/my-thing`.
2. Add `index.ts` with a default export:

```ts
import type { Plugin } from "../../api/types";

export default {
    id: "my-thing",
    name: "My Thing",
    description: "What this plugin does.",
    version: "1.0.0",
    author: "you",
    tags: ["Utility"],
    enabledByDefault: false,
    settings: { "some-option": { label: "Some option", default: true } },
    start({ settings, resources, api, log }) {
        const on = settings["some-option"] !== false;
        if (!on) return;

        const stop = api.observe("button[aria-label='Settings']", button => {
            button.dataset.myThing = "1";
            return () => delete button.dataset.myThing;
        });
        resources.add(stop);
        return resources.style("[data-my-thing]{outline:1px solid red}");
    }
} satisfies Plugin;
```

`start` can be async. Everything you add to `resources` is removed when the plugin stops. The
plugin runs inside the Flackle page, so it has the same access as the page itself.

## Rules the loader enforces

- `id` must be a lowercase identifier: letters, digits and `-`.
- `name`, `description`, `version` and `author` must be non-empty strings.
- `enabledByDefault`, `required` and `requiresRestart` must be booleans when you set them.
- A `required` plugin is always on. The loader ignores a saved off state and rejects requests to disable it.
- Each setting needs a `label`, and a `default` that is a string, number or boolean.
- A plugin cannot share an id with another plugin.

## Build and test

```bash
pnpm testTsc   # type check
pnpm build     # data/renderer build (needs the launcher exe, see README)
```
