import { TFolder, type App, type TFile } from "obsidian";
import { imagePath } from "./covers";

const formats: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/avif": "avif",
};

export function filePicker(host: HTMLElement, select: (file: File) => void) {
  const picker = host.createEl("input", { type: "file" });
  picker.hidden = true;
  picker.accept = Object.keys(formats).join(",");
  picker.onchange = () => {
    const file = picker.files?.[0];
    picker.value = "";
    if (file) select(file);
  };
  return () => picker.click();
}

// Only intercept pastes containing an image, so text and links still paste normally.
export function pasteImages(host: HTMLElement, select: (file: File) => void) {
  host.onpaste = (event) => {
    const file = Array.from(event.clipboardData?.files || []).find((f) =>
      f.type.startsWith("image/"),
    );
    if (!file) return;
    event.preventDefault();
    event.stopPropagation();
    select(file);
  };
}

export async function saveImage(
  app: App,
  source: string,
  date: string,
  image: Blob,
  folder?: string,
) {
  const ext = formats[image.type];
  if (!ext || !image.size)
    throw Error("请选择 PNG、JPEG、GIF、WebP 或 AVIF 图片");
  const stem = date + "-" + Date.now();
  const name = stem + "." + ext;
  let path = folder
    ? ""
    : await app.fileManager.getAvailablePathForAttachment(name, source);
  if (folder || !path.includes("/")) {
    const dir = (folder || "file").trim().replace(/\/+$/, "");
    const parts = dir.split("/");
    if (
      !imagePath(dir + "/" + name) ||
      parts.some(
        (part) =>
          part.startsWith(".") ||
          part.endsWith(".") ||
          part.trim() !== part ||
          /[<>?*]/.test(part),
      )
    )
      throw Error("请在拾日设置中填写有效的库内图片目录");
    let parent = "";
    for (const part of parts) {
      parent = parent ? parent + "/" + part : part;
      const existing = app.vault.getAbstractFileByPath(parent);
      if (existing instanceof TFolder) continue;
      if (existing) throw Error("图片目录与已有文件重名");
      try {
        await app.vault.createFolder(parent);
      } catch (error) {
        if (!(app.vault.getAbstractFileByPath(parent) instanceof TFolder))
          throw error;
      }
    }
    path = dir + "/" + name;
    for (let n = 1; app.vault.getAbstractFileByPath(path); n++)
      path = dir + "/" + stem + "-" + n + "." + ext;
  }
  if (!imagePath(path)) throw Error("附件目录包含无法用于图片链接的字符");
  return app.vault.createBinary(path, await image.arrayBuffer());
}

export async function clipboardImage(doc: Document) {
  const clipboard = doc.defaultView?.navigator.clipboard;
  if (!clipboard?.read) throw Error("请在窗口中按 ⌘ / Ctrl + V 粘贴图片");
  const items = await clipboard.read();
  for (const item of items) {
    const type = item.types.find((t) =>
      Object.prototype.hasOwnProperty.call(formats, t),
    );
    if (type) return item.getType(type);
  }
  throw Error("剪贴板里没有支持的图片");
}

async function png(app: App, file: TFile) {
  const bytes = await app.vault.readBinary(file);
  if (/\.png$/i.test(file.path))
    return new Blob([bytes], { type: "image/png" });
  const bitmap = await createImageBitmap(new Blob([bytes]));
  const canvas = createEl("canvas");
  try {
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (!context) throw Error("无法转换图片");
    context.drawImage(bitmap, 0, 0);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(Error("无法复制图片"))),
        "image/png",
      ),
    );
  } finally {
    bitmap.close();
  }
}

export async function copyImage(app: App, doc: Document, file: TFile) {
  const win = doc.defaultView;
  if (!win?.navigator.clipboard?.write || !win.ClipboardItem)
    throw Error("当前设备不支持复制图片");
  await win.navigator.clipboard.write([
    new win.ClipboardItem({ "image/png": png(app, file) }),
  ]);
}
