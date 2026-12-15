import { toast } from "#lib/state/toastStore.ts";
import { m } from "#lib/paraglide/messages.js";

export function sharePlainText(text: string): Promise<void> {
	if (navigator.canShare?.({ text }) === true) {
		return sharePlainTextWithShareApi(text).catch(() => shareTextWithClipboardApi(text));
	}
	return shareTextWithClipboardApi(text);
}

function sharePlainTextWithShareApi(text: string): Promise<void> {
	return navigator.share({ text });
}

export function shareUrl(title: string, url: string): Promise<void> {
	if (navigator.canShare?.({ title, url }) === true) {
		return shareUrlWithShareApi(title, url).catch(() => shareTextWithClipboardApi(url));
	}
	return shareTextWithClipboardApi(url);
}

function shareUrlWithShareApi(title: string, url: string): Promise<void> {
	return navigator.share({ title, url });
}

async function shareTextWithClipboardApi(text: string): Promise<void> {
	return navigator.clipboard
		.writeText(text)
		.then(() => toast(m.copied_link_to_clipboard(), "green"))
		.catch(() => toast(m.share_failed(), "red"));
}

export async function shareFile(file: File): Promise<void> {
	if (navigator.canShare?.({ files: [file] }) === true) {
		return shareFileWithShareApi(file).catch(() => shareFileWithDownload(file));
	}
	return shareFileWithDownload(file);
}

function shareFileWithShareApi(file: File): Promise<void> {
	return navigator.share({ files: [file] });
}

function shareFileWithDownload(file: File): void {
	const url = URL.createObjectURL(file);
	const link = document.createElement("a");
	link.href = url;
	link.download = file.name;
	document.body.appendChild(link);
	link.click();
	document.body.removeChild(link);
	URL.revokeObjectURL(url);
}
