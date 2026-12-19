/**
 * Baca response streaming (teks polos) dan panggil onText setiap ada teks baru.
 * `onText` menerima TEKS LENGKAP sejauh ini, bukan potongannya saja.
 */
export async function readTextStream(res: Response, onText: (fullText: string) => void): Promise<string> {
  if (!res.body) {
    const text = await res.text();
    if (text) onText(text);
    return text;
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let full = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const piece = decoder.decode(value, { stream: true });
    if (piece) {
      full += piece;
      onText(full);
    }
  }
  const tail = decoder.decode();
  if (tail) {
    full += tail;
    onText(full);
  }
  return full;
}
