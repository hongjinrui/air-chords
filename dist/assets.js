// Hosted builds use normal relative URLs. pack.py embeds identical bytes for file://.
const urls = new Map();
export function assetURL(path) {
  const encoded = globalThis.AIR_FILES?.[path];
  if (!encoded) return new URL(path, import.meta.url).href;
  if (!urls.has(path)) {
    const type =
      {
        mp3: 'audio/mpeg',
        wasm: 'application/wasm',
        js: 'text/javascript',
        mjs: 'text/javascript',
        json: 'application/json',
        html: 'text/html;charset=UTF-8',
        md: 'text/plain;charset=UTF-8',
      }[path.split('.').at(-1)] || 'application/octet-stream';
    const bin = atob(encoded);
    const data = new Uint8Array(bin.length);
    for (let i = 0; i < data.length; i++) data[i] = bin.charCodeAt(i);
    urls.set(path, URL.createObjectURL(new Blob([data], { type })));
  }
  return urls.get(path);
}
export async function jsonAsset(path) {
  const r = await fetch(assetURL(path));
  if (!r.ok) throw new Error('无法加载 ' + path + '，请检查部署目录。');
  return r.json();
}
