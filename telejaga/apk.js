/* Static APK inspection: reads AndroidManifest.xml out of the zip and lists what the app asks for.
   Nothing is installed or executed. All offsets come from an untrusted file, so every read is bounds-checked by DataView. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TeleApk = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const MAX_MANIFEST = 8 * 1024 * 1024; // stops decompression bombs

  // permission suffix -> [level, plain meaning]
  const RISKY = {
    BIND_ACCESSIBILITY_SERVICE: ['high', 'Can read and control the screen, including bank apps'],
    RECEIVE_SMS: ['high', 'Can intercept incoming SMS, including OTPs'],
    READ_SMS: ['high', 'Can read all SMS, including OTPs'],
    BIND_NOTIFICATION_LISTENER_SERVICE: ['high', 'Can read all notifications'],
    BIND_DEVICE_ADMIN: ['high', 'Can become a device admin and resist removal'],
    SYSTEM_ALERT_WINDOW: ['high', 'Can cover other apps with a fake screen'],
    REQUEST_INSTALL_PACKAGES: ['high', 'Can install other apps'],
    SEND_SMS: ['high', 'Can send SMS from your number'],
    READ_CONTACTS: ['medium', 'Can copy your contacts'],
    READ_CALL_LOG: ['medium', 'Can read your call history'],
    CALL_PHONE: ['medium', 'Can make calls by itself'],
    READ_PHONE_STATE: ['medium', 'Can read phone and SIM details'],
    RECORD_AUDIO: ['medium', 'Can record audio'],
    CAMERA: ['medium', 'Can use the camera'],
    ACCESS_FINE_LOCATION: ['medium', 'Can see your exact location'],
    MANAGE_EXTERNAL_STORAGE: ['medium', 'Can read all files'],
  };

  async function inflate(data) {
    const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const parts = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > MAX_MANIFEST) { reader.cancel().catch(() => {}); throw new Error('manifest too large'); }
      parts.push(value);
    }
    const out = new Uint8Array(total);
    let at = 0;
    for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
  }

  /** Walk the zip directory. visit(name, offset, flags) returns true to stop. */
  function walk(bytes, visit) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let end = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { end = i; break; }
    if (end < 0) throw new Error('no zip directory');
    const count = v.getUint16(end + 10, true);
    let p = v.getUint32(end + 16, true);
    const text = new TextDecoder();
    for (let i = 0; i < count; i++) {
      if (v.getUint32(p, true) !== 0x02014b50) throw new Error('bad zip directory');
      const nameLen = v.getUint16(p + 28, true);
      if (visit(text.decode(bytes.subarray(p + 46, p + 46 + nameLen)), p, v.getUint16(p + 8, true), v)) return;
      p += 46 + nameLen + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
  }

  async function readEntry(bytes, wanted) {
    let found = null;
    walk(bytes, (name, p, flags, v) => {
      if (name !== wanted) return false;
      found = { method: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), local: v.getUint32(p + 42, true), v };
      return true;
    });
    if (!found) throw new Error('entry not found');
    const { method, size, local, v } = found;
    const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    const data = bytes.subarray(start, start + size);
    if (method === 0) return data.slice(0, MAX_MANIFEST);
    if (method === 8) return inflate(data);
    throw new Error('unknown compression');
  }

  const PROGRAM = /\.(apk|xapk|apks|exe|scr|msi|bat|cmd|com|pif|vbs|vbe|js|jse|wsf|hta|ps1|lnk|jar|dmg|pkg|iso)$/i;
  /** Names only: nothing in the archive is unpacked. */
  function listZip(bytes) {
    const programs = [];
    let count = 0, locked = false, macros = false;
    walk(bytes, (name, p, flags) => {
      if (name.endsWith('/')) return false;
      count++;
      if (flags & 1) locked = true;
      if (/(^|\/)vbaProject\.bin$/i.test(name)) macros = true;
      if (PROGRAM.test(name.trim())) programs.push(name.slice(0, 120));
      return false;
    });
    return { count, locked, macros, programs };
  }

  /** Android binary XML -> { packageName, permissions } */
  function parseManifest(bytes) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const u16 = (o) => v.getUint16(o, true), u32 = (o) => v.getUint32(o, true);
    if (u16(0) !== 0x0003) throw new Error('not binary xml');
    let strings = () => '';
    let packageName = '';
    const permissions = new Set();
    let at = u16(2);
    while (at + 8 <= bytes.length) {
      const type = u16(at), head = u16(at + 2), size = u32(at + 4);
      if (size < 8) break;
      if (type === 0x0001) {
        const pool = at, count = u32(at + 8), utf8 = (u32(at + 16) & 0x100) !== 0, base = at + u32(at + 20);
        strings = (i) => {
          if (i >= count) return '';
          let o = base + u32(pool + head + i * 4);
          if (utf8) {
            o += bytes[o] & 0x80 ? 2 : 1;
            let len = bytes[o++];
            if (len & 0x80) len = ((len & 0x7f) << 8) | bytes[o++];
            return new TextDecoder().decode(bytes.subarray(o, o + len));
          }
          let len = u16(o); o += 2;
          if (len & 0x8000) { len = ((len & 0x7fff) << 16) | u16(o); o += 2; }
          return new TextDecoder('utf-16le').decode(bytes.subarray(o, o + Math.min(len, 4096) * 2));
        };
      } else if (type === 0x0102) {
        const ext = at + head, tag = strings(u32(ext + 4)), first = ext + u16(ext + 8), step = u16(ext + 10), n = u16(ext + 12);
        for (let i = 0; i < n; i++) {
          const a = first + i * step, name = strings(u32(a + 4));
          const value = bytes[a + 15] === 0x03 ? strings(u32(a + 16)) : '';
          if (tag === 'manifest' && name === 'package') packageName = value;
          // Attribute names can be stripped by packers, so go by the value instead.
          else if (/^[\w.]+\.permission\.[A-Z0-9_]+$/.test(value)) permissions.add(value);
        }
      }
      at += size;
    }
    return { packageName, permissions: [...permissions] };
  }

  async function inspectApk(bytes) {
    const m = parseManifest(await readEntry(bytes, 'AndroidManifest.xml'));
    const risky = m.permissions.map((p) => p.split('.').pop()).filter((p) => Object.hasOwn(RISKY, p))
      .map((p) => ({ name: p, level: RISKY[p][0], why: RISKY[p][1] }))
      .sort((a, b) => (a.level > b.level ? 1 : a.level < b.level ? -1 : 0));
    return { ...m, risky };
  }
  return { inspectApk, parseManifest, readEntry, listZip };
});
