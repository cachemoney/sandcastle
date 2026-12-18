import { createRequire } from 'node:module';
import { StringDecoder } from 'string_decoder';

createRequire(import.meta.url);
var dropCarriageReturn = (line) => line.endsWith("\r") ? line.slice(0, -1) : line;
var forEachLine = (stream, onLine) => {
  const decoder = new StringDecoder("utf8");
  let partial = "";
  const take = (text) => {
    const lines = (partial + text).split("\n");
    partial = lines.pop() ?? "";
    for (const line of lines) {
      onLine(dropCarriageReturn(line));
    }
  };
  stream.on("data", (chunk) => {
    take(typeof chunk === "string" ? chunk : decoder.write(chunk));
  });
  stream.on("end", () => {
    take(decoder.end());
    if (partial !== "") {
      const last = partial;
      partial = "";
      onLine(dropCarriageReturn(last));
    }
  });
};

export { forEachLine };
//# sourceMappingURL=chunk-Z26UMIFH.js.map
//# sourceMappingURL=chunk-Z26UMIFH.js.map