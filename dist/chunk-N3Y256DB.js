import { createRequire } from 'node:module';

createRequire(import.meta.url);

// src/sandboxes/hostEnv.ts
var SANDBOX_PROVIDER_HOST_ENV = {
  cloudflare: ["CLOUDFLARE_SANDBOX_URL", "CLOUDFLARE_SANDBOX_TOKEN"],
  daytona: ["DAYTONA_API_KEY", "DAYTONA_API_URL", "DAYTONA_TARGET"],
  e2b: ["E2B_API_KEY"],
  modal: ["MODAL_TOKEN_ID", "MODAL_TOKEN_SECRET", "MODAL_ENVIRONMENT"],
  sprites: ["SPRITES_TOKEN", "SPRITE_TOKEN"],
  vercel: [
    "VERCEL_TOKEN",
    "VERCEL_TEAM_ID",
    "VERCEL_PROJECT_ID",
    "VERCEL_OIDC_TOKEN"
  ]
};

export { SANDBOX_PROVIDER_HOST_ENV };
//# sourceMappingURL=chunk-N3Y256DB.js.map
//# sourceMappingURL=chunk-N3Y256DB.js.map