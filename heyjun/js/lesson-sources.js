// 수업 원고 파일 읽기: .txt/.md(UTF-8, 옛 한글 윈도 EUC-KR), .docx(브라우저 내장 압축 해제), .pdf(Gemini에 그대로 전달).
// 외부 라이브러리 없이 동작한다.

export const ACCEPT = '.txt,.md,.markdown,.text,.docx,.pdf';
export const MAX_PDF_BYTES = 15 * 1048576;   // Gemini 인라인 요청 한도(20MB)보다 여유 있게
export const MAX_TEXT_BYTES = 5 * 1048576;

export function sourceKind(name) {
  const n = String(name || '').toLowerCase();
  if (/\.(txt|md|markdown|text)$/.test(n)) return 'text';
  if (n.endsWith('.docx')) return 'docx';
  if (n.endsWith('.pdf')) return 'pdf';
  return null;
}

/** UTF-8로 읽고, 깨지면 EUC-KR(CP949)로 다시 읽는다. */
export function decodeText(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch {
    try { text = new TextDecoder('euc-kr').decode(bytes); } catch { text = new TextDecoder().decode(bytes); }
  }
  return text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}

// ── .docx: zip 안의 word/document.xml만 꺼내 문단 텍스트를 만든다 ─────────
async function inflateRaw(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function zipEntry(buffer, wanted) {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('docx 파일 구조를 읽지 못했습니다. Not a valid .docx file.');
  const count = view.getUint16(eocd + 10, true);
  let p = view.getUint32(eocd + 16, true);
  const utf8 = new TextDecoder();
  for (let n = 0; n < count && p + 46 <= bytes.length; n++) {
    if (view.getUint32(p, true) !== 0x02014b50) break;
    const method = view.getUint16(p + 10, true);
    const size = view.getUint32(p + 20, true);
    const nameLen = view.getUint16(p + 28, true), extraLen = view.getUint16(p + 30, true), commentLen = view.getUint16(p + 32, true);
    const local = view.getUint32(p + 42, true);
    const name = utf8.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    if (name === wanted) {
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const data = bytes.subarray(start, start + size);
      if (method === 0) return data;
      if (method === 8) return inflateRaw(data);
      throw new Error('지원하지 않는 docx 압축 방식입니다. Unsupported .docx compression.');
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error('docx 본문(word/document.xml)을 찾지 못했습니다. Not a Word document.');
}

const unxml = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&#x([\da-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&amp;/g, '&');

export function docxXmlToText(xml) {
  const paragraphs = xml.match(/<w:p\b[^>]*\/>|<w:p\b[^>]*>[\s\S]*?<\/w:p>/g) || [];
  return paragraphs.map((p) => p.replace(/<w:pPr\b[\s\S]*?<\/w:pPr>/g, '')
    .replace(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:(tab|br|cr)\b[^>]*\/>|<[^>]+>/g, (_, t, tag) =>
      t != null ? unxml(t) : tag === 'tab' ? '\t' : tag ? '\n' : ''))
    .join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export async function docxText(buffer) {
  return docxXmlToText(decodeText(await zipEntry(buffer, 'word/document.xml')));
}

function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** 파일 하나를 Gemini에 보낼 형태로 읽는다. 반환: { kind, text } 또는 { kind:'pdf', data } */
export async function readSource(file) {
  const kind = sourceKind(file.name);
  if (!kind) throw new Error(`${file.name}: 지원하지 않는 형식입니다. Unsupported file type.`);
  if (kind === 'pdf') {
    if (file.size > MAX_PDF_BYTES) throw new Error(`${file.name}: PDF는 15MB까지 정리할 수 있습니다. PDFs up to 15 MB.`);
    return { kind, data: toBase64(await file.arrayBuffer()) };
  }
  if (file.size > MAX_TEXT_BYTES) throw new Error(`${file.name}: 파일이 너무 큽니다(5MB까지). File too large.`);
  const buffer = await file.arrayBuffer();
  const text = kind === 'docx' ? await docxText(buffer) : decodeText(buffer);
  if (!text.trim()) throw new Error(`${file.name}: 읽을 수 있는 글자가 없습니다. No text found.`);
  return { kind, text };
}

const collator = new Intl.Collator('ko', { numeric: true, sensitivity: 'base' });
/** 'name': 경로·파일명(숫자는 크기순), 'date': 수정일 → 파일명 */
export function sortSources(items, by = 'name') {
  return [...items].sort((a, b) => (by === 'date' ? (a.lastModified || 0) - (b.lastModified || 0) : 0)
    || collator.compare(a.path || a.name, b.path || b.name));
}

/**
 * 읽은 원고를 요청 단위로 묶는다. 텍스트는 maxChars까지 한 요청에, PDF는 파일마다 한 요청.
 * 각 파일 앞에 [파일: 경로] 머리말과 '---' 구분선을 넣어 Gemini가 파일별 day로 나누게 한다.
 * @param {{ path: string, kind: string, text?: string, data?: string }[]} sources
 */
export function buildBatches(sources, maxChars = 24000) {
  const batches = [];
  let current = null;
  for (const s of sources) {
    if (s.kind === 'pdf') {
      batches.push({ names: [s.path], parts: [{ text: `[파일: ${s.path}]` }, { inlineData: { mimeType: 'application/pdf', data: s.data } }] });
      current = null;
      continue;
    }
    const chunk = `[파일: ${s.path}]\n${s.text.trim()}\n`;
    if (!current || current.size + chunk.length > maxChars) {
      current = { names: [], texts: [], size: 0 };
      batches.push(current);
    }
    current.names.push(s.path); current.texts.push(chunk); current.size += chunk.length;
  }
  return batches.map((b) => (b.parts ? b : { names: b.names, parts: [{ text: b.texts.join('\n---\n\n') }] }));
}

/** 끌어다 놓은 파일·폴더를 { file, path } 목록으로 펼친다(하위 폴더 포함). */
export async function filesFromDrop(dataTransfer) {
  const entries = [...(dataTransfer.items || [])].map((i) => i.webkitGetAsEntry?.()).filter(Boolean);
  if (!entries.length) return [...(dataTransfer.files || [])].map((file) => ({ file, path: file.name }));
  const out = [];
  async function walk(entry, prefix) {
    if (entry.isFile) {
      const file = await new Promise((res, rej) => entry.file(res, rej));
      out.push({ file, path: prefix + file.name });
    } else if (entry.isDirectory) {
      const reader = entry.createReader();
      for (;;) {
        const batch = await new Promise((res, rej) => reader.readEntries(res, rej));
        if (!batch.length) break;
        for (const child of batch) await walk(child, `${prefix}${entry.name}/`);
      }
    }
  }
  for (const entry of entries) await walk(entry, '');
  return out;
}
