import type { CustomCss } from "../core/customCss";
import { presets, type Themes } from "../core/themes";
import type { SettingsStore } from "../settings/settingsStore";
import { openQuickCss } from "./quickCssWindow";
import { button, element, heading, onDispose, settingRow, syncToggle, toggle, type RunAction } from "./primitives";
function importer(label: string, accept: (file: File) => void): HTMLInputElement {
  const file = element("input");
  file.type = "file";
  file.accept = ".css,text/css";
  file.setAttribute("aria-label", label);
  file.hidden = true;
  file.addEventListener("change", () => {
    const selected = file.files?.[0];
    if (selected) accept(selected);
    file.value = "";
  });
  return file;
}
export function themePage(section: "themes" | "css", themes: Themes, customCss: CustomCss, store: SettingsStore, run: RunAction, external?: () => Promise<void>): HTMLElement {
  const root = element("div", "fm-page");
  root.append(heading(section === "themes" ? "Themes" : "QuickCSS", section === "themes" ? "Import local CSS themes. Each theme can be enabled independently." : "Edit CSS without changing Flackle's files. Saved in Jewckle's data directory."));
  if (section === "themes") {
    const file = importer("Import theme", selected => void run(() => themes.importFile(selected)));
    const actions = element("div", "fm-actions");
    actions.append(button("Import theme", () => file.click(), "", "import"), file);
    for (const preset of presets) if (!store.value.themes.some(theme => theme.id === preset.id)) actions.append(button(`Add ${preset.name}`, () => void run(() => themes.addPreset(preset.id)), "fm-ghost"));
    const list = element("section", "fm-section");
    list.append(actions);
    for (const theme of store.value.themes) {
      const name = presets.find(preset => preset.id === theme.id)?.name ?? theme.name;
      list.append(settingRow(name, theme.enabled ? "Active" : "Inactive", button("Remove", () => void run(() => themes.remove(theme.id)), "fm-ghost"), toggle(`Enable theme ${name}`, theme.enabled, enabled => void run(() => themes.setEnabled(theme.id, enabled)))));
    }
    if (!store.value.themes.length) {
      const empty = element("div", "fm-empty");
      empty.append(element("p", "fm-empty-title", "No themes installed"), element("p", "", "Import a .css file to add your first theme."));
      list.append(empty);
    }
    root.append(list);
  } else {
    const control = toggle("Enable custom CSS", store.value.css.enabled, enabled => {
      const input = control.querySelector("input")!;
      input.disabled = true;
      void run(() => customCss.setEnabled(enabled), false).then(success => {
        if (!success) {
          input.checked = store.value.css.enabled;
          syncToggle(input);
        }
        input.disabled = false;
      });
    });
    control.querySelector("input")!.id = "fm-css-enabled";
    onDispose(root, store.observeChanges(() => {
      const input = control.querySelector("input")!;
      input.checked = store.value.css.enabled;
      syncToggle(input);
    }));
    const file = importer("Import CSS file", selected => void run(() => customCss.importFile(selected)));
    const switchSection = element("section", "fm-section");
    switchSection.append(settingRow("Custom CSS", "Apply these styles to Flackle.", control));
    const actions = element("div", "fm-actions");
    if (external) actions.append(button("Open editor", () => void run(external, false), "fm-primary", "external"), button("Edit inside Flackle", () => openQuickCss(store, customCss), "fm-ghost", "css"));else actions.append(button("Open editor", () => openQuickCss(store, customCss), "fm-primary", "css"));
    actions.append(button("Import CSS", () => file.click(), "fm-ghost", "import"), file);
    const editSection = element("section", "fm-section fm-section-tight");
    editSection.append(actions, element("p", "fm-hint", "Open editor uses VS Code or Notepad and applies changes when you save. QuickCSS loads after themes. Max 512 KiB."));
    root.append(switchSection, editSection);
  }
  return root;
}
