const fs = require('node:fs');
const { StringDecoder } = require('node:string_decoder');

// Keep only one top-level record as text at a time. Scanner dumps have
// top-level arrays of players and staff, with nested values in each record.
function readScanJson(file) {
  const fd = fs.openSync(file, 'r');
  try {
    const buffer = Buffer.allocUnsafe(256 * 1024);
    const decoder = new StringDecoder('utf8');
    let chunk = '';
    let offset = 0;
    let ended = false;

    function peek() {
      while (offset === chunk.length && !ended) {
        const size = fs.readSync(fd, buffer, 0, buffer.length, null);
        ended = size === 0;
        chunk = ended ? decoder.end() : decoder.write(buffer.subarray(0, size));
        offset = 0;
      }
      return chunk[offset];
    }

    function nextToken() {
      while (' \r\n\t'.includes(peek() ?? '\0')) offset++;
      return peek();
    }

    function take(expected) {
      if (nextToken() !== expected) throw new SyntaxError('Unexpected token in scan JSON');
      offset++;
    }

    function readValue() {
      nextToken();
      let value = '';
      let depth = 0;
      let quoted = false;
      let escaped = false;
      while (peek() !== undefined) {
        const start = offset;
        while (offset < chunk.length) {
          const char = chunk[offset];
          if (!quoted && depth === 0 && ',]}: \r\n\t'.includes(char)) {
            return JSON.parse(value + chunk.slice(start, offset));
          }
          if (quoted) {
            if (escaped) escaped = false;
            else if (char === '\\') escaped = true;
            else if (char === '"') quoted = false;
          } else if (char === '"') quoted = true;
          else if (char === '{' || char === '[') depth++;
          else if (char === '}' || char === ']') depth--;
          offset++;
        }
        value += chunk.slice(start, offset);
      }
      return JSON.parse(value);
    }

    function readArray() {
      take('[');
      const array = [];
      if (nextToken() !== ']') {
        array.push(readValue());
        while (nextToken() === ',') {
          take(',');
          array.push(readValue());
        }
      }
      take(']');
      return array;
    }

    take('{');
    const result = {};
    if (nextToken() !== '}') {
      do {
        const key = readValue();
        if (typeof key !== 'string') throw new SyntaxError('Expected a property name in scan JSON');
        take(':');
        const value = nextToken() === '[' ? readArray() : readValue();
        Object.defineProperty(result, key, { value, enumerable: true, writable: true, configurable: true });
        if (nextToken() !== ',') break;
        take(',');
      } while (true);
    }
    take('}');
    if (nextToken() !== undefined) throw new SyntaxError('Unexpected data after scan JSON');
    return result;
  } finally {
    fs.closeSync(fd);
  }
}

module.exports = { readScanJson };
