import { createRequire } from 'node:module';
import { randomUUID } from 'crypto';
import { once } from 'events';

createRequire(import.meta.url);
var ABORTED = /* @__PURE__ */ Symbol("aborted");
var SETTLED = /* @__PURE__ */ Symbol("settled");
var abortable = async (signal, start) => {
  if (signal === void 0) {
    return start().result;
  }
  signal.throwIfAborted();
  const { result, kill } = start();
  const stopListening = new AbortController();
  const aborted = once(signal, "abort", { signal: stopListening.signal }).then(() => ABORTED).catch(() => SETTLED);
  try {
    const first = await Promise.race([result, aborted]);
    if (first !== ABORTED && first !== SETTLED) {
      return first;
    }
  } finally {
    stopListening.abort();
  }
  result.catch(() => void 0);
  await kill().catch(() => void 0);
  signal.throwIfAborted();
  throw new Error("unreachable: the signal has aborted");
};
var MARKER = "SANDCASTLE_EXEC_ID";
var shellEscape = (s) => `'${s.replaceAll("'", String.raw`'\''`)}'`;
var cancelledFile = (id) => `/tmp/.sandcastle-cancelled-${id}`;
var guarded = (command, id) => `[ ! -e ${cancelledFile(id)} ] || exit 137
${command}`;
var killScript = (id) => [
  `touch ${cancelledFile(id)} 2>/dev/null`,
  "cd /proc || exit 0",
  "n=0",
  'while [ "$n" -lt 50 ]; do',
  "  found=",
  "  for p in [0-9]*; do",
  `    if tr '\\0' '\\n' < "$p/environ" 2>/dev/null | grep -qx '${MARKER}=${id}'; then`,
  '      kill -9 "$p" 2>/dev/null && found=1',
  "    fi",
  "  done",
  '  [ -n "$found" ] || break',
  "  n=$((n + 1))",
  "done"
].join("\n");
var killMarked = async (run, id, ranAsRoot) => {
  const script = killScript(id);
  await Promise.all(
    [ranAsRoot, !ranAsRoot].map(
      async (sudo) => run(script, { sudo }).catch(() => void 0)
    )
  );
};
var abortableInSandbox = async (command, { signal, sudo }, { start, run }) => {
  if (signal === void 0) {
    return start(command, void 0);
  }
  const id = randomUUID();
  return abortable(signal, () => ({
    result: start(guarded(command, id), { [MARKER]: id }),
    kill: async () => killMarked(run, id, sudo === true)
  }));
};
var markedCommand = (command, env) => {
  if (env === void 0) {
    return command;
  }
  const assignments = Object.entries(env).map(
    ([name, value]) => `${name}=${shellEscape(value)}`
  );
  return `env ${assignments.join(" ")} sh -c ${shellEscape(command)}`;
};

export { abortable, abortableInSandbox, markedCommand };
//# sourceMappingURL=chunk-OFI4RFBL.js.map
//# sourceMappingURL=chunk-OFI4RFBL.js.map