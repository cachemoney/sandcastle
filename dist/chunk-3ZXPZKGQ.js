import { createRequire } from 'node:module';

createRequire(import.meta.url);

// src/agentConfigOwnedKeys.ts
var isTable = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
var valueAt = (table, path) => path.reduce(
  (value, key) => isTable(value) && Object.hasOwn(value, key) ? value[key] : void 0,
  table
);
var findOwned = (table, owned) => owned.find(({ path }) => valueAt(table, path) !== void 0);
var ownedKeyError = (provider, key, use) => new Error(
  `${provider}(): remove \`${key}\` and use ${use} instead: that option covers it, and each setting has one home.`
);
var assertNoOwnedConfigKeys = (provider, config, owned) => {
  const found = findOwned(config, owned);
  if (found !== void 0) {
    throw ownedKeyError(provider, `config.${found.path.join(".")}`, found.use);
  }
};
var assertNoOwnedOptions = (provider, options, owned) => {
  const found = findOwned(options, owned);
  if (found !== void 0) {
    throw ownedKeyError(provider, found.path.join("."), found.use);
  }
};

export { assertNoOwnedConfigKeys, assertNoOwnedOptions };
//# sourceMappingURL=chunk-3ZXPZKGQ.js.map
//# sourceMappingURL=chunk-3ZXPZKGQ.js.map