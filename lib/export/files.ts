import { Directory, File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import type { Report } from '../reports/build';
import { buildWorkbook } from './excel';
import { buildHtml } from './pdf';

export type Where = 'save' | 'share';
export const canSaveToFolder = Platform.OS === 'android';
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Saves into a folder the user picks, or opens the share sheet. Returns false when the user backs out of picking. */
export async function deliver(name: string, mime: string, bytes: Uint8Array, where: Where): Promise<boolean> {
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([bytes as unknown as BlobPart], { type: mime }));
    Object.assign(document.createElement('a'), { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return true;
  }
  if (where === 'save' && canSaveToFolder) {
    // Not the legacy StorageAccessFramework: it calls folders from Downloads, Drive and the like read-only.
    let folder: Awaited<ReturnType<typeof Directory.pickDirectoryAsync>>;
    try {
      folder = await Directory.pickDirectoryAsync();
    } catch (e) {
      if (e instanceof Error && /cancel/i.test(e.message)) return false;
      throw e;
    }
    folder.createFile(name, mime).write(bytes);
    return true;
  }
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.write(bytes);
  await Sharing.shareAsync(file.uri, { mimeType: mime, dialogTitle: name });
  return true;
}
export const exportExcel = (r: Report, currency: string, where: Where) => deliver(`${r.fileName}.xlsx`, XLSX_MIME, buildWorkbook(r, currency), where);
export async function exportPdf(r: Report, currency: string, where: Where): Promise<boolean> {
  const html = buildHtml(r, currency);
  if (Platform.OS === 'web') { await Print.printAsync({ html }); return true; }
  // Take the contents, not the file: Expo Go refuses to read the folder Print writes into.
  const { base64 } = await Print.printToFileAsync({ html, base64: true });
  return deliver(`${r.fileName}.pdf`, 'application/pdf', Uint8Array.from(atob(base64!), (c) => c.charCodeAt(0)), where);
}
