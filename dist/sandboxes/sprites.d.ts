import { I as IsolatedSandboxProvider } from '../SandboxProvider-BsdIun7E.js';
import { CreateSpriteOptions } from '@fly/sprites';

/**
 * Fly.io Sprites isolated sandbox provider — wraps `@fly/sprites` into a
 * SandboxProvider.
 *
 * Usage:
 *   import { sprites } from "@ai-hero/sandcastle/sandboxes/sprites";
 *   await run({ agent: claudeCode("opus"), sandbox: sprites() });
 */

/**
 * The installed `@fly/sprites` SDK's options for creating a Sprite (`config`
 * for its size and region, `labels`, `urlSettings`, `waitForCapacity`, …),
 * without `environment`: sandbox env has one home, the `env` option.
 */
type SpritesCreateOptions = Omit<CreateSpriteOptions, "environment">;
/**
 * The options of `sprites()`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/sandboxes-sprites#spritesoptions}
 */
interface SpritesOptions {
    /** The Sprites API token, from `SPRITES_TOKEN` or `SPRITE_TOKEN` by default. */
    readonly token?: string;
    /**
     * Options passed through to the installed `@fly/sprites` SDK's
     * `createSprite()`, such as `config: { ramMB, cpus, region, storageGB }`,
     * `labels` or `waitForCapacity`. Not `environment`: the `env` option sets
     * sandbox env. Sandcastle names each Sprite itself.
     */
    readonly create?: SpritesCreateOptions;
    /** Environment variables injected by this provider. Merged at launch time with env resolver and agent provider env. */
    readonly env?: Record<string, string>;
    /** How many characters of each output stream an `exec` keeps for its `ExecResult`, 64 KiB by default. */
    readonly maxOutputTailChars?: number;
}
/**
 * Returns an isolated sandbox provider that runs each sandbox in a new Fly.io Sprite.
 *
 * @see {@link https://www.aihero.dev/sandcastle/sandboxes-sprites#sprites}
 */
declare const sprites: (options?: SpritesOptions) => IsolatedSandboxProvider;

export { type SpritesCreateOptions, type SpritesOptions, sprites };
