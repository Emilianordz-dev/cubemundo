/* ============================================================================
 * Cubemundo — zip.js
 * Lector mínimo de archivos ZIP (stored + deflate) para importar paquetes de
 * texturas de Java o Bedrock sin dependencias externas.
 * ==========================================================================*/
'use strict';

(function () {
  const VC = window.VC;

  function decodeUTF8(bytes) {
    try {
      return new TextDecoder('utf-8').decode(bytes);
    } catch (e) {
      let out = '';
      for (const b of bytes) out += String.fromCharCode(b);
      return out;
    }
  }

  function sanitizePath(path) {
    return path.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+/g, '/');
  }

  class ZipArchive {
    constructor(arrayBuffer) {
      if (!(arrayBuffer instanceof ArrayBuffer)) {
        if (arrayBuffer && arrayBuffer.buffer instanceof ArrayBuffer) {
          arrayBuffer = arrayBuffer.buffer;
        } else {
          throw new Error('El archivo no es un ZIP válido.');
        }
      }
      this.buffer = arrayBuffer;
      this.bytes = new Uint8Array(arrayBuffer);
      this.view = new DataView(arrayBuffer);
      this.entries = new Map();
      this.totalUncompressed = 0;
      this.parseCentralDirectory();
    }

    parseCentralDirectory() {
      const view = this.view;
      const bytes = this.bytes;
      const sig = 0x06054b50;
      let eocd = -1;
      const min = Math.max(0, bytes.length - 65557);
      for (let i = bytes.length - 22; i >= min; i--) {
        if (view.getUint32(i, true) === sig) {
          eocd = i;
          break;
        }
      }
      if (eocd < 0) throw new Error('ZIP no válido: falta el directorio central.');
      const count = view.getUint16(eocd + 10, true);
      const cdSize = view.getUint32(eocd + 12, true);
      let offset = view.getUint32(eocd + 16, true);
      if (count === 0xffff || cdSize === 0xffffffff || offset === 0xffffffff) {
        throw new Error('ZIP64 no soportado. Usa un paquete estándar.');
      }
      if (offset + cdSize > bytes.length) {
        throw new Error('ZIP dañado: directorio fuera de rango.');
      }

      for (let i = 0; i < count; i++) {
        if (offset + 46 > bytes.length) break;
        if (view.getUint32(offset, true) !== 0x02014b50) {
          throw new Error('ZIP dañado: entrada central inválida.');
        }
        const method = view.getUint16(offset + 10, true);
        const compressedSize = view.getUint32(offset + 20, true);
        const uncompressedSize = view.getUint32(offset + 24, true);
        const nameLen = view.getUint16(offset + 28, true);
        const extraLen = view.getUint16(offset + 30, true);
        const commentLen = view.getUint16(offset + 32, true);
        const localOffset = view.getUint32(offset + 42, true);
        const nameBytes = bytes.subarray(offset + 46, offset + 46 + nameLen);
        const rawName = decodeUTF8(nameBytes);
        const name = sanitizePath(rawName);
        if (name && !name.endsWith('/')) {
          this.entries.set(name, {
            name,
            method,
            compressedSize,
            uncompressedSize,
            localOffset
          });
          this.totalUncompressed += uncompressedSize;
        }
        offset += 46 + nameLen + extraLen + commentLen;
      }
      if (this.entries.size === 0) {
        throw new Error('El ZIP no contiene archivos.');
      }
    }

    list() {
      return Array.from(this.entries.values());
    }

    has(name) {
      return this.entries.has(name);
    }

    async extract(nameOrEntry) {
      const entry = typeof nameOrEntry === 'string'
        ? this.entries.get(nameOrEntry)
        : nameOrEntry;
      if (!entry) throw new Error('Entrada ZIP no encontrada.');
      if (entry.compressedSize > 60 * 1024 * 1024) {
        throw new Error('El archivo del paquete es demasiado grande.');
      }
      const view = this.view;
      const bytes = this.bytes;
      const local = entry.localOffset;
      if (local + 30 > bytes.length || view.getUint32(local, true) !== 0x04034b50) {
        throw new Error('Entrada ZIP local inválida.');
      }
      const nameLen = view.getUint16(local + 26, true);
      const extraLen = view.getUint16(local + 28, true);
      const dataStart = local + 30 + nameLen + extraLen;
      const dataEnd = dataStart + entry.compressedSize;
      if (dataEnd > bytes.length) throw new Error('Datos ZIP truncados.');
      const compressed = bytes.subarray(dataStart, dataEnd);

      if (entry.method === 0) {
        if (entry.uncompressedSize > 30 * 1024 * 1024) {
          throw new Error('Textura demasiado grande.');
        }
        return compressed.slice();
      }
      if (entry.method === 8) {
        if (typeof DecompressionStream === 'undefined') {
          throw new Error('Este navegador no soporta descompresión ZIP. Usa Chrome, Edge o Firefox reciente.');
        }
        if (entry.uncompressedSize > 30 * 1024 * 1024) {
          throw new Error('Textura demasiado grande.');
        }
        const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        const out = await new Response(stream).arrayBuffer();
        if (out.byteLength > 30 * 1024 * 1024) {
          throw new Error('La textura supera el límite de tamaño.');
        }
        return new Uint8Array(out);
      }
      throw new Error('Compresión ZIP no soportada (método ' + entry.method + ').');
    }
  }

  VC.ZipArchive = ZipArchive;
})();
