import { uiIcon } from "./icons";
import { button, element } from "./primitives";
import { saveFile } from "./saveFile";
export function parseList(value: unknown): string[][] {
  let rows: unknown;
  try {
    rows = typeof value === "string" ? JSON.parse(value) : value;
  } catch {
    return [];
  }
  return Array.isArray(rows) ? rows.map(row => (Array.isArray(row) ? row : [row]).map(cell => String(cell ?? ""))) : [];
}
const limit = 4096;
const fits = (rows: readonly string[][]): boolean => JSON.stringify(rows).length <= limit;
export function mergeLists(current: readonly string[][], incoming: readonly string[][]): {
  rows: string[][];
  added: number;
  full: number;
} {
  const seen = new Set(current.map(row => row[0]!.trim().toLowerCase()));
  const rows = [...current];
  let added = 0,
    full = 0;
  for (const row of incoming) {
    const key = row[0]?.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    if (fits([...rows, row])) {
      rows.push(row);
      added++;
    } else full++;
  }
  return {
    rows,
    added,
    full
  };
}
export function listSetting(label: string, columns: readonly string[], value: unknown, fileName: string, save: (next: string) => void, notify: (message: string) => void): HTMLElement {
  const root = element("div", "fm-list-setting");
  const single = columns.length === 1;
  const body = element("div", "fm-list-chips");
  const count = element("span", "fm-list-count");
  let rows = parseList(value).map(row => columns.map((_, column) => (row[column] ?? "").trim())).filter(row => row[0]);
  const commit = (): void => save(JSON.stringify(rows));
  const remover = (index: number, name: string): HTMLButtonElement => {
    const remove = element("button", "fm-list-remove");
    remove.type = "button";
    remove.setAttribute("aria-label", `Remove ${name}`);
    remove.title = "Remove";
    remove.append(uiIcon("close", 12));
    remove.addEventListener("click", () => {
      rows.splice(index, 1);
      render();
      commit();
    });
    return remove;
  };
  const render = (): void => {
    body.replaceChildren(...rows.map((row, index) => {
      const item = element("div", "fm-list-chip");
      if (single) item.append(element("span", "", row[0]));else item.append(element("span", "fm-list-key", row[0]), element("span", "fm-list-arrow", "→"), element("span", "fm-list-value", row.slice(1).join(" ")));
      item.title = row.join(" → ");
      item.append(remover(index, row[0]!));
      return item;
    }));
    if (!rows.length) body.append(element("p", "fm-list-empty", "Nothing added yet."));
    count.textContent = rows.length === 1 ? "1 entry" : `${rows.length} entries`;
  };
  const inputs = columns.map(name => {
    const input = element("input", "fm-input");
    input.placeholder = name;
    input.setAttribute("aria-label", name);
    return input;
  });
  const add = (): void => {
    const entry = inputs.map(input => input.value.trim());
    if (!entry[0] || !single && !entry[1]) {
      inputs.find(input => !input.value.trim())?.focus();
      return;
    }
    if (rows.some(row => row[0]!.toLowerCase() === entry[0]!.toLowerCase())) {
      notify(`"${entry[0]}" is already added`);
      inputs[0]!.select();
      return;
    }
    if (!fits([...rows, entry])) {
      notify("This list is full. Remove something to add more");
      return;
    }
    rows.push(entry);
    inputs.forEach(input => {
      input.value = "";
    });
    inputs[0]!.focus();
    render();
    commit();
    body.scrollTop = body.scrollHeight;
  };
  inputs.forEach(input => input.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      event.preventDefault();
      add();
    }
  }));
  const form = element("div", "fm-list-form");
  inputs.forEach((input, index) => {
    if (index) form.append(element("span", "fm-list-arrow", "→"));
    form.append(input);
  });
  form.append(button("Add", add, "fm-primary"));
  const file = element("input");
  file.type = "file";
  file.accept = ".json,application/json";
  file.hidden = true;
  file.addEventListener("change", () => {
    const selected = file.files?.[0];
    file.value = "";
    if (!selected) return;
    void selected.text().then(text => {
      const incoming = parseList(text);
      if (!incoming.length) {
        notify("That file has nothing to import");
        return;
      }
      const merged = mergeLists(rows, incoming.map(row => columns.map((_, column) => (row[column] ?? "").trim())).filter(row => single || row[1]));
      rows = merged.rows;
      render();
      commit();
      notify(`Imported ${merged.added} new${merged.full ? `, ${merged.full} didn't fit because the list is full` : ""}`);
    });
  });
  const footer = element("div", "fm-list-footer");
  const actions = element("div", "fm-actions");
  actions.append(button("Import", () => file.click(), "fm-ghost", "import"), button("Export", () => void saveFile(fileName, async () => new Blob([JSON.stringify(rows, null, 2)], {
    type: "application/json"
  })).then(saved => {
    if (saved) notify("Exported");
  }, error => notify(error instanceof Error ? error.message : String(error))), "fm-ghost"), file);
  footer.append(count, actions);
  root.append(element("span", "fm-setting-label", label), form, body, footer);
  render();
  return root;
}
