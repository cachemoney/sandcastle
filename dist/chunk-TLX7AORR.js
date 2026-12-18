import { createRequire } from 'node:module';

createRequire(import.meta.url);

// src/sandboxes/stdinPipe.ts
var READER_GONE = /* @__PURE__ */ new Set([
  "EPIPE",
  "EOF",
  "ECONNRESET"
]);
var endStdin = (stdin, text, onUndelivered) => {
  stdin.on("error", (error) => {
    if (!READER_GONE.has(error.code)) {
      onUndelivered(
        new Error(`couldn't write the command's stdin: ${error.message}`)
      );
    }
  });
  stdin.end(text);
};

export { endStdin };
//# sourceMappingURL=chunk-TLX7AORR.js.map
//# sourceMappingURL=chunk-TLX7AORR.js.map