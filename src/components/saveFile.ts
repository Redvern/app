type Picker = (options: {
  suggestedName: string;
}) => Promise<{
  createWritable(): Promise<{
    write(data: Blob): Promise<void>;
    close(): Promise<void>;
  }>;
}>;
export async function saveFile(name: string, data: () => Promise<Blob>): Promise<boolean> {
  const picker = (window as {
    showSaveFilePicker?: Picker;
  }).showSaveFilePicker;
  try {
    if (picker) {
      const handle = await picker({
        suggestedName: name
      });
      const blob = await data();
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
    } else {
      const url = URL.createObjectURL(await data());
      Object.assign(document.createElement("a"), {
        href: url,
        download: name
      }).click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
    return true;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return false;
    throw error;
  }
}
