import { a as BindMountSandboxProviderConfig, B as BindMountSandboxProvider, b as IsolatedSandboxProviderConfig, I as IsolatedSandboxProvider, c as BindMountSandboxHandle, S as SandboxProvider, E as ExecResult } from './SandboxProvider-BsdIun7E.js';
export { A as AnySandboxProvider, d as BindMountCreateOptions, e as InteractiveExecOptions, f as IsolatedCreateOptions, g as IsolatedSandboxHandle, h as NoSandboxHandle, N as NoSandboxProvider } from './SandboxProvider-BsdIun7E.js';
import { StandardSchemaV1 } from '@standard-schema/spec';
export { M as MountConfig } from './MountConfig-BrvgJmBS.js';

/**
 * Branch strategy types — where a run's commits land.
 */
/**
 * The branch strategy that commits straight to the host's current branch.
 *
 * @see {@link https://www.aihero.dev/sandcastle/branch-strategy-types#headbranchstrategy}
 */
interface HeadBranchStrategy {
    readonly type: "head";
}
/**
 * The branch strategy that commits on a temporary branch, then merges it into `HEAD`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/branch-strategy-types#mergetoheadbranchstrategy}
 */
interface MergeToHeadBranchStrategy {
    readonly type: "merge-to-head";
}
/**
 * The branch strategy that commits on a branch you name.
 *
 * @see {@link https://www.aihero.dev/sandcastle/branch-strategy-types#namedbranchstrategy}
 */
interface NamedBranchStrategy {
    readonly type: "branch";
    readonly branch: string;
    /** The git ref a new branch starts from, `HEAD` by default. */
    readonly baseBranch?: string;
}
/**
 * The branch strategies a bind-mount sandbox provider accepts.
 *
 * @see {@link https://www.aihero.dev/sandcastle/branch-strategy-types#bindmountbranchstrategy}
 */
type BindMountBranchStrategy = HeadBranchStrategy | MergeToHeadBranchStrategy | NamedBranchStrategy;
/**
 * The branch strategies an isolated sandbox provider accepts.
 *
 * @see {@link https://www.aihero.dev/sandcastle/branch-strategy-types#isolatedbranchstrategy}
 */
type IsolatedBranchStrategy = MergeToHeadBranchStrategy | NamedBranchStrategy;
/**
 * The branch strategies the no-sandbox provider accepts.
 *
 * @see {@link https://www.aihero.dev/sandcastle/branch-strategy-types#nosandboxbranchstrategy}
 */
type NoSandboxBranchStrategy = HeadBranchStrategy | MergeToHeadBranchStrategy | NamedBranchStrategy;
/**
 * Where a run's commits land: on `HEAD`, merged into `HEAD`, or on a named branch.
 *
 * @see {@link https://www.aihero.dev/sandcastle/branch-strategy-types#branchstrategy}
 */
type BranchStrategy = BindMountBranchStrategy | IsolatedBranchStrategy | NoSandboxBranchStrategy;

/**
 * Creates a bind-mount sandbox provider from your own `create` function.
 *
 * @see {@link https://www.aihero.dev/sandcastle/sandbox-provider-api#createbindmountsandboxprovider}
 */
declare const createBindMountSandboxProvider: (config: BindMountSandboxProviderConfig) => BindMountSandboxProvider;
/**
 * Creates an isolated sandbox provider from your own `create` function.
 *
 * @see {@link https://www.aihero.dev/sandcastle/sandbox-provider-api#createisolatedsandboxprovider}
 */
declare const createIsolatedSandboxProvider: (config: IsolatedSandboxProviderConfig) => IsolatedSandboxProvider;

/**
 * Session JSONL transfer primitives.
 *
 * The transfer functions are pure: they take a JSONL string and the source/
 * target cwds, and return the rewritten JSONL string. Call sites do their own
 * file I/O (reading the source, writing the destination). Per ADR 0012, the
 * cwd rewrite is specific to each agent's JSONL format, so each agent owns
 * its own transfer function.
 */

/**
 * Where a session was found on the host by its id, and the directory searched.
 *
 * @see {@link https://www.aihero.dev/sandcastle/session-api#hostsessionlookup}
 */
interface HostSessionLookup {
    /** Absolute path to the located session file, or `undefined` when none was found. */
    readonly path: string | undefined;
    /** The host directory that was searched. */
    readonly searchedRoot: string;
}
/**
 * Returns the directory name Claude Code gives the sessions of `cwd`, under `~/.claude/projects/`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/session-api#encodeprojectpath}
 */
declare const encodeProjectPath: (cwd: string) => string;
/**
 * Returns the host path of a Claude Code session file.
 *
 * @see {@link https://www.aihero.dev/sandcastle/session-api#claudehostsessionpath}
 */
declare const claudeHostSessionPath: (cwd: string, id: string, projectsDir?: string) => string;
/**
 * Returns the path of a Claude Code session file inside a sandbox.
 *
 * @see {@link https://www.aihero.dev/sandcastle/session-api#claudesandboxsessionpath}
 */
declare const claudeSandboxSessionPath: (cwd: string, id: string, projectsDir: string) => string;
/**
 * Finds a Claude Code session on the host by its id, whatever directory it belongs to.
 *
 * @see {@link https://www.aihero.dev/sandcastle/session-api#findclaudesessiononhost}
 */
declare const findClaudeSessionOnHost: (id: string, projectsDir?: string) => Promise<HostSessionLookup>;
/**
 * Rewrites a Claude Code session so it belongs to another directory.
 *
 * @see {@link https://www.aihero.dev/sandcastle/session-api#transferclaudesession}
 */
declare const transferClaudeSession: (jsonl: string, fromCwd: string, toCwd: string) => string;
/**
 * Finds a Codex session on the host by its id.
 *
 * @see {@link https://www.aihero.dev/sandcastle/session-api#findcodexsessiononhost}
 */
declare const findCodexSessionOnHost: (id: string, sessionsDir?: string) => Promise<HostSessionLookup>;
/**
 * Rewrites a Codex session so it belongs to another directory.
 *
 * @see {@link https://www.aihero.dev/sandcastle/session-api#transfercodexsession}
 */
declare const transferCodexSession: (jsonl: string, fromCwd: string, toCwd: string) => string;

/**
 * How full an iteration's context window got: the input tokens of its last model call.
 *
 * @see {@link https://www.aihero.dev/sandcastle/run#contextwindow}
 */
interface ContextWindow {
    /** Input tokens of the last model call, cached and uncached together. */
    readonly tokens: number;
    /** The model's context window size, only when the agent itself reports it. */
    readonly limit?: number;
}

/**
 * A non-empty reasoning effort value advertised by the model.
 */
type ReasoningEffort = string;
/**
 * A path that is guaranteed to be absolute and normalized (though it is not guaranteed to be canonicalized or exist on the filesystem).
 *
 * IMPORTANT: When deserializing an `AbsolutePathBuf`, a base path must be set using [AbsolutePathBufGuard::new]. If no base path is set, the deserialization will fail unless the path being deserialized is already absolute.
 */
type AbsolutePathBuf = string;
/**
 * Determines the conditions under which the user is consulted to approve running the command proposed by Codex.
 */
type AskForApproval = "on-request" | {
    granular: GranularApprovalConfig;
} | "never";
/**
 * Configures who approval requests are routed to for review. Examples include sandbox escapes, blocked network access, MCP approval prompts, and ARC escalations. Defaults to `user`. `auto_review` uses a carefully prompted subagent to gather relevant context and apply a risk-based decision framework before approving or denying the request. The legacy value `guardian_subagent` is accepted for compatibility.
 */
type ApprovalsReviewer = "user" | "auto_review" | "guardian_subagent";
type AppToolApproval = "auto" | "prompt" | "writes" | "approve";
/**
 * A model-facing surface on which a tool can be exposed.
 */
type ToolExposureSurface = "code_mode" | "deferred" | "direct";
/**
 * Selected microphone inputs. Scalars preserve existing single-channel configuration.
 */
type MicrophoneChannels = number | number[];
type CircuitBreakAction = "default" | "strict";
type AllowDenyRequirementToml = "allow" | "deny";
/**
 * Determine where Codex should store CLI auth credentials.
 */
type AuthCredentialsStoreMode = "file" | "keyring" | "auto" | "ephemeral";
type ThreadStoreToml = {
    type: "local";
    [k: string]: unknown;
};
type FeatureTomlFor_AsyncCompactionConfigToml = boolean | AsyncCompactionConfigToml;
type FeatureTomlFor_CodeModeConfigToml = boolean | CodeModeConfigToml;
type FeatureTomlFor_CodeModeHostConfigToml = boolean | CodeModeHostConfigToml;
type FeatureTomlFor_ContextManagementConfigToml = boolean | ContextManagementConfigToml;
type FeatureTomlFor_CurrentTimeReminderConfigToml = boolean | CurrentTimeReminderConfigToml;
type CurrentTimeSource = "system" | "external";
/**
 * Which inference boundaries may receive current-time reminders.
 */
type CurrentTimeReminderDeliveryMode = "any_inference" | "after_user_or_tool_output";
type FeatureTomlFor_GuardianV2ConfigToml = boolean | GuardianV2ConfigToml;
/**
 * Legacy classifier modes retained for configuration and model-catalog compatibility.
 */
type AsyncClassifierMode = "snapshot" | "conversation";
/**
 * Optional conversation sources available to the Guardian v2 classifier.
 */
type GuardianV2TranscriptSource = "tool_calls" | "tool_outputs" | "reasoning";
/**
 * Transcript encoding shared by rendering, provenance instructions and budget recovery.
 */
type TranscriptFormat = "line" | "json";
type FeatureTomlFor_GuardianV3ConfigToml = boolean | GuardianV3ConfigToml;
type FeatureTomlFor_MultiAgentV2ConfigToml = boolean | MultiAgentV2ConfigToml;
type FeatureTomlFor_NetworkProxyConfigToml = boolean | NetworkProxyConfigToml;
/**
 * Authentication formats supported by declarative credential providers.
 */
type CredentialAuthMethod = "bearer" | "token" | "basic" | "header";
type NetworkProxyDomainPermissionToml = "allow" | "deny";
type NetworkProxyModeToml = "limited" | "full";
type NetworkProxyUnixSocketPermissionToml = "allow" | "deny";
type FeatureTomlFor_NonPrefixedMcpToolNamesConfigToml = boolean | NonPrefixedMcpToolNamesConfigToml;
type FeatureTomlFor_RolloutBudgetConfigToml = boolean | RolloutBudgetConfigToml;
type FeatureTomlFor_RuntimeAgentInstancesConfigToml = boolean | RuntimeAgentInstancesConfigToml;
type RuntimeAuthMode = "dual_header" | "assertion_only";
type FeatureTomlFor_SleepToolConfigToml = boolean | SleepToolConfigToml;
/**
 * How the sleep tool is selected when its feature gate is enabled.
 */
type SleepToolMode = "model_driven" | "always_on";
type FeatureTomlFor_TokenBudgetConfigToml = boolean | TokenBudgetConfigToml;
type UriBasedFileOpener = ("vscode" | "vscode-insiders" | "windsurf" | "cursor") | "none";
/**
 * Backward-compatible shape for ChatGPT workspace login restrictions in config.toml.
 */
type ForcedChatgptWorkspaceIds = string | string[];
type ForcedLoginMethod = "chatgpt" | "api";
type HistoryPersistence = "save-all" | "none";
type HookHandlerConfig = {
    /**
     * Approximate token threshold for spilling this hook's `additionalContext` to disk. Unset uses 2,500 tokens; `0` disables spilling for this hook. The threshold is evaluated against the original context; a spilled preview also includes recovery metadata.
     */
    additionalContextLimit?: number;
    async?: boolean;
    command: string;
    commandWindows?: string;
    /**
     * Failure policy for synchronous hooks that support blocking. Defaults to continue; block applies the event's blocking behavior on failure.
     */
    onFailure?: HookFailurePolicy;
    statusMessage?: string;
    timeout?: number;
    type: "command";
    [k: string]: unknown;
} | {
    input?: {
        [k: string]: unknown;
    };
    /**
     * Failure policy for MCP hooks that support blocking. Defaults to continue; block applies the event's blocking behavior on failure.
     */
    onFailure?: HookFailurePolicy;
    server: string;
    statusMessage?: string;
    timeout?: number;
    tool: string;
    type: "mcp_tool";
    [k: string]: unknown;
} | {
    type: "prompt";
    [k: string]: unknown;
} | {
    type: "agent";
    [k: string]: unknown;
};
type HookFailurePolicy = "continue" | "block";
type MarketplaceSourceType = "git" | "local";
/**
 * Token endpoint authentication selected by a confidential EMA client registration.
 */
type McpEmaTokenEndpointAuthMethod = "client_secret_basic" | "client_secret_post";
/**
 * Determine where Codex should store and read MCP credentials.
 */
type OAuthCredentialsStoreMode = "auto" | "file" | "keyring";
/**
 * Authentication flow for an HTTP MCP server. Explicit credentials take precedence for OAuth and ChatGPT; EMA rejects alternate credentials and fallback.
 */
type McpServerAuth = "oauth" | "chatgpt" | "ema_auth";
type LegacyAppPathString = string;
type McpServerEnvVar = string | {
    name: string;
    source?: string;
};
/**
 * Readiness needed before startup can expose this server's tools to the model.
 */
type McpStartupReadiness = "connection" | "catalog";
type MemoryVersion = "v1" | "v2";
/**
 * Selects which part of the active context is charged against `model_auto_compact_token_limit`.
 */
type AutoCompactTokenLimitScope = "total" | "body_after_prefix";
/**
 * Remote context-compaction protocols supported by a model provider.
 */
type RemoteCompactionSupport = "unsupported" | "v2";
type GatewayOAuthConfig = GatewayOAuthSettings | {
    /**
     * Command that prints a gateway access token.
     */
    credential_export: CredentialExportConfig;
    delivery?: GatewayOAuthDelivery;
};
type OAuthCredentialsStore = "keyring" | "file";
type GatewayOAuthDelivery = {
    kind: "header";
    name: string;
    scheme?: string;
} | {
    kind: "cookie";
    name: string;
};
/**
 * Wire protocol that the provider speaks.
 */
type WireApi = "responses";
/**
 * A summary of the reasoning performed by the model. This can be useful for debugging and understanding the model's reasoning process. See https://platform.openai.com/docs/guides/reasoning?api-mode=responses#reasoning-summaries
 */
type ReasoningSummary = ("auto" | "concise" | "detailed") | "none";
/**
 * Controls output length/detail on GPT-5 models via the Responses API. Serialized with lowercase values to match the OpenAI API.
 */
type Verbosity = "low" | "medium" | "high";
/**
 * Which OTEL exporter to use.
 */
type OtelExporterKind = ("none" | "statsig") | {
    "otlp-http": {
        endpoint: string;
        headers?: {
            [k: string]: string;
        };
        protocol: OtelHttpProtocol;
        tls?: OtelTlsConfig;
    };
} | {
    "otlp-grpc": {
        endpoint: string;
        headers?: {
            [k: string]: string;
        };
        tls?: OtelTlsConfig;
    };
};
type OtelHttpProtocol = "binary" | "json";
/**
 * Deprecated: `friendly` and `pragmatic` no longer select a style.
 */
type Personality = "none" | "friendly" | "pragmatic";
type SandboxMode = "read-only" | "workspace-write" | "danger-full-access";
type WebSearchContextSize = "low" | "medium" | "high";
/**
 * Preferred layout for the resume/fork session picker.
 */
type SessionPickerViewMode = "comfortable" | "dense";
type WebSearchMode = "disabled" | "cached" | "indexed" | "live";
type WindowsSandboxModeToml = "elevated" | "unelevated" | "mxc";
/**
 * Represents the trust level for a project directory. This determines the approval policy and sandbox mode applied.
 */
type TrustLevel = "trusted" | "untrusted";
type RealtimeTransport = "webrtc" | "websocket";
type RealtimeWsMode = "conversational" | "transcription";
type RealtimeConversationVersion = "v1" | "v2" | "v3";
type RealtimeVoice = "alloy" | "arbor" | "ash" | "aube" | "ballad" | "breeze" | "bubbie" | "cedar" | "coral" | "cove" | "echo" | "ember" | "haetsal" | "hanul" | "himari" | "juniper" | "leher" | "maple" | "marin" | "miko" | "neer" | "porto" | "rindo" | "rio" | "rivage" | "sage" | "selva" | "shimmer" | "sol" | "sonna" | "spruce" | "tinta" | "vale" | "verse" | "viola";
type ResponseProcessMode = "streaming" | "after_complete_response";
/**
 * Policy for building the `env` when spawning a process via shell-like tools.
 */
type ShellEnvironmentPolicyToml = {
    /**
     * Legacy list of regular expressions to exclude.
     */
    exclude?: string[];
    experimental_use_profile?: boolean;
    /**
     * Pattern actions used by the canonical table representation.
     *
     * Ordinary config keeps accepting the legacy arrays above during the migration. Requirements will accept only this keyed form, keeping array compatibility isolated so the legacy fields can be deprecated later. Pattern keys merge case-insensitively across config layers, matching how the resulting patterns match environment variable names.
     */
    filters?: {
        [k: string]: ShellEnvironmentPolicyFilter;
    };
    ignore_default_excludes?: boolean;
    /**
     * Legacy list of regular expressions to include.
     */
    include_only?: string[];
    inherit?: ShellEnvironmentPolicyInherit;
    set?: {
        [k: string]: string;
    };
};
/**
 * Assigns a shell environment variable pattern to the include-only or exclude set. Includes do not re-add variables removed by another exclude pattern.
 */
type ShellEnvironmentPolicyFilter = "include" | "exclude";
type ShellEnvironmentPolicyInherit = "core" | "all" | "none";
type ToolSuggestDiscoverableType = "connector" | "plugin";
/**
 * Last selected grouping in Agent Command Center.
 */
type AgentsOverviewGrouping = "project" | "status" | "model";
/**
 * Controls whether the TUI uses the terminal's alternate screen buffer.
 *
 * - `auto` (default): Use alternate screen mode. - `always`: Always use alternate screen mode. - `never`: Never use alternate screen mode. Runs in inline mode, preserving scrollback.
 *
 * The CLI flag `--no-alt-screen` can override this setting at runtime.
 */
type AltScreenMode = "auto" | "always" | "never";
/**
 * When mouse selections are copied on release.
 */
type CopyOnSelect = "auto" | "always" | "never";
/**
 * One action binding value in config.
 *
 * This accepts either:
 *
 * 1. A single key or chord string (`"ctrl-a"` or `"ctrl-x ctrl-s"`). 2. A list of alternative bindings (`["ctrl-a", "ctrl-x ctrl-s"]`).
 *
 * An empty list explicitly unbinds the action in that scope. Because an explicit empty list is still a configured value, runtime resolution must not fall through to global or built-in defaults for that action.
 */
type KeybindingsSpec = string | string[];
type NotificationCondition = "unfocused" | "always";
type NotificationMethod = "auto" | "osc9" | "osc777" | "bel";
type Notifications = boolean | string[];
type TuiPetAnchor = "composer" | "screen-bottom";
/**
 * Working directory to use when resuming or forking a session.
 */
type ResumeCwdMode = "current" | "session";
/**
 * Right-click text paste when the fullscreen TUI has no selection.
 */
type RightClickPaste = "auto" | "on" | "off";
/**
 * An explicit default overrides an MCP provider from a lower configuration layer.
 */
type StatusLineSelection = BuiltinStatusLine | StatusLineProviderId;
type BuiltinStatusLine = "default";
/**
 * Base config deserialized from ~/.codex/config.toml.
 */
interface CodexConfigToml {
    /**
     * Agent-related settings (thread limits, etc.).
     */
    agents?: AgentsToml;
    /**
     * Whether the model may request a login shell for shell-based tools. Default to `true`
     *
     * If `true`, the model may request a login shell (`login = true`), and omitting `login` defaults to using a login shell. If `false`, the model can never use a login shell: `login = true` requests are rejected, and omitting `login` defaults to a non-login shell.
     */
    allow_login_shell?: boolean;
    /**
     * Allow macOS sandbox writable roots at or beneath CODEX_HOME to traverse symlinks. Read only from the host's user config at startup; defaults to false. This grants no write access by itself, but trusts symlink targets even if they change between commands or lie outside CODEX_HOME. This setting has no effect on Linux or Windows.
     */
    allow_symlinked_codex_home?: boolean;
    /**
     * When `enabled` is `false`, disables OpenAI analytics across Codex product surfaces on this machine. Custom OTLP metrics exporters are controlled by `otel.metrics_exporter`. When unset, the default depends on the client.
     */
    analytics?: AnalyticsConfigToml;
    /**
     * Default approval policy for executing commands.
     */
    approval_policy?: AskForApproval;
    /**
     * Configures who approval requests are routed to for review once they have been escalated. This does not disable separate safety checks such as ARC.
     */
    approvals_reviewer?: ApprovalsReviewer;
    /**
     * Settings for app-specific controls.
     */
    apps?: AppsConfigToml;
    /**
     * Optional product SKU forwarded on host-owned Codex Apps MCP requests.
     */
    apps_mcp_product_sku?: string;
    /**
     * Machine-local realtime audio device preferences used by realtime voice.
     */
    audio?: RealtimeAudioToml;
    /**
     * Optional policy instructions for the guardian auto-reviewer.
     */
    auto_review?: AutoReviewToml;
    /**
     * Maximum poll window for background terminal output (`write_stdin`), in milliseconds. Default: `300000` (5 minutes).
     */
    background_terminal_max_timeout?: number;
    browser_use?: BrowserUseConfigToml;
    /**
     * Base URL for requests to ChatGPT (as opposed to the OpenAI API).
     */
    chatgpt_base_url?: string;
    /**
     * When `true`, checks for Codex updates on startup and surfaces update prompts. Set to `false` only if your Codex updates are centrally managed. Defaults to `true`.
     */
    check_for_update_on_startup?: boolean;
    /**
     * Preferred backend for storing CLI auth credentials. file (default): Use a file in the Codex home directory. keyring: Use an OS-specific keyring service. auto: Use the keyring if available, otherwise use a file.
     */
    cli_auth_credentials_store?: AuthCredentialsStoreMode;
    /**
     * Cloud-owned feature settings.
     */
    cloud?: CloudToml;
    /**
     * Code Mode session settings.
     */
    code_mode?: CodeModeToml;
    /**
     * Compact prompt used for history compaction.
     */
    compact_prompt?: string;
    computer_use?: ComputerUseConfigToml;
    /**
     * Default Daybreak preference for new threads and non-interactive turns.
     */
    daybreak?: boolean;
    /**
     * Default permissions profile to apply. Names starting with `:` refer to built-in profiles; other names are resolved from the `[permissions]` table.
     */
    default_permissions?: string;
    /**
     * Opaque desktop settings stored alongside the rest of config.toml.
     */
    desktop?: {
        [k: string]: unknown;
    };
    /**
     * Developer instructions inserted as a `developer` role message.
     */
    developer_instructions?: string;
    /**
     * Legacy fallback for `tui.disable_paste_burst`. Prefer the setting under `[tui]`.
     */
    disable_paste_burst?: boolean;
    experimental_compact_prompt_file?: AbsolutePathBuf;
    /**
     * Experimental / do not use. Replaces the built-in realtime start instructions inserted into developer messages when realtime becomes active.
     */
    experimental_realtime_start_instructions?: string;
    /**
     * Experimental / do not use. Overrides only the WebRTC realtime call creation base URL. This is separate from `experimental_realtime_ws_base_url` because WebRTC call creation is HTTP, while sideband control is websocket.
     */
    experimental_realtime_webrtc_call_base_url?: string;
    /**
     * Experimental / do not use. Overrides only the realtime conversation websocket transport instructions (the `Op::RealtimeConversation` `/ws` session.update instructions) without changing normal prompts.
     */
    experimental_realtime_ws_backend_prompt?: string;
    /**
     * Experimental / do not use. Overrides only the realtime conversation websocket transport base URL (the `Op::RealtimeConversation` `/v1/realtime` connection) without changing normal provider HTTP requests.
     */
    experimental_realtime_ws_base_url?: string;
    /**
     * Experimental / do not use. Selects the realtime websocket model/snapshot used for the `Op::RealtimeConversation` connection.
     */
    experimental_realtime_ws_model?: string;
    /**
     * Experimental / do not use. Replaces the synthesized realtime startup context appended to websocket session instructions. An empty string disables startup context injection entirely.
     */
    experimental_realtime_ws_startup_context?: string;
    /**
     * Experimental / do not use. Selects the thread store implementation.
     */
    experimental_thread_store?: ThreadStoreToml;
    experimental_use_unified_exec_tool?: boolean;
    /**
     * Centralized feature flags (new). Prefer this over individual toggles.
     */
    features?: {
        agent_message_board?: boolean;
        agent_message_board_mcp?: boolean;
        analytics_plan_history?: boolean;
        api_key_cyber_access_programs?: boolean;
        api_key_model_discovery?: boolean;
        app_server_websocket_compression?: boolean;
        apply_patch_freeform?: boolean;
        apply_patch_preserve_line_endings?: boolean;
        apply_patch_streaming_events?: boolean;
        apps?: boolean;
        apps_early_resource_discovery?: boolean;
        apps_mcp_path_override?: boolean | {
            enabled?: boolean;
            path?: string;
        };
        async_compaction?: FeatureTomlFor_AsyncCompactionConfigToml;
        async_compaction_root_only?: boolean;
        auth_elicitation?: boolean;
        background_paginated_rollout_migration?: boolean;
        bedrock_setup_wizard?: boolean;
        browser_annotation_api?: boolean;
        browser_use?: boolean;
        browser_use_external?: boolean;
        browser_use_full_cdp_access?: boolean;
        catalog_apps_instructions?: boolean;
        chronicle?: boolean;
        cli_daybreak?: boolean;
        cli_resume_account_check?: boolean;
        code_mode?: FeatureTomlFor_CodeModeConfigToml;
        code_mode_buffered_exec?: boolean;
        code_mode_host?: FeatureTomlFor_CodeModeHostConfigToml;
        code_mode_host_grpc?: boolean;
        code_mode_host_output_truncation?: boolean;
        code_mode_interrupt?: boolean;
        code_mode_only?: boolean;
        code_mode_only_strict_3p_tools?: boolean;
        code_mode_prewarm?: boolean;
        code_mode_tool_description_first?: boolean;
        code_mode_tool_search?: boolean;
        codex_apps_mcp_2026_07_28?: boolean;
        codex_git_commit?: boolean;
        codex_hooks?: boolean;
        collab?: boolean;
        collaboration_modes?: boolean;
        command_sessions_world_state?: boolean;
        compaction_image_budget?: boolean;
        computer_use?: boolean;
        concurrent_reasoning_summaries?: boolean;
        connector_tool_result_passthrough?: boolean;
        connectors?: boolean;
        content_item_kinds?: boolean;
        context_management?: FeatureTomlFor_ContextManagementConfigToml;
        credential_masking?: boolean;
        critical_path_timing?: boolean;
        current_time_reminder?: FeatureTomlFor_CurrentTimeReminderConfigToml;
        cwd_relative_turn_diffs?: boolean;
        daemon_auto_start?: boolean;
        daemon_updates?: boolean;
        daybreak_program_propagation?: boolean;
        default_mode_request_user_input?: boolean;
        defer_mailbox_preemption?: boolean;
        deferred_executor?: boolean;
        deferred_tool_world_state?: boolean;
        elevated_windows_sandbox?: boolean;
        enable_experimental_windows_sandbox?: boolean;
        enable_fanout?: boolean;
        enable_mcp_apps?: boolean;
        enable_request_compression?: boolean;
        exec_permission_approvals?: boolean;
        executed_tool_call_metadata?: boolean;
        executor_capability_discovery?: boolean;
        executor_capability_discovery_v2?: boolean;
        experimental_use_unified_exec_tool?: boolean;
        experimental_windows_sandbox?: boolean;
        external_agent_memory_import?: boolean;
        external_migration?: boolean;
        fast_mode?: boolean;
        file_backed_tool_audio?: boolean;
        gateway_setup_wizard?: boolean;
        gcp_setup_wizard?: boolean;
        goals?: boolean;
        guardian_approval?: boolean;
        guardian_conversation_history_tools?: boolean;
        guardian_denial_reconsideration?: boolean;
        guardian_enhanced_node_repl_transcripts?: boolean;
        guardian_ext?: boolean;
        guardian_include_additional_context?: boolean;
        guardian_native_multi_agent_history?: boolean;
        guardian_nested_approval_context?: boolean;
        guardian_node_repl_transcript_images?: boolean;
        guardian_recorded_items?: boolean;
        guardian_reuse_parent_compaction?: boolean;
        guardian_root_handoff_context?: boolean;
        guardian_trust_orchestrator_connectors?: boolean;
        guardianv2?: FeatureTomlFor_GuardianV2ConfigToml;
        guardianv2_decisions_comparison?: boolean;
        guardianv3?: FeatureTomlFor_GuardianV3ConfigToml;
        hooks?: boolean;
        image_detail_original?: boolean;
        image_generation?: boolean;
        image_generation_animation?: boolean;
        image_resize_notice?: boolean;
        imagegenext?: boolean;
        in_app_browser?: boolean;
        in_app_chat?: boolean;
        in_app_dictation?: boolean;
        in_app_local_automation?: boolean;
        in_app_updates?: boolean;
        in_app_voice?: boolean;
        incremental_exec_tools?: boolean;
        incremental_tools?: boolean;
        incremental_tools_legacy?: boolean;
        incremental_tools_legacy_gcp?: boolean;
        instant_interrupt?: boolean;
        interrupt_on_cancel?: boolean;
        item_ids?: boolean;
        js_repl?: boolean;
        js_repl_tools_only?: boolean;
        local_thread_store_compression?: boolean;
        local_thread_store_shared_compression?: boolean;
        login_shell_package_path?: boolean;
        mcp_2026_07_28?: boolean;
        mcp_connection_sharing?: boolean;
        mcp_lazy_stdio_startup?: boolean;
        mcp_oauth_refresh_coordination?: boolean;
        mcp_shared_repl_cwd?: boolean;
        mcp_tool_list_changed?: boolean;
        memories?: boolean;
        memory_tool?: boolean;
        mentions_v2?: boolean;
        model_catalog_in_context?: boolean;
        multi_agent?: boolean;
        multi_agent_mode?: boolean;
        multi_agent_v2?: FeatureTomlFor_MultiAgentV2ConfigToml;
        multi_agent_v2_dynamic_tools?: boolean;
        multi_env_copy_file?: boolean;
        multi_environment_mcp?: boolean;
        network_proxy?: FeatureTomlFor_NetworkProxyConfigToml;
        non_prefixed_mcp_tool_names?: FeatureTomlFor_NonPrefixedMcpToolNamesConfigToml;
        nonfatal_clock_read_errors?: boolean;
        omit_app_server_notification_media?: boolean;
        omit_skill_descriptions?: boolean;
        output_token_replay?: boolean;
        per_environment_context?: boolean;
        personality?: boolean;
        plugin_discovery_prefetch?: boolean;
        plugin_hooks?: boolean;
        plugin_sharing?: boolean;
        plugins?: boolean;
        powershell_shell_version?: boolean;
        prediction_preserve_parent_tools?: boolean;
        prefer_mxc?: boolean;
        prevent_idle_sleep?: boolean;
        psp?: boolean;
        realtime_conversation?: boolean;
        realtime_frames_local?: boolean;
        reasoning_effort_override?: boolean;
        recommended_plugins?: boolean;
        remote_compaction_v2?: boolean;
        remote_control?: boolean;
        remote_models?: boolean;
        remote_plugin?: boolean;
        request_permissions?: boolean;
        request_permissions_tool?: boolean;
        request_rule?: boolean;
        resize_all_images?: boolean;
        respect_system_proxy?: boolean;
        responses_websockets?: boolean;
        responses_websockets_v2?: boolean;
        restored_history_prewarm?: boolean;
        retain_client_developer_messages?: boolean;
        retain_client_tool_outputs?: boolean;
        rollout_budget?: FeatureTomlFor_RolloutBudgetConfigToml;
        runtime_agent_instances?: FeatureTomlFor_RuntimeAgentInstancesConfigToml;
        runtime_metrics?: boolean;
        safe_image_decoder?: boolean;
        search_tool?: boolean;
        secret_auth_storage?: boolean;
        send_async_message?: boolean;
        send_message_to_user_async?: boolean;
        shell_snapshot?: boolean;
        shell_snapshot_v2?: boolean;
        shell_tool?: boolean;
        shell_zsh_fork?: boolean;
        simplified_selection_hints?: boolean;
        skill_catalog_deltas?: boolean;
        skill_env_var_dependency_prompt?: boolean;
        skill_mcp_dependency_install?: boolean;
        skill_search?: boolean;
        skip_host_skill_discovery?: boolean;
        sleep_tool?: FeatureTomlFor_SleepToolConfigToml;
        sqlite?: boolean;
        stable_environment_tools?: boolean;
        standalone_web_search?: boolean;
        steer?: boolean;
        step_model_switching?: boolean;
        subagent_default_context_limits?: boolean;
        subagent_thread_environments?: boolean;
        suppress_model_change_announcements?: boolean;
        system_proxy_fallback?: boolean;
        telepathy?: boolean;
        terminal_resize_reflow?: boolean;
        terminal_visualization_instructions?: boolean;
        token_budget?: FeatureTomlFor_TokenBudgetConfigToml;
        tool_call_mcp_elicitation?: boolean;
        tool_registry?: ToolRegistryConfigToml;
        tool_search?: boolean;
        tool_search_always_defer_mcp_tools?: boolean;
        tool_suggest?: boolean;
        transcript_v2?: boolean;
        tui_app_server?: boolean;
        tui_extensions_statusline?: boolean;
        tui_multi_backend?: boolean;
        tui_workspace?: boolean;
        ultrafast_mode?: boolean;
        unavailable_dummy_tools?: boolean;
        unbounded_connection_retries?: boolean;
        undo?: boolean;
        unified_exec?: boolean;
        unified_exec_tty?: boolean;
        unified_exec_zsh_fork?: boolean;
        unified_image_budget?: boolean;
        untrusted_as_tool_output?: boolean;
        use_agent_identity?: boolean;
        use_legacy_landlock?: boolean;
        use_linux_sandbox_bwrap?: boolean;
        use_xaa?: boolean;
        utc_environment_date?: boolean;
        view_image?: boolean;
        wake_on_agent_messages?: boolean;
        web_search?: boolean;
        web_search_cached?: boolean;
        web_search_request?: boolean;
        windows_sandbox_service?: boolean;
        workspace_dependencies?: boolean;
        workspace_owner_usage_nudge?: boolean;
        worktrees?: boolean;
        write_stdin_approval?: boolean;
    };
    /**
     * When `false`, disables feedback collection across Codex product surfaces. Defaults to `true`.
     */
    feedback?: FeedbackConfigToml;
    /**
     * Optional URI-based file opener. If set, citations to files in the model output will be hyperlinked using the specified URI scheme.
     */
    file_opener?: UriBasedFileOpener;
    /**
     * When set, restricts ChatGPT login to one or more workspace identifiers.
     */
    forced_chatgpt_workspace_id?: ForcedChatgptWorkspaceIds;
    /**
     * When set, restricts the login mechanism users may use.
     */
    forced_login_method?: ForcedLoginMethod;
    /**
     * Compatibility-only settings retained so legacy `ghost_snapshot` config still loads.
     */
    ghost_snapshot?: GhostSnapshotToml;
    /**
     * Goal-related settings.
     */
    goals?: GoalsToml;
    /**
     * When set to `true`, `AgentReasoning` events will be hidden from the UI/output. Defaults to `false`.
     */
    hide_agent_reasoning?: boolean;
    /**
     * Settings that govern if and what will be written to `~/.codex/history.jsonl`.
     */
    history?: History;
    /**
     * Lifecycle hooks configured inline in TOML plus user-level overrides.
     */
    hooks?: HooksToml;
    /**
     * Whether to inject the `<apps_instructions>` developer block.
     */
    include_apps_instructions?: boolean;
    /**
     * Whether to inject the `<collaboration_mode>` developer block.
     */
    include_collaboration_mode_instructions?: boolean;
    /**
     * Whether to inject the `<environment_context>` user block.
     */
    include_environment_context?: boolean;
    /**
     * Whether environment context includes the current date and timezone.
     */
    include_environment_context_time?: boolean;
    /**
     * Whether to inject the `<permissions instructions>` developer block.
     */
    include_permissions_instructions?: boolean;
    /**
     * System instructions.
     */
    instructions?: string;
    /**
     * Directory for log files. Setting this value explicitly also routes the SQLite logs database here and enables the TUI text log in this directory. When unset, log files use `$CODEX_HOME/log` and SQLite logs use `sqlite_home`. Existing SQLite logs in `sqlite_home` are not migrated automatically. A managed `sqlite_home` requirement keeps SQLite logs in that required directory.
     */
    log_dir?: AbsolutePathBuf;
    /**
     * User-level marketplace entries keyed by marketplace name.
     */
    marketplaces?: {
        [k: string]: MarketplaceConfig;
    };
    /**
     * Trusted enterprise IdP shared by EMA-enabled MCP servers and plugins.
     */
    mcp_enterprise_managed_auth?: McpEnterpriseManagedAuthConfig;
    /**
     * Optional fixed port for the local HTTP callback server used during MCP OAuth login. When unset, Codex will bind to an ephemeral port chosen by the OS.
     */
    mcp_oauth_callback_port?: number;
    /**
     * Optional redirect URI to use during MCP OAuth login. When set, this URI is used in the OAuth authorization request instead of the local listener address. The local callback listener still binds to 127.0.0.1 (using `mcp_oauth_callback_port` when provided).
     */
    mcp_oauth_callback_url?: string;
    /**
     * Preferred backend for storing MCP OAuth credentials. keyring: Use an OS-specific keyring service. https://github.com/openai/codex/blob/main/codex-rs/rmcp-client/src/oauth.rs#L2 file: Use a file in the Codex home directory. auto (default): Use the OS-specific keyring service if available, otherwise use a file.
     */
    mcp_oauth_credentials_store?: OAuthCredentialsStoreMode;
    /**
     * Milliseconds to wait for optional MCP servers while building the initial tool catalog.
     *
     * Defaults to 1000. Set to 0 to disable the shared grace and wait for each server's configured `startup_timeout_sec` instead.
     */
    mcp_optional_startup_grace_ms?: number;
    /**
     * Definition for MCP servers that Codex can reach out to for tool calls.
     */
    mcp_servers?: {
        [k: string]: RawMcpServerConfig;
    };
    /**
     * Memories subsystem settings.
     */
    memories?: MemoriesToml;
    /**
     * Optional override of model selection.
     */
    model?: string;
    /**
     * Token usage threshold triggering auto-compaction of conversation history.
     */
    model_auto_compact_token_limit?: number;
    /**
     * Controls whether the auto-compaction limit applies to the full context or only to tokens after the carried prefix in the current compaction window.
     */
    model_auto_compact_token_limit_scope?: AutoCompactTokenLimitScope;
    /**
     * Optional path to a JSON model catalog (applied on startup only). Per-thread `config` overrides are accepted but do not reapply this (no-ops).
     */
    model_catalog_json?: AbsolutePathBuf;
    /**
     * Size of the context window for the model, in tokens.
     */
    model_context_window?: number;
    /**
     * Optional path to a file containing model instructions that will override the built-in instructions for the selected model. Users are STRONGLY DISCOURAGED from using this field, as deviating from the instructions sanctioned by Codex will likely degrade model performance.
     */
    model_instructions_file?: AbsolutePathBuf;
    /**
     * Percentage of the usable context window that triggers compaction after a final response. Existing auto-compaction limits still apply. Omitted or zero disables turn-end compaction; valid values are 0–100.
     */
    model_post_turn_compact_threshold_percent?: number;
    /**
     * Provider to use from the model_providers map.
     */
    model_provider?: string;
    /**
     * User-defined provider entries that extend the built-in list. Built-in IDs cannot be overridden.
     */
    model_providers?: {
        [k: string]: ModelProviderInfo;
    };
    model_reasoning_effort?: ReasoningEffort;
    model_reasoning_summary?: ReasoningSummary;
    /**
     * Optional verbosity control for GPT-5 models (Responses API `text.verbosity`).
     */
    model_verbosity?: Verbosity;
    /**
     * Collection of in-product notices (different from notifications) See [`crate::types::Notice`] for more details
     */
    notice?: Notice;
    /**
     * Optional external command to spawn for end-user notifications.
     */
    notify?: string[];
    /**
     * Base URL override for the built-in `openai` model provider.
     */
    openai_base_url?: string;
    /**
     * Orchestrator-owned feature settings.
     */
    orchestrator?: OrchestratorToml;
    /**
     * Preferred OSS provider for local models, e.g. "lmstudio" or "ollama".
     */
    oss_provider?: string;
    /**
     * OTEL configuration.
     */
    otel?: OtelConfigToml;
    /**
     * Named permissions profiles.
     */
    permissions?: PermissionsToml;
    /**
     * Deprecated: `friendly` and `pragmatic` no longer select a style.
     */
    personality?: Personality;
    plan_mode_reasoning_effort?: ReasoningEffort;
    /**
     * Default and per-plugin settings keyed by exact `<plugin>@<marketplace>` IDs.
     */
    plugins?: PluginsConfigToml;
    /**
     * Profile to use from the `profiles` map.
     */
    profile?: string;
    /**
     * Named profiles to facilitate switching between different configurations.
     */
    profiles?: {
        [k: string]: ConfigProfile;
    };
    /**
     * Ordered list of fallback filenames to look for when AGENTS.md is missing.
     */
    project_doc_fallback_filenames?: string[];
    /**
     * Maximum total bytes of project instruction content across all selected environments.
     */
    project_doc_max_bytes?: number;
    /**
     * Markers used to detect the project root when searching parent directories for `.codex` folders. Defaults to [".git"] when unset.
     */
    project_root_markers?: string[];
    projects?: {
        [k: string]: ProjectConfig;
    };
    /**
     * Experimental / do not use. Realtime websocket session selection. `version` controls v1/v2 and `type` controls conversational/transcription.
     */
    realtime?: RealtimeToml;
    /**
     * Controls how Codex processes model responses.
     */
    responses?: ResponsesToml;
    /**
     * Bounded, product-owned metadata attached to every Responses API request.
     */
    responses_api_metadata?: {
        [k: string]: string;
    };
    /**
     * Review model override used by the `/review` feature.
     */
    review_model?: string;
    /**
     * Capture limits for local rollout traces when recording is enabled.
     */
    rollout_trace?: RolloutTraceToml;
    /**
     * Sandbox mode to use.
     */
    sandbox_mode?: SandboxMode;
    /**
     * Sandbox configuration to apply if `sandbox` is `WorkspaceWrite`.
     */
    sandbox_workspace_write?: SandboxWorkspaceWrite;
    /**
     * Optional explicit service tier request id for new turns (for example `default`, `priority`, or `flex`; legacy `fast` also works).
     */
    service_tier?: string;
    shell_environment_policy?: ShellEnvironmentPolicyToml;
    /**
     * When set to `true`, `AgentReasoningRawContentEvent` events will be shown in the UI/output. Defaults to `false`.
     */
    show_raw_agent_reasoning?: boolean;
    /**
     * User-level skill config entries keyed by SKILL.md path.
     */
    skills?: SkillsConfig;
    /**
     * Directory where Codex stores the SQLite state DB. Defaults to `$CODEX_SQLITE_HOME` when set. Otherwise uses `$CODEX_HOME`.
     */
    sqlite_home?: AbsolutePathBuf;
    /**
     * Suppress warnings about unstable (under development) features.
     */
    suppress_unstable_features_warning?: boolean;
    /**
     * Seconds a thread must have no subscribers and no activity before app-server unloads it. Defaults to 60 (1 minute); zero unloads immediately. Resolved when each thread is loaded; request config overrides apply per thread.
     */
    thread_unload_delay_secs?: number;
    /**
     * Token budget applied when storing tool/function outputs in the context manager.
     */
    tool_output_token_limit?: number;
    /**
     * Additional discoverable tools that can be suggested for installation.
     */
    tool_suggest?: ToolSuggestConfig;
    /**
     * Nested tools section for feature toggles
     */
    tools?: ToolsToml;
    /**
     * Collection of settings that are specific to the TUI.
     */
    tui?: Tui;
    /**
     * Controls the web search tool mode: disabled, cached, indexed, or live.
     */
    web_search?: WebSearchMode;
    /**
     * Windows-specific configuration.
     */
    windows?: WindowsToml;
}
interface AgentsToml {
    /**
     * Default model for spawned subagents when the spawn call does not select one.
     */
    default_subagent_model?: string;
    /**
     * Default reasoning effort for spawned subagents when the spawn call does not select one.
     */
    default_subagent_reasoning_effort?: ReasoningEffort;
    /**
     * Whether multi-agent tools are enabled. Defaults to true. An enabled `features.multi_agent_v2` setting takes precedence.
     */
    enabled?: boolean;
    /**
     * Whether to record a model-visible message when an agent turn is interrupted. Defaults to true.
     */
    interrupt_message?: boolean;
    /**
     * Maximum number of spawned agent threads that can be open concurrently per session. When unset, the selected multi-agent backend uses its default.
     */
    max_concurrent_threads_per_session?: number;
    /**
     * Maximum nesting depth for V1 agent threads. Ignored by V2.
     */
    max_depth?: number;
    [k: string]: AgentRoleToml | string | ReasoningEffort | boolean | number | undefined;
}
interface AgentRoleToml {
    /**
     * Path to a role-specific config layer. Relative paths are resolved relative to the `config.toml` that defines them.
     */
    config_file?: AbsolutePathBuf;
    /**
     * Human-facing role documentation used in spawn tool guidance. Required unless supplied by the referenced agent role file.
     */
    description?: string;
    /**
     * Candidate nicknames for agents spawned with this role.
     */
    nickname_candidates?: string[];
}
/**
 * Analytics settings loaded from config.toml. Fields are optional so we can apply defaults.
 */
interface AnalyticsConfigToml {
    /**
     * When `false`, disables OpenAI analytics across Codex product surfaces in this profile. Custom OTLP metrics exporters remain enabled; set `otel.metrics_exporter = "none"` to disable them.
     */
    enabled?: boolean;
}
interface GranularApprovalConfig {
    /**
     * Whether to allow MCP elicitation prompts.
     */
    mcp_elicitations: boolean;
    /**
     * Whether to allow prompts triggered by the `request_permissions` tool.
     */
    request_permissions?: boolean;
    /**
     * Whether to allow prompts triggered by execpolicy `prompt` rules.
     */
    rules: boolean;
    /**
     * Whether to allow sandbox escalation approval requests, including inline `with_additional_permissions` and `require_escalated` requests. Dangerous commands can still request approval within existing permissions.
     */
    sandbox_approval: boolean;
    /**
     * Whether to allow approval prompts triggered by skill script execution.
     */
    skill_approval?: boolean;
    [k: string]: unknown;
}
/**
 * App/connector settings loaded from `config.toml`.
 */
interface AppsConfigToml {
    /**
     * Default settings for all apps.
     */
    _default?: AppsDefaultConfig;
    [k: string]: AppConfig | AppsDefaultConfig | undefined;
}
/**
 * Default settings that apply to all apps.
 */
interface AppsDefaultConfig {
    /**
     * Reviewer for approval prompts unless overridden by per-app settings.
     */
    approvals_reviewer?: ApprovalsReviewer;
    /**
     * Approval mode for tools unless overridden by per-app or per-tool settings.
     */
    default_tools_approval_mode?: AppToolApproval;
    /**
     * Whether tools with `destructive_hint = true` are allowed by default.
     */
    destructive_enabled?: boolean;
    /**
     * When `false`, apps are disabled unless overridden by per-app settings.
     */
    enabled?: boolean;
    /**
     * Whether tools with `open_world_hint = true` are allowed by default.
     */
    open_world_enabled?: boolean;
}
/**
 * Config values for a single app/connector.
 */
interface AppConfig {
    /**
     * Reviewer for approval prompts from this app, overriding the thread default.
     */
    approvals_reviewer?: ApprovalsReviewer;
    /**
     * Approval mode for tools in this app unless a tool override exists.
     */
    default_tools_approval_mode?: AppToolApproval;
    /**
     * Whether tools are enabled by default for this app.
     */
    default_tools_enabled?: boolean;
    /**
     * Whether tools with `destructive_hint = true` are allowed for this app.
     */
    destructive_enabled?: boolean;
    /**
     * When `false`, Codex does not surface this app.
     */
    enabled?: boolean;
    /**
     * Per-account approval settings keyed by link ID.
     */
    links?: AppLinksConfig;
    /**
     * Model-facing surfaces from which this connector's tools must be omitted, in addition to any server-level omissions. `None` leaves lower-priority configuration unchanged; an empty list clears connector-level omissions.
     */
    omit_tools_from?: ToolExposureSurface[];
    /**
     * Whether tools with `open_world_hint = true` are allowed for this app.
     */
    open_world_enabled?: boolean;
    /**
     * Per-tool settings for this app.
     */
    tools?: AppToolsConfig;
}
/**
 * Account settings for a single app.
 */
interface AppLinksConfig {
    [k: string]: AppLinkConfig;
}
/**
 * Approval settings for a connected account within an app.
 */
interface AppLinkConfig {
    /**
     * Reviewer for approval prompts from this account, overriding the app default.
     */
    approvals_reviewer?: ApprovalsReviewer;
    /**
     * Approval mode for this account unless a tool override exists.
     */
    default_tools_approval_mode?: AppToolApproval;
}
/**
 * Tool settings for a single app.
 */
interface AppToolsConfig {
    [k: string]: AppToolConfig;
}
/**
 * Per-tool settings for a single app tool.
 */
interface AppToolConfig {
    /**
     * Approval mode for this tool.
     */
    approval_mode?: AppToolApproval;
    /**
     * Reviewer for this tool's approval prompts, overriding link-level and app-level settings.
     */
    approvals_reviewer?: ApprovalsReviewer;
    /**
     * Whether this tool is enabled. `Some(true)` explicitly allows this tool.
     */
    enabled?: boolean;
}
interface RealtimeAudioToml {
    microphone?: string;
    /**
     * One-based microphone channels to mix; unset mixes all input channels.
     */
    microphone_channel?: MicrophoneChannels;
    speaker?: string;
}
interface AutoReviewToml {
    /**
     * Controls whether circuit-breaker interruptions include a structured error. Strict mode writes structured errors that older clients may not recognize when reading shared history. Defaults to `default`.
     */
    circuit_break_action?: CircuitBreakAction;
    /**
     * Maximum estimated tokens per Guardian history-tool response, before the standard serialization allowance. Defaults to 4,000; stricter parent tool limits still apply.
     */
    conversation_history_max_output_tokens?: number;
    /**
     * Experimental replacement for the history-retrieval instructions when history tools and Apps are enabled. Omitted or blank values use the built-in prompt.
     */
    experimental_conversation_history_prompt?: string;
    /**
     * Additional policy instructions inserted into the guardian prompt.
     */
    policy?: string;
    /**
     * Overall Guardian review budget in milliseconds, including setup and retries. Defaults to 90,000. Set to 0 to wait without a review deadline; cancellation and independent transport timeouts still apply.
     */
    timeout_ms?: number;
    [k: string]: unknown;
}
interface BrowserUseConfigToml {
    allow_history_access?: boolean;
    default_origin_policy?: BrowserUseOriginPolicyConfigToml;
    origins?: {
        [k: string]: BrowserUseOriginPolicyConfigToml;
    };
}
interface BrowserUseOriginPolicyConfigToml {
    access?: AllowDenyRequirementToml;
    downloads?: AllowDenyRequirementToml;
    full_cdp_access?: AllowDenyRequirementToml;
    uploads?: AllowDenyRequirementToml;
}
/**
 * Cloud-owned feature settings.
 */
interface CloudToml {
    /**
     * Cloud skills are permitted by default; the host must supply a cloud provider.
     */
    skills?: FeatureToggleToml;
}
/**
 * Optional enablement of a configured feature.
 */
interface FeatureToggleToml {
    enabled?: boolean;
}
interface CodeModeToml {
    /**
     * Idle seconds between gRPC stream heartbeats. Zero (the default) disables them.
     */
    heartbeat_interval_s?: number;
}
interface ComputerUseConfigToml {
    default_app_access?: AllowDenyRequirementToml;
    macos?: ComputerUseMacosConfigToml;
    windows?: ComputerUseWindowsConfigToml;
}
interface ComputerUseMacosConfigToml {
    bundle_ids?: {
        [k: string]: AllowDenyRequirementToml;
    };
}
interface ComputerUseWindowsConfigToml {
    aumids?: {
        [k: string]: AllowDenyRequirementToml;
    };
    exes?: ComputerUseWindowsExeConfigToml[];
}
interface ComputerUseWindowsExeConfigToml {
    access: AllowDenyRequirementToml;
    binary_name?: string;
    product_name: string;
    publisher_name: string;
}
/**
 * Background compaction settings. A threshold alone does not enable the feature.
 */
interface AsyncCompactionConfigToml {
    enabled?: boolean;
    /**
     * Percentage of the model's full context window that starts background compaction. Defaults to 65; valid values are 1–100, including when disabled.
     */
    model_async_compact_threshold_percent?: number;
}
interface CodeModeConfigToml {
    /**
     * Default yield timeout for code-mode exec calls, in milliseconds.
     */
    default_exec_yield_time_ms?: number;
    /**
     * Exact tool namespaces to expose only as direct model tools. These tools bypass deferral, remain top-level in code-mode-only sessions, and are omitted from the nested code-mode tool surface.
     */
    direct_only_tool_namespaces?: string[];
    enabled?: boolean;
    /**
     * Exact tool namespaces to omit from the code-mode nested tool surface.
     */
    excluded_tool_namespaces?: string[];
    /**
     * Show handler duration, code-mode host duration, and harness overhead in each code-mode cell response. Experimental: this option and the response format may change or be removed.
     */
    experimental_show_cell_overhead?: boolean;
    /**
     * Maximum UTF-8 bytes per rendered tool input type, with a 16,000-byte minimum and default. For ordinary MCP tools, this is also at least their server's explicitly configured input limit.
     */
    tool_input_schema_max_bytes?: number;
}
interface CodeModeHostConfigToml {
    /**
     * Keep code mode fail-closed when the standalone host is unavailable.
     */
    disable_in_process_fallback?: boolean;
    enabled?: boolean;
}
interface ContextManagementConfigToml {
    /**
     * Enables experimental context management.
     */
    experimental_mode?: boolean;
}
interface CurrentTimeReminderConfigToml {
    clock_source?: CurrentTimeSource;
    delivery_mode?: CurrentTimeReminderDeliveryMode;
    enabled?: boolean;
    reminder_interval_seconds?: number;
    /**
     * Expose the input-interruptible `clock.sleep` tool.
     */
    sleep_tool?: boolean;
}
/**
 * User-configurable prompt, approval, and context settings for Guardian v2.
 */
interface GuardianV2ConfigToml {
    /**
     * Reset retained async history when the next request exceeds this token estimate. Defaults to 100,000. Fresh requests remain subject to the model's input limit.
     */
    async_classifier_conversation_token_limit?: number;
    /**
     * Deprecated and ignored; asynchronous classification always uses conversations.
     */
    async_classifier_mode?: AsyncClassifierMode;
    /**
     * Enable elastic allocation for asynchronous Guardian requests. Defaults to false.
     */
    async_elastic_budgeting?: boolean;
    /**
     * Section limits validated when asynchronous elastic budgeting is enabled.
     */
    async_elastic_sections?: {
        [k: string]: GuardianElasticSectionConfigToml;
    };
    classifier_instructions?: string;
    enabled?: boolean;
    /**
     * Legacy setting retained for config compatibility; the backend now controls Guardian billing.
     */
    free_guardian?: boolean;
    max_action_tokens?: number;
    max_classifier_instruction_tokens?: number;
    max_parent_compaction_tokens?: number;
    max_tool_call_lag?: number;
    /**
     * Persist reviewed actions and risk scores to rollout files for debugging.
     */
    persist_scores?: boolean;
    reasoning_effort?: ReasoningEffort;
    reuse_parent_compaction?: boolean;
    review_scope?: GuardianV2ReviewScopeConfigToml;
    review_threshold?: number;
    /**
     * Enable elastic allocation for synchronous Guardian requests. Defaults to false.
     */
    sync_elastic_budgeting?: boolean;
    /**
     * Named section limits, decoded and validated by Guardian when the switch is enabled.
     */
    sync_elastic_sections?: {
        [k: string]: GuardianElasticSectionConfigToml;
    };
    /**
     * Deprecated and ignored; thread-owned Guardian context is always enabled.
     */
    thread_context?: boolean;
    transcript?: GuardianV2TranscriptConfigToml;
    /**
     * Transcript encoding for synchronous Guardian review and asynchronous scoring. Defaults to line.
     */
    transcript_mode?: TranscriptFormat;
}
interface GuardianElasticSectionConfigToml {
    max_section_entry_tokens: number;
    /**
     * Upper bound for the section's allocation. Omit to use the global request budget as the upper bound.
     */
    max_total_section_tokens?: number;
    min_total_section_tokens: number;
    /**
     * Exact Code Mode tool names for the transcript_selected_exec_results section.
     */
    nested_tool_names?: string[];
}
/**
 * Optional tool-call categories available to the Guardian v2 classifier.
 */
interface GuardianV2ReviewScopeConfigToml {
    /**
     * Restrict asynchronous classification and fast approvals to browser and computer-use tools.
     */
    computer_use_only?: boolean;
    /**
     * Include sandboxed shell command calls in Guardian v2 classification.
     */
    sandboxed_exec_commands?: boolean;
}
/**
 * Bounds and optional sources for the Guardian v2 conversation transcript.
 */
interface GuardianV2TranscriptConfigToml {
    /**
     * Include recent screenshots from messages and configured tool outputs.
     */
    include_images?: boolean;
    max_message_entry_tokens?: number;
    max_message_transcript_tokens?: number;
    max_recent_non_user_entries?: number;
    max_tool_entry_tokens?: number;
    max_tool_transcript_tokens?: number;
    sources?: GuardianV2TranscriptSource[];
}
/**
 * User-configurable settings for Guardian V3.
 */
interface GuardianV3ConfigToml {
    enabled?: boolean;
    housekeeper?: GuardianV3HousekeeperConfigToml;
    /**
     * Maximum estimated tokens per custom routing or retrieval prompt. Unset means uncapped. Ignored in project config.
     */
    max_instruction_tokens?: number;
    /**
     * Keep each fresh root's Guardian board in memory until the runtime closes. Defaults to false.
     */
    message_board_in_memory?: boolean;
    reviewer?: GuardianV3ReviewerConfigToml;
}
interface GuardianV3HousekeeperConfigToml {
    /**
     * Time budget for routing one batch, in milliseconds. Defaults to 90,000.
     */
    batch_timeout_ms?: number;
    /**
     * Guidance for grouping originals into channels and describing their topics. Ignored in project config.
     */
    routing_instructions?: string;
}
interface GuardianV3ReviewerConfigToml {
    /**
     * Guidance for searching the Guardian board and managing channel subscriptions. Ignored in project config.
     */
    retrieval_instructions?: string;
}
interface MultiAgentV2ConfigToml {
    default_wait_timeout_ms?: number;
    /**
     * Disable the model's direct-message tools; spawning and automatic child results remain available.
     */
    disable_direct_message?: boolean;
    /**
     * Hide native multi-agent tools while retaining the V2 runtime for host-provided tools.
     */
    disable_native_tools?: boolean;
    enabled?: boolean;
    /**
     * Exposes `model` and `reasoning_effort` on the multi-agent v2 spawn tool and adds corresponding guidance to root and subagent usage hints.
     */
    expose_spawn_agent_model_overrides?: boolean;
    hide_spawn_agent_metadata?: boolean;
    /**
     * Let a subagent finish its current output item while cancelling tools immediately.
     */
    interrupt_at_item_boundary?: boolean;
    max_concurrent_threads_per_session?: number;
    max_wait_timeout_ms?: number;
    /**
     * Keep the message board in memory for a training session, including ephemeral sessions.
     */
    message_board_in_memory?: boolean;
    /**
     * Use a session-scoped remote board instead of local storage.
     */
    message_board_remote?: RemoteMessageBoardConfigToml;
    min_wait_timeout_ms?: number;
    multi_agent_mode_hint_text?: string;
    non_code_mode_only?: boolean;
    /**
     * Preserve the parent's model-visible history on full forks and append child instructions. Defaults to true. Legacy compaction without a reusable context baseline still rebuilds.
     */
    preserve_fork_prefix?: boolean;
    root_agent_usage_hint_text?: string;
    /**
     * Overrides inherited developer instructions for subagents without role-specific instructions.
     */
    subagent_developer_instructions?: string;
    subagent_usage_hint_text?: string;
    tool_namespace?: string;
    /**
     * Deprecated compatibility field. Its value is ignored.
     */
    usage_hint_enabled?: boolean;
    usage_hint_text?: string;
    /**
     * Expose the multi-agent v2 `wait_agent` tool.
     */
    wait_agent_enabled?: boolean;
}
/**
 * Connection settings for a remote message board.
 */
interface RemoteMessageBoardConfigToml {
    /**
     * Board credential supplied directly by a runtime config override.
     */
    bearer_token?: string;
    /**
     * Read the credential from this environment variable instead of bearer_token.
     */
    bearer_token_env_var?: string;
    url: string;
}
interface NetworkProxyConfigToml {
    /**
     * Permits local servers and direct host-loopback connections and skips the proxy's additional private-network destination checks. Proxy domain rules still apply. Defaults to true for MXC, which cannot enforce false; otherwise defaults to false.
     */
    allow_local_binding?: boolean;
    allow_upstream_proxy?: boolean;
    credential_broker?: boolean;
    credentials?: {
        [k: string]: CredentialProviderConfig;
    };
    dangerously_allow_all_unix_sockets?: boolean;
    dangerously_allow_non_loopback_proxy?: boolean;
    domains?: {
        [k: string]: NetworkProxyDomainPermissionToml;
    };
    enable_socks5?: boolean;
    enable_socks5_udp?: boolean;
    enabled?: boolean;
    mode?: NetworkProxyModeToml;
    proxy_url?: string;
    socks_url?: string;
    /**
     * Route outbound TCP from managed Linux sandbox commands through the managed SOCKS5 proxy.
     */
    transparent_tcp?: boolean;
    unix_sockets?: {
        [k: string]: NetworkProxyUnixSocketPermissionToml;
    };
}
/**
 * Declarative description of an environment-backed credential family.
 */
interface CredentialProviderConfig {
    auth?: CredentialAuthMethod[];
    env?: string[];
    header?: string;
    patterns?: string[];
    prefix?: string;
    /**
     * Environment variable containing an additional URL prefix or hostname.
     */
    url_prefix_from_env?: string;
    /**
     * URL prefixes authorized for injection. Bare loopback hosts imply HTTP; other bare hosts imply HTTPS.
     */
    url_prefixes?: string[];
}
interface NonPrefixedMcpToolNamesConfigToml {
    enabled?: boolean;
    /**
     * MCP servers whose tools should omit the legacy `mcp__` namespace prefix.
     */
    server_names?: string[];
}
interface RolloutBudgetConfigToml {
    enabled?: boolean;
    /**
     * Stop when the shared budget is exhausted. Defaults to true.
     */
    enforce_limit?: boolean;
    /**
     * Positive, finite allowance in budget units. Set either limit_tokens or limit_budget. Spending exactly this amount is allowed.
     */
    limit_budget?: number;
    /**
     * Positive whole-token allowance. Set either limit_tokens or limit_budget.
     */
    limit_tokens?: number;
    prefill_token_weight?: number;
    /**
     * Restate the balance when a thread starts or its context is compacted. Defaults to true. Set false with an empty threshold list for no budget reminders.
     */
    reminder_at_context_start?: boolean;
    /**
     * Remaining weighted-token values that trigger reminders when crossed.
     */
    reminder_at_remaining_tokens?: number[];
    sampling_token_weight?: number;
}
interface RuntimeAgentInstancesConfigToml {
    enabled?: boolean;
    mode?: RuntimeAuthMode;
}
interface SleepToolConfigToml {
    enabled?: boolean;
    mode?: SleepToolMode;
}
interface TokenBudgetConfigToml {
    /**
     * Additional tokens available after the compaction threshold for fallback note-taking.
     */
    auto_compact_fallback_buffer_tokens?: number;
    /**
     * Developer message sampled before an automatic context-window rollover.
     */
    auto_compact_fallback_prompt?: string;
    /**
     * Render the context window and its hints as an agent.thread_hint tool output.
     */
    context_window_as_tool_output?: boolean;
    enabled?: boolean;
    /**
     * Guidance appended to the context-window metadata in a developer message.
     */
    guidance_message?: string;
    /**
     * Reminder template. `{n_remaining}` is replaced with the tokens remaining before auto-compaction.
     */
    reminder_message_template?: string;
    /**
     * Number of tokens remaining before auto-compaction when the wrap-up reminder is emitted.
     */
    reminder_threshold_tokens?: number;
    /**
     * Whether to expose the built-in history and notes extension.
     */
    use_history_notes_extension?: boolean;
}
interface ToolRegistryConfigToml {
    /**
     * Fail the turn when multiple tools share the same effective name.
     */
    error_on_tool_collisions?: boolean;
    /**
     * Include authoritative tool information in per-turn request metadata.
     */
    turn_metadata_includes_tool_info?: boolean;
}
interface FeedbackConfigToml {
    /**
     * When `false`, disables feedback uploads and background Guardian review retention. Explicit local exports remain available.
     */
    enabled?: boolean;
}
interface GhostSnapshotToml {
    /**
     * Legacy no-op setting retained for compatibility.
     */
    disable_warnings?: boolean;
    /**
     * Legacy no-op setting retained for compatibility.
     */
    ignore_large_untracked_dirs?: number;
    /**
     * Legacy no-op setting retained for compatibility.
     */
    ignore_large_untracked_files?: number;
}
interface GoalsToml {
    /**
     * Maximum token budget allowed for a goal and default budget for new goals.
     */
    max_goal_token_budget?: number;
}
/**
 * Settings that govern if and what will be written to `~/.codex/history.jsonl`.
 */
interface History {
    /**
     * If set, the maximum size of the history file in bytes. The oldest entries are dropped once the file exceeds this limit.
     */
    max_bytes?: number;
    /**
     * If true, history entries will not be written to disk.
     */
    persistence?: HistoryPersistence & string;
}
interface HooksToml {
    Interrupt?: MatcherGroup[];
    PermissionRequest?: MatcherGroup[];
    PostCompact?: MatcherGroup[];
    PostModelRequest?: MatcherGroup[];
    PostToolUse?: MatcherGroup[];
    PreCompact?: MatcherGroup[];
    PreModelRequest?: MatcherGroup[];
    PreToolUse?: MatcherGroup[];
    SessionEnd?: MatcherGroup[];
    SessionStart?: MatcherGroup[];
    Stop?: MatcherGroup[];
    SubagentStart?: MatcherGroup[];
    SubagentStop?: MatcherGroup[];
    UserPromptSubmit?: MatcherGroup[];
    state?: {
        [k: string]: HookStateToml;
    };
    [k: string]: unknown;
}
interface MatcherGroup {
    hooks?: HookHandlerConfig[];
    matcher?: string;
    [k: string]: unknown;
}
interface HookStateToml {
    enabled?: boolean;
    /**
     * Approved plugin contents; kept separate for declaration-only clients.
     */
    trusted_content_hash?: string;
    trusted_hash?: string;
    [k: string]: unknown;
}
interface MarketplaceConfig {
    /**
     * Check for updates to installed Git plugins from this marketplace when plugins are listed.
     */
    auto_update?: boolean;
    /**
     * Git revision Codex last successfully activated for this marketplace.
     */
    last_revision?: string;
    /**
     * Last time Codex successfully added or refreshed this marketplace.
     */
    last_updated?: string;
    /**
     * Git ref to check out when `source_type` is `git`.
     */
    ref?: string;
    /**
     * Source location used when the marketplace was added.
     */
    source?: string;
    /**
     * Source kind used to install this marketplace.
     */
    source_type?: MarketplaceSourceType;
    /**
     * Sparse checkout paths used when `source_type` is `git`.
     */
    sparse_paths?: string[];
}
interface McpEnterpriseManagedAuthConfig {
    /**
     * Shared enterprise authorization, independent of Codex account credentials.
     */
    idp: McpServerIdpOAuthConfig;
}
interface McpServerIdpOAuthConfig {
    /**
     * OAuth client registered with that enterprise IdP.
     */
    client_id: string;
    /**
     * Provisioned client secret for confidential IdP login and token exchange. Omitted for a public client.
     */
    client_secret?: string;
    /**
     * Issuer used for enterprise OAuth discovery and identity validation.
     */
    issuer: string;
    /**
     * Registered EMA client authentication method. Defaults to client_secret_basic when a secret is configured; requires a client secret.
     */
    token_endpoint_auth_method?: McpEmaTokenEndpointAuthMethod;
}
/**
 * Raw MCP config shape used for deserialization and supported-field JSON Schema generation.
 *
 * Fields that are accepted only to produce targeted validation errors should be skipped in the generated schema.
 *
 * Keep `TryFrom<RawMcpServerConfig> for McpServerConfig` exhaustively destructuring this struct so new TOML fields cannot be added here without updating the validation/mapping logic that produces [`McpServerConfig`].
 */
interface RawMcpServerConfig {
    args?: string[];
    auth?: McpServerAuth;
    bearer_token_env_var?: string;
    command?: string;
    cwd?: LegacyAppPathString;
    default_tools_approval_mode?: AppToolApproval;
    disabled_tools?: string[];
    enabled?: boolean;
    enabled_tools?: string[];
    env?: {
        [k: string]: string;
    };
    env_http_headers?: {
        [k: string]: string;
    };
    env_vars?: McpServerEnvVar[];
    environment_id?: string;
    http_headers?: {
        [k: string]: string;
    };
    http_headers_helper?: string;
    /**
     * Legacy display-name field accepted for backward compatibility.
     */
    name?: string;
    oauth?: McpServerOAuthConfig;
    oauth_resource?: string;
    omit_tools_from?: ToolExposureSurface[];
    required?: boolean;
    scopes?: string[];
    /**
     * Whether startup requires a live connection or can use a valid cached tool catalog.
     */
    startup_readiness?: McpStartupReadiness;
    startup_timeout_ms?: number;
    startup_timeout_sec?: number;
    supports_parallel_tool_calls?: boolean;
    /**
     * UTF-8 byte threshold for compacting each ordinary MCP tool input schema. Defaults to 5,000 bytes. Code Mode also uses an explicitly configured limit when rendering each tool's input type. Larger limits preserve more parameter descriptions.
     */
    tool_input_schema_max_bytes?: number;
    tool_timeout_sec?: number;
    tools?: {
        [k: string]: McpServerToolConfig;
    };
    url?: string;
}
/**
 * Client settings for MCP OAuth login or enterprise token exchange.
 */
interface McpServerOAuthConfig {
    /**
     * Expected resource authorization server issuer for EMA token exchange.
     */
    authorization_server_issuer?: string;
    /**
     * Fixed callback port that takes precedence over Codex's global OAuth callback port.
     */
    callback_port?: number;
    /**
     * Registered callback URL associated with this OAuth client.
     */
    callback_url?: string;
    /**
     * Explicit OAuth client identifier to present during authorization and token exchange.
     */
    client_id?: string;
    /**
     * OAuth client secret used for token exchange with a pre-registered client.
     */
    client_secret?: string;
    /**
     * Registered EMA client authentication method. Defaults to client_secret_basic when a secret is configured; requires a client secret.
     */
    token_endpoint_auth_method?: McpEmaTokenEndpointAuthMethod;
}
/**
 * Per-tool settings for a single MCP server tool.
 */
interface McpServerToolConfig {
    /**
     * Approval mode for this tool.
     */
    approval_mode?: AppToolApproval;
    /**
     * Token budget for this tool's output, before the standard 20% serialization allowance.
     */
    output_token_limit?: number;
}
/**
 * Memories settings loaded from config.toml.
 */
interface MemoriesToml {
    /**
     * Model used for memory consolidation.
     */
    consolidation_model?: string;
    /**
     * Service tier for memory consolidation. Defaults to Standard (`"default"`).
     */
    consolidation_service_tier?: string;
    /**
     * When `true`, expose dedicated memory tools through the extension tool surface.
     */
    dedicated_tools?: boolean;
    /**
     * When `true`, external context sources mark the thread `memory_mode` as `"polluted"`.
     */
    disable_on_external_context?: boolean;
    /**
     * Generate both versions while v1 is selected; v2 runs alone after cutover.
     */
    dual_write?: boolean;
    /**
     * Model used for thread summarisation.
     */
    extract_model?: string;
    /**
     * When `false`, newly created threads are stored with `memory_mode = "disabled"` in the state DB.
     */
    generate_memories?: boolean;
    /**
     * Maximum number of recent raw memories retained for global consolidation.
     */
    max_raw_memories_for_consolidation?: number;
    /**
     * Maximum age of the threads used for memories.
     */
    max_rollout_age_days?: number;
    /**
     * Maximum number of rollout candidates processed per pass.
     */
    max_rollouts_per_startup?: number;
    /**
     * Maximum number of days since a memory was last used before it becomes ineligible for phase 2 selection.
     */
    max_unused_days?: number;
    /**
     * Minimum remaining percentage required in Codex rate-limit windows before memory startup runs.
     */
    min_rate_limit_remaining_percent?: number;
    /**
     * Minimum idle time between last thread activity and memory creation (hours). > 12h recommended.
     */
    min_rollout_idle_hours?: number;
    /**
     * When `false`, skip injecting memory usage instructions into developer prompts.
     */
    use_memories?: boolean;
    /**
     * Selects the memory pipeline. Fresh profiles default to v2 when memories are enabled, unless dual-write is explicitly disabled; existing v1 profiles default to v1.
     */
    version?: MemoryVersion;
}
/**
 * Serializable representation of a provider definition.
 */
interface ModelProviderInfo {
    /**
     * Command-backed bearer-token configuration for this provider.
     */
    auth?: ModelProviderAuthInfo;
    /**
     * AWS SigV4 auth configuration for this provider.
     */
    aws?: ModelProviderAwsAuthInfo;
    /**
     * Base URL for the provider's OpenAI-compatible API.
     */
    base_url?: string;
    /**
     * Optional API capability overrides for a custom Responses-compatible provider. Unspecified capabilities retain their existing provider defaults.
     */
    capabilities?: ModelProviderCapabilities;
    /**
     * Absolute path to a Google ADC credential file. For GCP, overrides GOOGLE_APPLICATION_CREDENTIALS in the auth command's environment only.
     */
    credential_file?: string;
    /**
     * Optional HTTP headers to include in requests to this provider where the (key, value) pairs are the header name and _environment variable_ whose value should be used. If the environment variable is not set, or the value is empty, the header will not be included in the request.
     */
    env_http_headers?: {
        [k: string]: string;
    };
    /**
     * Environment variable that stores the user's API key for this provider.
     */
    env_key?: string;
    /**
     * Optional instructions to help the user get a valid value for the variable and set it.
     */
    env_key_instructions?: string;
    /**
     * Value to use with `Authorization: Bearer <token>` header. Use of this config is discouraged in favor of `env_key` for security reasons, but this may be necessary when using this programmatically.
     */
    experimental_bearer_token?: string;
    /**
     * Gateway access token from OAuth or a credential export command.
     */
    gateway_oauth?: GatewayOAuthConfig;
    /**
     * Additional HTTP headers to include in requests to this provider where the (key, value) pairs are the header name and value.
     */
    http_headers?: {
        [k: string]: string;
    };
    /**
     * Google Cloud location for the built-in GCP provider. Takes precedence over `GOOGLE_CLOUD_LOCATION`; defaults to `global` when neither is set.
     */
    location?: string;
    /**
     * Optional full URL for a Codex-native model catalog. When unset, OpenAI discovery uses the Codex backend unless `base_url` overrides the inference endpoint. The endpoint must serve the Codex catalog format, not the public `/v1/models` API.
     *
     * For built-in OpenAI, set this under `[model_providers.openai]`; other non-default provider overrides are rejected. The URL must use HTTPS and an allowed ChatGPT host. Other hosts require a custom provider. Inference still uses `openai_base_url`.
     *
     * Catalog requests use the provider's credentials, including an API key or ChatGPT access token. Only configure an endpoint you trust with those credentials. Setting this URL does not grant catalog access or guarantee that the endpoint accepts a regional API key. Existing discovery gates and entitlement checks apply.
     */
    model_catalog_url?: string;
    /**
     * Friendly display name.
     */
    name?: string;
    /**
     * Google Cloud project ID for the built-in GCP provider. Takes precedence over `GOOGLE_CLOUD_PROJECT` when deriving the Vertex AI endpoint.
     */
    project_id?: string;
    /**
     * Optional query parameters to append to the base URL.
     */
    query_params?: {
        [k: string]: string;
    };
    /**
     * Maximum number of times to retry a failed HTTP request to this provider.
     */
    request_max_retries?: number;
    /**
     * Does this provider require an OpenAI API key or ChatGPT login token? If true, the user is presented with a login screen on first run, and credentials are stored using the backend selected by `cli_auth_credentials_store`. If false (the default), the login screen is skipped, and the API key (if needed) comes from the environment variable specified by `env_key`.
     */
    requires_openai_auth?: boolean;
    /**
     * Idle timeout (in milliseconds) to wait for activity on a streaming response before treating the connection as lost.
     */
    stream_idle_timeout_ms?: number;
    /**
     * Number of times to retry reconnecting a dropped streaming response before failing.
     */
    stream_max_retries?: number;
    /**
     * Whether this provider supports the standalone web-search endpoint.
     */
    supports_standalone_web_search?: boolean;
    /**
     * Whether this provider supports the Responses API WebSocket transport.
     */
    supports_websockets?: boolean;
    /**
     * Maximum time (in milliseconds) to wait for a websocket connection attempt before treating it as failed.
     */
    websocket_connect_timeout_ms?: number;
    /**
     * Which wire protocol this provider expects.
     */
    wire_api?: WireApi & string;
}
/**
 * Configuration for obtaining a provider bearer token from a command.
 */
interface ModelProviderAuthInfo {
    /**
     * Command arguments.
     */
    args?: string[];
    /**
     * Command to execute. Bare names are resolved via `PATH`; paths are resolved against `cwd`.
     */
    command: string;
    /**
     * Working directory used when running the token command.
     */
    cwd?: AbsolutePathBuf;
    /**
     * Maximum age for the cached token before rerunning the command. Set to `0` to disable proactive refresh and only rerun after a 401 retry path.
     */
    refresh_interval_ms?: number;
    /**
     * Maximum time to wait for the token command to exit successfully.
     */
    timeout_ms?: number;
}
/**
 * AWS SigV4 auth configuration for a model provider.
 */
interface ModelProviderAwsAuthInfo {
    /**
     * Optional command used to reauthenticate after a refreshable AWS auth failure.
     */
    auth_refresh?: AwsAuthRefreshConfig;
    /**
     * Optional command whose exported credentials replace the AWS SDK credential chain.
     */
    credential_export?: CredentialExportConfig;
    /**
     * AWS profile name to use. When unset, the AWS SDK default chain decides.
     */
    profile?: string;
    /**
     * AWS region to use for provider-specific endpoints.
     */
    region?: string;
}
/**
 * Command used to refresh AWS credentials for a model provider.
 */
interface AwsAuthRefreshConfig {
    /**
     * Arguments passed to the refresh command.
     */
    args?: string[];
    /**
     * Executable to invoke directly, without a shell.
     */
    command: string;
    /**
     * Maximum time to wait for the refresh command to complete.
     */
    timeout_ms?: number;
}
/**
 * Command used to export credentials for a model provider.
 */
interface CredentialExportConfig {
    /**
     * Arguments passed to the credential export command.
     */
    args?: string[];
    /**
     * Executable to invoke directly, without a shell.
     */
    command: string;
    /**
     * Maximum time to wait for the credential export command to complete.
     */
    timeout_ms?: number;
}
/**
 * Overrides for the optional API features supported by a custom provider.
 */
interface ModelProviderCapabilities {
    /**
     * Whether the provider accepts explicit `access_programs.cyber` selections. Defaults to enabled for the built-in OpenAI provider and disabled otherwise. This does not grant program access or change authentication.
     */
    cyber_access_programs?: boolean;
    /**
     * Whether hosted web search may access the live web.
     */
    external_web_access?: boolean;
    /**
     * Remote context-compaction protocol; omission preserves provider defaults.
     */
    remote_compaction?: RemoteCompactionSupport;
}
interface GatewayOAuthSettings {
    authorization_url: string;
    client_id: string;
    /**
     * Where Codex stores this gateway's OAuth credentials. Defaults to the keyring-backed store.
     */
    credentials_store?: OAuthCredentialsStore;
    /**
     * Omit to send the gateway token via the Authorization header
     */
    delivery?: GatewayOAuthDelivery;
    /**
     * Optional device endpoint used when the terminal cannot open a browser for gateway sign-in.
     */
    device_authorization_url?: string;
    redirect_port?: number;
    resource?: string;
    scopes?: string[];
    token_url: string;
}
interface Notice {
    /**
     * Tracks scopes where external config migration prompts should be suppressed.
     */
    external_config_migration_prompts?: ExternalConfigMigrationPrompts;
    /**
     * Tracks whether the user opted out of Codex-managed fast defaults.
     */
    fast_default_opt_out?: boolean;
    /**
     * Tracks whether the user has acknowledged the full access warning prompt.
     */
    hide_full_access_warning?: boolean;
    /**
     * Tracks whether the user has acknowledged the AWS GovCloud guidance.
     */
    hide_gov_cloud_guidance?: boolean;
    /**
     * Tracks whether the user has seen the gpt-5.1-codex-max migration prompt
     */
    "hide_gpt-5.1-codex-max_migration_prompt"?: boolean;
    /**
     * Tracks whether the user has seen the model migration prompt
     */
    hide_gpt5_1_migration_prompt?: boolean;
    /**
     * Tracks whether the user opted out of the rate limit model switch reminder.
     */
    hide_rate_limit_model_nudge?: boolean;
    /**
     * Tracks whether the user has acknowledged the Windows world-writable directories warning.
     */
    hide_world_writable_warning?: boolean;
    /**
     * Tracks acknowledged model migrations as old->new model slug mappings.
     */
    model_migrations?: {
        [k: string]: string;
    };
}
/**
 * Settings for notices we display to users via the tui and app-server clients (primarily the Codex IDE extension). NOTE: these are different from notifications - notices are warnings, NUX screens, acknowledgements, etc.
 */
interface ExternalConfigMigrationPrompts {
    /**
     * Tracks whether home-level external config migration prompts are hidden.
     */
    home?: boolean;
    /**
     * Tracks the last time the home-level external config migration prompt was shown.
     */
    home_last_prompted_at?: number;
    /**
     * Tracks the last time a project-level external config migration prompt was shown.
     */
    project_last_prompted_at?: {
        [k: string]: number;
    };
    /**
     * Tracks which project paths have opted out of external config migration prompts.
     */
    projects?: {
        [k: string]: boolean;
    };
}
/**
 * Orchestrator-owned feature settings.
 */
interface OrchestratorToml {
    mcp?: FeatureToggleToml;
    /**
     * Legacy no-op setting retained for compatibility. Use `cloud.skills` to configure cloud skills.
     */
    skills?: FeatureToggleToml;
}
/**
 * OTEL settings loaded from config.toml. Fields are optional so we can apply defaults.
 */
interface OtelConfigToml {
    /**
     * Mark traces with environment (dev, staging, prod, test). Defaults to dev.
     */
    environment?: string;
    /**
     * Optional log exporter
     */
    exporter?: OtelExporterKind;
    /**
     * Command that prints a JSON object of HTTP headers for explicit OTLP HTTP exporters. Runs from CODEX_HOME. Repository-local configuration cannot set OTel options.
     */
    headers_helper?: string;
    /**
     * Interval between helper executions in milliseconds. Defaults to 29 minutes.
     */
    headers_helper_refresh_interval_ms?: number;
    /**
     * Opt in to logging final main-agent and spawned-subagent responses to an OTLP log exporter. Defaults to false. Response text can be sensitive and is capped at 64 KiB.
     */
    log_agent_responses?: boolean;
    /**
     * Opt in to logging completed Guardian assessments to an OTLP log exporter. Defaults to false. Rationales can be sensitive and are capped at 64 KiB.
     */
    log_guardian_assessments?: boolean;
    /**
     * Log successful SSE events whose kind ends in `.delta`. Defaults to true. Disabling this preserves errors, completion events, and metrics.
     */
    log_sse_deltas?: boolean;
    /**
     * Log user prompt in traces
     */
    log_user_prompt?: boolean;
    /**
     * Metrics exporter. Defaults to `statsig`, which follows `analytics.enabled`. Custom OTLP exporters are independent of `analytics.enabled`; `none` disables metrics export.
     */
    metrics_exporter?: OtelExporterKind;
    /**
     * Attributes to add to every exported trace span.
     */
    span_attributes?: {
        [k: string]: string;
    };
    /**
     * Byte limit for tool-result log output; independent of model-visible output.
     */
    tool_result?: ToolResultLogConfig;
    /**
     * Optional trace exporter
     */
    trace_exporter?: OtelExporterKind;
    /**
     * Semicolon-separated `key:value` fields to upsert into W3C tracestate members.
     */
    tracestate?: {
        [k: string]: {
            [k: string]: string;
        };
    };
}
interface OtelTlsConfig {
    "ca-certificate"?: AbsolutePathBuf;
    "client-certificate"?: AbsolutePathBuf;
    "client-private-key"?: AbsolutePathBuf;
}
/**
 * Limit for the text included in `codex.tool_result` log records. This does not affect model-visible output. Raising it can expose more tool data to logs.
 */
interface ToolResultLogConfig {
    /**
     * Maximum UTF-8 bytes before the truncation notice. Defaults to 2048.
     */
    max_bytes?: number;
    [k: string]: unknown;
}
interface PermissionsToml {
    [k: string]: unknown;
}
/**
 * Plugin activation and capability settings loaded from configuration layers.
 */
interface PluginsConfigToml {
    /**
     * Defaults for installed plugin activation. Omission preserves source enablement. Explicit plugin enablement settings override this default, but cannot enable an installation disabled by its source.
     */
    _default?: PluginsDefaultConfig;
    [k: string]: PluginConfig | PluginsDefaultConfig | undefined;
}
/**
 * Default activation settings for installed plugins.
 */
interface PluginsDefaultConfig {
    enabled?: boolean;
}
interface PluginConfig {
    /**
     * Connector-wide app settings keyed by connector ID. Ignored when this plugin is disabled by configuration. Explicit top-level app fields win.
     */
    apps?: {
        [k: string]: AppConfig;
    };
    /**
     * Provisioning metadata. Omission does not request provisioning. Only applies with `remote_plugin_id` and Plugin Service availability to the requesting user at provisioning time. Effective enablement, trusted provisioning policy, and authentication and authorization restrictions still apply. This value is not trusted authorization and does not trigger provisioning.
     */
    auto_provision?: boolean;
    /**
     * Explicit activation override. Omission inherits the installed-plugin default.
     */
    enabled?: boolean;
    /**
     * Per-MCP-server policy overlays for MCP servers contributed by this plugin.
     */
    mcp_servers?: {
        [k: string]: PluginMcpServerConfig;
    };
    /**
     * Release identifier used to pin the remote plugin to a specific release. Omission leaves release selection unchanged. Core stores this metadata without selecting or fetching a release.
     */
    release_id?: string;
    /**
     * Stable, unique identifier of a ChatGPT-hosted remote plugin. Availability to the requesting user is determined by Plugin Service at provisioning time.
     */
    remote_plugin_id?: string;
}
/**
 * Policy settings for a plugin-provided MCP server.
 *
 * This intentionally excludes transport settings: plugin manifests own how the MCP server is launched, while host config owns enablement, auth, and tool policy.
 */
interface PluginMcpServerConfig {
    /**
     * Approval mode for tools in this server unless a tool override exists.
     */
    default_tools_approval_mode?: AppToolApproval;
    /**
     * Explicit deny-list of tools. These tools are removed after applying `enabled_tools`.
     */
    disabled_tools?: string[];
    /**
     * When `false`, Codex skips initializing this plugin MCP server.
     */
    enabled?: boolean;
    /**
     * Explicit allow-list of tools exposed from this server.
     */
    enabled_tools?: string[];
    /**
     * Per-tool policy settings keyed by tool name.
     */
    tools?: {
        [k: string]: McpServerToolConfig;
    };
}
/**
 * Collection of common configuration options that a user can define as a unit in `config.toml`.
 */
interface ConfigProfile {
    analytics?: AnalyticsConfigToml;
    approval_policy?: AskForApproval;
    approvals_reviewer?: ApprovalsReviewer;
    chatgpt_base_url?: string;
    experimental_compact_prompt_file?: AbsolutePathBuf;
    experimental_use_unified_exec_tool?: boolean;
    /**
     * Optional feature toggles scoped to this profile.
     */
    features?: {
        agent_message_board?: boolean;
        agent_message_board_mcp?: boolean;
        analytics_plan_history?: boolean;
        api_key_cyber_access_programs?: boolean;
        api_key_model_discovery?: boolean;
        app_server_websocket_compression?: boolean;
        apply_patch_freeform?: boolean;
        apply_patch_preserve_line_endings?: boolean;
        apply_patch_streaming_events?: boolean;
        apps?: boolean;
        apps_early_resource_discovery?: boolean;
        apps_mcp_path_override?: boolean | {
            enabled?: boolean;
            path?: string;
        };
        async_compaction?: FeatureTomlFor_AsyncCompactionConfigToml;
        async_compaction_root_only?: boolean;
        auth_elicitation?: boolean;
        background_paginated_rollout_migration?: boolean;
        bedrock_setup_wizard?: boolean;
        browser_annotation_api?: boolean;
        browser_use?: boolean;
        browser_use_external?: boolean;
        browser_use_full_cdp_access?: boolean;
        catalog_apps_instructions?: boolean;
        chronicle?: boolean;
        cli_daybreak?: boolean;
        cli_resume_account_check?: boolean;
        code_mode?: FeatureTomlFor_CodeModeConfigToml;
        code_mode_buffered_exec?: boolean;
        code_mode_host?: FeatureTomlFor_CodeModeHostConfigToml;
        code_mode_host_grpc?: boolean;
        code_mode_host_output_truncation?: boolean;
        code_mode_interrupt?: boolean;
        code_mode_only?: boolean;
        code_mode_only_strict_3p_tools?: boolean;
        code_mode_prewarm?: boolean;
        code_mode_tool_description_first?: boolean;
        code_mode_tool_search?: boolean;
        codex_apps_mcp_2026_07_28?: boolean;
        codex_git_commit?: boolean;
        codex_hooks?: boolean;
        collab?: boolean;
        collaboration_modes?: boolean;
        command_sessions_world_state?: boolean;
        compaction_image_budget?: boolean;
        computer_use?: boolean;
        concurrent_reasoning_summaries?: boolean;
        connector_tool_result_passthrough?: boolean;
        connectors?: boolean;
        content_item_kinds?: boolean;
        context_management?: FeatureTomlFor_ContextManagementConfigToml;
        credential_masking?: boolean;
        critical_path_timing?: boolean;
        current_time_reminder?: FeatureTomlFor_CurrentTimeReminderConfigToml;
        cwd_relative_turn_diffs?: boolean;
        daemon_auto_start?: boolean;
        daemon_updates?: boolean;
        daybreak_program_propagation?: boolean;
        default_mode_request_user_input?: boolean;
        defer_mailbox_preemption?: boolean;
        deferred_executor?: boolean;
        deferred_tool_world_state?: boolean;
        elevated_windows_sandbox?: boolean;
        enable_experimental_windows_sandbox?: boolean;
        enable_fanout?: boolean;
        enable_mcp_apps?: boolean;
        enable_request_compression?: boolean;
        exec_permission_approvals?: boolean;
        executed_tool_call_metadata?: boolean;
        executor_capability_discovery?: boolean;
        executor_capability_discovery_v2?: boolean;
        experimental_use_unified_exec_tool?: boolean;
        experimental_windows_sandbox?: boolean;
        external_agent_memory_import?: boolean;
        external_migration?: boolean;
        fast_mode?: boolean;
        file_backed_tool_audio?: boolean;
        gateway_setup_wizard?: boolean;
        gcp_setup_wizard?: boolean;
        goals?: boolean;
        guardian_approval?: boolean;
        guardian_conversation_history_tools?: boolean;
        guardian_denial_reconsideration?: boolean;
        guardian_enhanced_node_repl_transcripts?: boolean;
        guardian_ext?: boolean;
        guardian_include_additional_context?: boolean;
        guardian_native_multi_agent_history?: boolean;
        guardian_nested_approval_context?: boolean;
        guardian_node_repl_transcript_images?: boolean;
        guardian_recorded_items?: boolean;
        guardian_reuse_parent_compaction?: boolean;
        guardian_root_handoff_context?: boolean;
        guardian_trust_orchestrator_connectors?: boolean;
        guardianv2?: FeatureTomlFor_GuardianV2ConfigToml;
        guardianv2_decisions_comparison?: boolean;
        guardianv3?: FeatureTomlFor_GuardianV3ConfigToml;
        hooks?: boolean;
        image_detail_original?: boolean;
        image_generation?: boolean;
        image_generation_animation?: boolean;
        image_resize_notice?: boolean;
        imagegenext?: boolean;
        in_app_browser?: boolean;
        in_app_chat?: boolean;
        in_app_dictation?: boolean;
        in_app_local_automation?: boolean;
        in_app_updates?: boolean;
        in_app_voice?: boolean;
        incremental_exec_tools?: boolean;
        incremental_tools?: boolean;
        incremental_tools_legacy?: boolean;
        incremental_tools_legacy_gcp?: boolean;
        instant_interrupt?: boolean;
        interrupt_on_cancel?: boolean;
        item_ids?: boolean;
        js_repl?: boolean;
        js_repl_tools_only?: boolean;
        local_thread_store_compression?: boolean;
        local_thread_store_shared_compression?: boolean;
        login_shell_package_path?: boolean;
        mcp_2026_07_28?: boolean;
        mcp_connection_sharing?: boolean;
        mcp_lazy_stdio_startup?: boolean;
        mcp_oauth_refresh_coordination?: boolean;
        mcp_shared_repl_cwd?: boolean;
        mcp_tool_list_changed?: boolean;
        memories?: boolean;
        memory_tool?: boolean;
        mentions_v2?: boolean;
        model_catalog_in_context?: boolean;
        multi_agent?: boolean;
        multi_agent_mode?: boolean;
        multi_agent_v2?: FeatureTomlFor_MultiAgentV2ConfigToml;
        multi_agent_v2_dynamic_tools?: boolean;
        multi_env_copy_file?: boolean;
        multi_environment_mcp?: boolean;
        network_proxy?: FeatureTomlFor_NetworkProxyConfigToml;
        non_prefixed_mcp_tool_names?: FeatureTomlFor_NonPrefixedMcpToolNamesConfigToml;
        nonfatal_clock_read_errors?: boolean;
        omit_app_server_notification_media?: boolean;
        omit_skill_descriptions?: boolean;
        output_token_replay?: boolean;
        per_environment_context?: boolean;
        personality?: boolean;
        plugin_discovery_prefetch?: boolean;
        plugin_hooks?: boolean;
        plugin_sharing?: boolean;
        plugins?: boolean;
        powershell_shell_version?: boolean;
        prediction_preserve_parent_tools?: boolean;
        prefer_mxc?: boolean;
        prevent_idle_sleep?: boolean;
        psp?: boolean;
        realtime_conversation?: boolean;
        realtime_frames_local?: boolean;
        reasoning_effort_override?: boolean;
        recommended_plugins?: boolean;
        remote_compaction_v2?: boolean;
        remote_control?: boolean;
        remote_models?: boolean;
        remote_plugin?: boolean;
        request_permissions?: boolean;
        request_permissions_tool?: boolean;
        request_rule?: boolean;
        resize_all_images?: boolean;
        respect_system_proxy?: boolean;
        responses_websockets?: boolean;
        responses_websockets_v2?: boolean;
        restored_history_prewarm?: boolean;
        retain_client_developer_messages?: boolean;
        retain_client_tool_outputs?: boolean;
        rollout_budget?: FeatureTomlFor_RolloutBudgetConfigToml;
        runtime_agent_instances?: FeatureTomlFor_RuntimeAgentInstancesConfigToml;
        runtime_metrics?: boolean;
        safe_image_decoder?: boolean;
        search_tool?: boolean;
        secret_auth_storage?: boolean;
        send_async_message?: boolean;
        send_message_to_user_async?: boolean;
        shell_snapshot?: boolean;
        shell_snapshot_v2?: boolean;
        shell_tool?: boolean;
        shell_zsh_fork?: boolean;
        simplified_selection_hints?: boolean;
        skill_catalog_deltas?: boolean;
        skill_env_var_dependency_prompt?: boolean;
        skill_mcp_dependency_install?: boolean;
        skill_search?: boolean;
        skip_host_skill_discovery?: boolean;
        sleep_tool?: FeatureTomlFor_SleepToolConfigToml;
        sqlite?: boolean;
        stable_environment_tools?: boolean;
        standalone_web_search?: boolean;
        steer?: boolean;
        step_model_switching?: boolean;
        subagent_default_context_limits?: boolean;
        subagent_thread_environments?: boolean;
        suppress_model_change_announcements?: boolean;
        system_proxy_fallback?: boolean;
        telepathy?: boolean;
        terminal_resize_reflow?: boolean;
        terminal_visualization_instructions?: boolean;
        token_budget?: FeatureTomlFor_TokenBudgetConfigToml;
        tool_call_mcp_elicitation?: boolean;
        tool_registry?: ToolRegistryConfigToml;
        tool_search?: boolean;
        tool_search_always_defer_mcp_tools?: boolean;
        tool_suggest?: boolean;
        transcript_v2?: boolean;
        tui_app_server?: boolean;
        tui_extensions_statusline?: boolean;
        tui_multi_backend?: boolean;
        tui_workspace?: boolean;
        ultrafast_mode?: boolean;
        unavailable_dummy_tools?: boolean;
        unbounded_connection_retries?: boolean;
        undo?: boolean;
        unified_exec?: boolean;
        unified_exec_tty?: boolean;
        unified_exec_zsh_fork?: boolean;
        unified_image_budget?: boolean;
        untrusted_as_tool_output?: boolean;
        use_agent_identity?: boolean;
        use_legacy_landlock?: boolean;
        use_linux_sandbox_bwrap?: boolean;
        use_xaa?: boolean;
        utc_environment_date?: boolean;
        view_image?: boolean;
        wake_on_agent_messages?: boolean;
        web_search?: boolean;
        web_search_cached?: boolean;
        web_search_request?: boolean;
        windows_sandbox_service?: boolean;
        workspace_dependencies?: boolean;
        workspace_owner_usage_nudge?: boolean;
        worktrees?: boolean;
        write_stdin_approval?: boolean;
    };
    include_apps_instructions?: boolean;
    include_collaboration_mode_instructions?: boolean;
    include_environment_context?: boolean;
    include_environment_context_time?: boolean;
    include_permissions_instructions?: boolean;
    model?: string;
    /**
     * Optional path to a JSON model catalog (applied on startup only).
     */
    model_catalog_json?: AbsolutePathBuf;
    /**
     * Optional path to a file containing model instructions.
     */
    model_instructions_file?: AbsolutePathBuf;
    /**
     * The key in the `model_providers` map identifying the [`ModelProviderInfo`] to use.
     */
    model_provider?: string;
    model_reasoning_effort?: ReasoningEffort;
    model_reasoning_summary?: ReasoningSummary;
    model_verbosity?: Verbosity;
    oss_provider?: string;
    /**
     * Deprecated: `friendly` and `pragmatic` no longer select a style.
     */
    personality?: Personality;
    plan_mode_reasoning_effort?: ReasoningEffort;
    sandbox_mode?: SandboxMode;
    /**
     * Optional explicit service tier request id for new turns (for example `default`, `priority`, or `flex`; legacy `fast` also works).
     */
    service_tier?: string;
    tools?: ToolsToml;
    /**
     * TUI settings scoped to this profile.
     */
    tui?: ProfileTui;
    web_search?: WebSearchMode;
    windows?: WindowsToml;
}
interface ToolsToml {
    experimental_request_user_input?: ExperimentalRequestUserInput;
    update_plan?: UpdatePlanToolConfig;
    web_search?: WebSearchToolConfig;
}
interface ExperimentalRequestUserInput {
    enabled?: boolean;
}
interface UpdatePlanToolConfig {
    enabled?: boolean;
}
interface WebSearchToolConfig {
    allowed_domains?: string[];
    context_size?: WebSearchContextSize;
    location?: WebSearchLocation;
}
interface WebSearchLocation {
    city?: string;
    country?: string;
    region?: string;
    timezone?: string;
}
/**
 * TUI settings supported inside a named profile.
 */
interface ProfileTui {
    /**
     * Preferred layout for resume/fork session picker results.
     */
    session_picker_view?: SessionPickerViewMode;
}
interface WindowsToml {
    /**
     * False blocks both explicit MXC configuration and automatic selection.
     */
    allow_mxc?: boolean;
    sandbox?: WindowsSandboxModeToml;
}
interface ProjectConfig {
    trust_level?: TrustLevel;
}
interface RealtimeToml {
    transport?: RealtimeTransport;
    type?: RealtimeWsMode;
    version?: RealtimeConversationVersion;
    voice?: RealtimeVoice;
}
interface ResponsesToml {
    /**
     * When to process response items, including text and tool calls. Defaults to `streaming`.
     */
    process_mode?: ResponseProcessMode;
}
/**
 * Storage budgets for one native rollout trace, shared by the root and its children.
 */
interface RolloutTraceToml {
    /**
     * Maximum bytes for the manifest, event log, and compressed payload shards. Defaults to 256 MiB.
     */
    max_bytes?: number;
    /**
     * Maximum uncompressed bytes retained per new body or separated value. Defaults to 64 MiB.
     */
    max_payload_bytes?: number;
}
interface SandboxWorkspaceWrite {
    exclude_slash_tmp?: boolean;
    exclude_tmpdir_env_var?: boolean;
    network_access?: boolean;
    writable_roots?: AbsolutePathBuf[];
}
interface SkillsConfig {
    bundled?: BundledSkillsConfig;
    config?: SkillConfig[];
    /**
     * Whether turns receive the automatic skills instructions block.
     */
    include_instructions?: boolean;
    /**
     * Maximum tokens used by the available-skills catalog. Defaults to 2% of the model context window and is capped at 10,000 tokens when set.
     */
    max_context_tokens?: number;
}
interface BundledSkillsConfig {
    enabled?: boolean;
}
interface SkillConfig {
    enabled: boolean;
    /**
     * Name-based selector.
     */
    name?: string;
    /**
     * Path-based selector.
     */
    path?: AbsolutePathBuf;
}
interface ToolSuggestConfig {
    disabled_tools?: ToolSuggestDisabledTool[];
    discoverables?: ToolSuggestDiscoverable[];
}
interface ToolSuggestDisabledTool {
    id: string;
    type: ToolSuggestDiscoverableType;
}
interface ToolSuggestDiscoverable {
    id: string;
    type: ToolSuggestDiscoverableType;
}
/**
 * Collection of settings that are specific to the TUI.
 */
interface Tui {
    /**
     * Last selected grouping in Agent Command Center.
     */
    agents_overview_grouping?: AgentsOverviewGrouping & string;
    /**
     * Controls whether the TUI uses the terminal's alternate screen buffer.
     *
     * - `auto` (default): Use alternate screen. - `always`: Always use alternate screen. - `never`: Never use alternate screen (inline mode only, preserves scrollback).
     */
    alternate_screen?: AltScreenMode & string;
    /**
     * Enable animations (welcome screen, shimmer effects, spinners). Defaults to `true`.
     */
    animations?: boolean;
    /**
     * Generate automatic conversation recaps when the terminal is unfocused. Defaults to `true`. Disabling this leaves `/recap` available on demand.
     */
    auto_recap?: boolean;
    /**
     * Summarize tool calls and collapse completed turns in the full-screen transcript. Defaults to `false`.
     */
    collapse_turn_details?: boolean;
    /**
     * Copy selected transcript, footer, or composer text when the mouse button is released. Defaults to `auto`: enabled except in direct terminals known to forward their native copy shortcut (Ghostty 1.2+, Kitty on macOS, Windows Terminal, and VS Code on Windows). Unknown terminals, Ghostty without a recognized version, and tmux/Zellij default to copying.
     */
    copy_on_select?: CopyOnSelect & string;
    /**
     * Deselect read-only transcript or footer text after Copy on select confirms delivery. Editable composer selections remain visible. Defaults to `false` and has no effect when Copy on select is off.
     */
    copy_on_select_clear_selection?: boolean;
    /**
     * Preferred hosts for new conversations, indexed by project and local user identity. Read from the user configuration only; values are never endpoints or credentials.
     */
    default_hosts?: {
        [k: string]: {
            [k: string]: string;
        };
    };
    /**
     * When true, disables burst-paste detection for typed input entirely. All characters are inserted as they are received, and no buffering or placeholder replacement will occur for fast keypress bursts. Overrides the legacy top-level `disable_paste_burst` setting. Defaults to `false`.
     */
    disable_paste_burst?: boolean;
    /**
     * Individual visual effects. Each also requires animations to be enabled.
     */
    effects?: TuiEffects;
    /**
     * Own the fullscreen transcript, including scrolling, selection, and search. Defaults to `true`; alternate-screen restrictions take precedence.
     */
    fullscreen_transcript?: boolean;
    /**
     * Keybinding overrides for the TUI.
     *
     * This supports rebinding selected actions globally and by context. Context bindings take precedence over `global` bindings.
     */
    keymap?: TuiKeymap;
    /**
     * Startup tooltip availability NUX state persisted by the TUI.
     */
    model_availability_nux?: ModelAvailabilityNuxConfig;
    /**
     * Mouse wheel speed multiplier for transcript scrolling, based on one row per event. Defaults to `1.0`. Positive fractional values slow scrolling; values above `1.0` speed it up.
     */
    mouse_scroll_speed?: number;
    /**
     * Controls whether TUI notifications are delivered only when the terminal is unfocused or regardless of focus. Defaults to `unfocused`.
     */
    notification_condition?: NotificationCondition & string;
    /**
     * Notification method to use for terminal notifications. Defaults to `auto`.
     */
    notification_method?: NotificationMethod & string;
    /**
     * Enable desktop notifications from the TUI. Defaults to `true`.
     */
    notifications?: Notifications & boolean;
    /**
     * Pet id to preselect in the terminal pet picker.
     *
     * Custom pet ids resolve against CODEX_HOME/pets/<pet-id>/pet.json.
     */
    pet?: string;
    /**
     * Where the terminal pet should anchor vertically.
     *
     * Defaults to `composer`, which follows the current TUI composer viewport.
     */
    pet_anchor?: TuiPetAnchor & string;
    /**
     * Saved inputs keyed by a single digit (`0` through `9`).
     */
    presets?: {
        [k: string]: Preset;
    };
    /**
     * Escape returns from async questions to the composer, preserving the answer draft.
     */
    question_esc_back?: boolean;
    /**
     * Start the TUI in raw scrollback mode for copy-friendly transcript output. Defaults to `false`.
     */
    raw_output_mode?: boolean;
    /**
     * Rich content rendering. Independent of animations and visual effects.
     */
    rendering?: TuiRendering;
    /**
     * Working directory to use when resuming or forking a session. When unset, prompt if the current and session directories differ.
     */
    resume_cwd?: ResumeCwdMode;
    /**
     * Right-click text paste fallback. Defaults to `auto` (Windows/WSL/Linux). `on` also enables macOS; neither mode reads over SSH or in recognized VS Code terminals. This controls the fullscreen fallback, not the terminal's own paste binding.
     */
    right_click_paste?: RightClickPaste & string;
    /**
     * Records the one-time screen-reader detection attempt. Either value skips detection.
     */
    screen_reader_detection_done?: boolean;
    /**
     * Preferred layout for resume/fork session picker results.
     */
    session_picker_view?: SessionPickerViewMode;
    /**
     * Show informational notices about connected app server version differences. Defaults to `true`; this does not control compatibility errors or version status.
     */
    show_server_version_notice?: boolean;
    /**
     * Show startup tooltips in the TUI welcome screen. Defaults to `true`.
     */
    show_tooltips?: boolean;
    /**
     * Preferred docked sidebar width as a percentage of the terminal. Defaults to one third.
     */
    sidebar_width_percent?: number;
    /**
     * Ordered list of status line item identifiers.
     *
     * When set, the TUI renders the selected items as the status line. When unset, the TUI defaults to: `model-with-reasoning`, `current-dir`, and `thread-name`.
     */
    status_line?: string[];
    /**
     * Local status line selection. Set to "default" for built-in items or specify an MCP server and tool.
     */
    status_line_provider?: StatusLineSelection;
    /**
     * Color status line items with colors derived from the active syntax theme. Defaults to `true`.
     */
    status_line_use_colors?: boolean;
    /**
     * Trim terminal resize-reflow replay to the most recent rendered terminal rows when the transcript exceeds this cap. Omit to use Codex's terminal-specific default. Set to `0` to keep all rendered rows.
     */
    terminal_resize_reflow_max_rows?: number;
    /**
     * Ordered list of terminal title item identifiers.
     *
     * When set, the TUI renders the selected items into the terminal window/tab title. When unset, the TUI defaults to: `activity`, `thread-name`, and `project-name`. The `activity` item spins while working and shows an action-required message when blocked on the user.
     */
    terminal_title?: string[];
    /**
     * Syntax highlighting theme name (kebab-case).
     *
     * When set, overrides automatic light/dark theme detection. Use `/theme` in the TUI or see `$CODEX_HOME/themes` for custom themes.
     */
    theme?: string;
    /**
     * Start the composer in Vim mode (`Normal`) by default. Defaults to `false`.
     */
    vim_mode_default?: boolean;
}
/**
 * Optional visual effects. Disabling an effect preserves its underlying activity.
 */
interface TuiEffects {
    /**
     * Animate reasoning-effort changes in the composer and footer.
     */
    effort?: boolean;
    /**
     * Animate activity bullets and loading spinners.
     */
    progress?: boolean;
    /**
     * Shimmer status and loading text.
     */
    shimmer?: boolean;
    /**
     * Animate the composer starfield.
     */
    starfield?: boolean;
    /**
     * Blink the terminal-title indicator when user action is required.
     */
    title?: boolean;
    /**
     * Animate the welcome artwork.
     */
    welcome?: boolean;
}
/**
 * Raw keymap configuration from `[tui.keymap]`.
 *
 * Each context contains action-level overrides. Missing actions inherit from built-in defaults, and selected chat/composer actions can fall back through `global` during runtime resolution.
 *
 * This type is intentionally a persistence shape, not the structure used by input handlers. Runtime consumers should resolve it into `RuntimeKeymap` first so precedence, empty-list unbinding, and duplicate-key validation are applied consistently.
 */
interface TuiKeymap {
    agents?: TuiAgentsKeymap;
    approval?: TuiApprovalKeymap;
    chat?: TuiChatKeymap;
    composer?: TuiComposerKeymap;
    editor?: TuiEditorKeymap;
    global?: TuiGlobalKeymap;
    list?: TuiListKeymap;
    pager?: TuiPagerKeymap;
    vim_normal?: TuiVimNormalKeymap;
    vim_operator?: TuiVimOperatorKeymap;
    vim_search?: TuiVimSearchKeymap;
    vim_text_object?: TuiVimTextObjectKeymap;
}
/**
 * Shortcuts specific to the shared agents overview.
 */
interface TuiAgentsKeymap {
    /**
     * Archive the selected task and its child agents after confirmation.
     */
    archive?: KeybindingsSpec;
    /**
     * Permanently delete the selected task and its child agents after confirmation.
     */
    delete?: KeybindingsSpec;
    /**
     * Fork the selected conversation and open the new session.
     */
    fork?: KeybindingsSpec;
    /**
     * Hide the selected task until explicitly resumed or the TUI restarts.
     */
    hide?: KeybindingsSpec;
    /**
     * Open a new session in the selected checkout.
     */
    new_task?: KeybindingsSpec;
    /**
     * Open a new session in a worktree from the project default branch.
     */
    new_worktree?: KeybindingsSpec;
    /**
     * Select the first task in the next group.
     */
    next_group?: KeybindingsSpec;
    /**
     * Select the first task in the previous group.
     */
    previous_group?: KeybindingsSpec;
    /**
     * Rename the selected task.
     */
    rename?: KeybindingsSpec;
    /**
     * Open the session resume picker.
     */
    resume?: KeybindingsSpec;
    /**
     * Search the available agent tasks.
     */
    search?: KeybindingsSpec;
    /**
     * Stop the selected running task.
     */
    stop?: KeybindingsSpec;
    /**
     * Toggle grouping tasks by status or project.
     */
    toggle_grouping?: KeybindingsSpec;
    /**
     * Pin or unpin the selected task in the shared sidebar section.
     */
    toggle_pin?: KeybindingsSpec;
}
/**
 * Approval overlay keybindings.
 */
interface TuiApprovalKeymap {
    /**
     * Approve the primary option.
     */
    approve?: KeybindingsSpec;
    /**
     * Approve with exec-policy prefix when that option exists.
     */
    approve_for_prefix?: KeybindingsSpec;
    /**
     * Approve for session when that option exists.
     */
    approve_for_session?: KeybindingsSpec;
    /**
     * Cancel an elicitation request.
     */
    cancel?: KeybindingsSpec;
    /**
     * Decline and provide corrective guidance.
     */
    decline?: KeybindingsSpec;
    /**
     * Deny without providing follow-up guidance.
     */
    deny?: KeybindingsSpec;
    /**
     * Open the full-screen approval details view.
     */
    open_fullscreen?: KeybindingsSpec;
    /**
     * Open the thread that requested approval when shown from another thread.
     */
    open_thread?: KeybindingsSpec;
}
/**
 * Chat context keybindings.
 */
interface TuiChatKeymap {
    /**
     * Decrease the active reasoning effort.
     */
    decrease_reasoning_effort?: KeybindingsSpec;
    /**
     * Move up through pending async questions, then edit the most recently queued message.
     */
    edit_queued_message?: KeybindingsSpec;
    /**
     * Increase the active reasoning effort.
     */
    increase_reasoning_effort?: KeybindingsSpec;
    /**
     * Interrupt the active turn.
     */
    interrupt_turn?: KeybindingsSpec;
    /**
     * Switch to the next available permission mode.
     */
    next_permission_mode?: KeybindingsSpec;
    /**
     * Open saved prompts and slash commands.
     */
    open_presets?: KeybindingsSpec;
    /**
     * Switch to the previous available permission mode.
     */
    previous_permission_mode?: KeybindingsSpec;
    /**
     * Move back through pending async questions toward the composer.
     */
    prompt_stack_back?: KeybindingsSpec;
    /**
     * Skip the focused question.
     */
    skip_question?: KeybindingsSpec;
    /**
     * Start or stop a voice conversation.
     */
    toggle_voice?: KeybindingsSpec;
    /**
     * Toggle the microphone in an active voice conversation.
     */
    toggle_voice_mute?: KeybindingsSpec;
}
/**
 * Composer context keybindings. These override corresponding `global` actions.
 */
interface TuiComposerKeymap {
    /**
     * Move to the next match in reverse history search.
     */
    history_search_next?: KeybindingsSpec;
    /**
     * Open reverse history search or move to the previous match.
     */
    history_search_previous?: KeybindingsSpec;
    /**
     * Queue the current composer draft while a task is running.
     */
    queue?: KeybindingsSpec;
    /**
     * Redo an undone composer edit.
     */
    redo?: KeybindingsSpec;
    /**
     * Submit the current composer draft.
     */
    submit?: KeybindingsSpec;
    /**
     * Toggle the composer shortcut overlay.
     */
    toggle_shortcuts?: KeybindingsSpec;
    /**
     * Undo the last edit to the composer draft.
     */
    undo?: KeybindingsSpec;
}
/**
 * Editor context keybindings for text editing inside text areas.
 */
interface TuiEditorKeymap {
    /**
     * Delete one grapheme to the left.
     */
    delete_backward?: KeybindingsSpec;
    /**
     * Delete the previous word.
     */
    delete_backward_word?: KeybindingsSpec;
    /**
     * Delete one grapheme to the right.
     */
    delete_forward?: KeybindingsSpec;
    /**
     * Delete the next word.
     */
    delete_forward_word?: KeybindingsSpec;
    /**
     * Insert a newline in the editor.
     */
    insert_newline?: KeybindingsSpec;
    /**
     * Kill text from cursor to line end.
     */
    kill_line_end?: KeybindingsSpec;
    /**
     * Kill text from cursor to line start.
     */
    kill_line_start?: KeybindingsSpec;
    /**
     * Kill the current line.
     */
    kill_whole_line?: KeybindingsSpec;
    /**
     * Move cursor down one visual line.
     */
    move_down?: KeybindingsSpec;
    /**
     * Move cursor left by one grapheme.
     */
    move_left?: KeybindingsSpec;
    /**
     * Move cursor to end of line.
     */
    move_line_end?: KeybindingsSpec;
    /**
     * Move cursor to beginning of line.
     */
    move_line_start?: KeybindingsSpec;
    /**
     * Move cursor right by one grapheme.
     */
    move_right?: KeybindingsSpec;
    /**
     * Move cursor up one visual line.
     */
    move_up?: KeybindingsSpec;
    /**
     * Move cursor to beginning of previous word.
     */
    move_word_left?: KeybindingsSpec;
    /**
     * Move cursor to end of next word.
     */
    move_word_right?: KeybindingsSpec;
    /**
     * Yank the kill buffer.
     */
    yank?: KeybindingsSpec;
}
/**
 * Global keybindings. These are used when a context does not define an override.
 */
interface TuiGlobalKeymap {
    /**
     * Change where a new conversation runs.
     */
    change_host?: KeybindingsSpec;
    /**
     * Choose a saved environment for a new Cloud conversation.
     */
    choose_cloud_environment?: KeybindingsSpec;
    /**
     * Clear the terminal UI.
     */
    clear_terminal?: KeybindingsSpec;
    /**
     * Close the active sidebar tab.
     */
    close_sidebar_tab?: KeybindingsSpec;
    /**
     * Copy the last agent response to the clipboard.
     */
    copy?: KeybindingsSpec;
    /**
     * Equalize visible pane widths.
     */
    equalize_pane_widths?: KeybindingsSpec;
    /**
     * Find text in the full transcript.
     */
    find_transcript?: KeybindingsSpec;
    /**
     * Focus activity groups in the owned transcript to inspect their details.
     */
    focus_activity?: KeybindingsSpec;
    /**
     * Focus the main conversation composer.
     */
    focus_main_composer?: KeybindingsSpec;
    /**
     * Focus the parent conversation.
     */
    focus_pane_left?: KeybindingsSpec;
    /**
     * Focus the open side conversation.
     */
    focus_pane_right?: KeybindingsSpec;
    /**
     * Focus the side conversation, or hide it when already focused.
     */
    focus_sidebar_content?: KeybindingsSpec;
    /**
     * Open the sidebar tab chooser.
     */
    focus_sidebar_tabs?: KeybindingsSpec;
    /**
     * Hide the focused sidebar pane.
     */
    hide_pane?: KeybindingsSpec;
    /**
     * Prefix for persistent, context-aware shortcut menus.
     */
    leader?: KeybindingsSpec;
    /**
     * Maximize the focused pane width.
     */
    maximize_pane_width?: KeybindingsSpec;
    /**
     * Minimize the focused pane width.
     */
    minimize_pane_width?: KeybindingsSpec;
    /**
     * Move the divider left when the side pane has focus.
     */
    move_divider_left?: KeybindingsSpec;
    /**
     * Move the divider right when the side pane has focus.
     */
    move_divider_right?: KeybindingsSpec;
    /**
     * Open the shared agent-session overview.
     */
    open_agents?: KeybindingsSpec;
    /**
     * Open the external editor for the current draft.
     */
    open_external_editor?: KeybindingsSpec;
    /**
     * Open the transcript overlay.
     */
    open_transcript?: KeybindingsSpec;
    /**
     * Queue the current composer draft while a task is running.
     */
    queue?: KeybindingsSpec;
    /**
     * Enter keyboard resize mode for visible dividers.
     */
    resize_panes?: KeybindingsSpec;
    /**
     * Enter keyboard selection mode for the transcript.
     */
    select_transcript?: KeybindingsSpec;
    /**
     * Switch to the next sidebar tab.
     */
    sidebar_down?: KeybindingsSpec;
    /**
     * Switch to the previous sidebar tab.
     */
    sidebar_up?: KeybindingsSpec;
    /**
     * Submit the current composer draft.
     */
    submit?: KeybindingsSpec;
    /**
     * Toggle Fast mode.
     */
    toggle_fast_mode?: KeybindingsSpec;
    /**
     * Zoom or restore the focused pane.
     */
    toggle_pane_zoom?: KeybindingsSpec;
    /**
     * Toggle raw scrollback mode for copy-friendly transcript selection.
     */
    toggle_raw_output?: KeybindingsSpec;
    /**
     * Toggle the composer shortcut overlay.
     */
    toggle_shortcuts?: KeybindingsSpec;
    /**
     * Switch between a side conversation and its parent without closing either.
     */
    toggle_side_conversation?: KeybindingsSpec;
    /**
     * Toggle Vim mode for the composer input.
     */
    toggle_vim_mode?: KeybindingsSpec;
}
/**
 * List selection context keybindings for popup-style selectable lists.
 */
interface TuiListKeymap {
    /**
     * Accept current selection.
     */
    accept?: KeybindingsSpec;
    /**
     * Cancel and close selection view.
     */
    cancel?: KeybindingsSpec;
    /**
     * Jump to the last list item.
     */
    jump_bottom?: KeybindingsSpec;
    /**
     * Jump to the first list item.
     */
    jump_top?: KeybindingsSpec;
    /**
     * Move list selection down.
     */
    move_down?: KeybindingsSpec;
    /**
     * Move horizontally left in list pickers that support horizontal actions.
     */
    move_left?: KeybindingsSpec;
    /**
     * Move horizontally right in list pickers that support horizontal actions.
     */
    move_right?: KeybindingsSpec;
    /**
     * Move list selection up.
     */
    move_up?: KeybindingsSpec;
    /**
     * Move list selection down by one page.
     */
    page_down?: KeybindingsSpec;
    /**
     * Move list selection up by one page.
     */
    page_up?: KeybindingsSpec;
}
/**
 * Pager context keybindings for transcript and static overlays.
 */
interface TuiPagerKeymap {
    /**
     * Close the pager overlay.
     */
    close?: KeybindingsSpec;
    /**
     * Close the transcript overlay via its dedicated toggle key.
     */
    close_transcript?: KeybindingsSpec;
    /**
     * Find text in a transcript pager.
     */
    find?: KeybindingsSpec;
    /**
     * Scroll down by half a page.
     */
    half_page_down?: KeybindingsSpec;
    /**
     * Scroll up by half a page.
     */
    half_page_up?: KeybindingsSpec;
    /**
     * Jump to the end.
     */
    jump_bottom?: KeybindingsSpec;
    /**
     * Jump to the beginning.
     */
    jump_top?: KeybindingsSpec;
    /**
     * Mark Markdown structure under the caret in transcript selection mode.
     */
    mark_markdown?: KeybindingsSpec;
    /**
     * Scroll down by one page.
     */
    page_down?: KeybindingsSpec;
    /**
     * Scroll up by one page.
     */
    page_up?: KeybindingsSpec;
    /**
     * Scroll down by one row.
     */
    scroll_down?: KeybindingsSpec;
    /**
     * Scroll up by one row.
     */
    scroll_up?: KeybindingsSpec;
}
/**
 * Vim normal-mode keybindings for modal editing inside text areas.
 *
 * Actions that use uppercase letters (like `A` for append-line-end) should be specified as `shift-a` in config; the runtime matcher handles cross-terminal shift-reporting differences automatically.
 */
interface TuiVimNormalKeymap {
    /**
     * Enter insert mode after cursor (`a`).
     */
    append_after_cursor?: KeybindingsSpec;
    /**
     * Enter insert mode at end of line (`A`).
     */
    append_line_end?: KeybindingsSpec;
    /**
     * Cancel a pending operator and return to normal mode.
     */
    cancel_operator?: KeybindingsSpec;
    /**
     * Change from cursor to end of line and enter insert mode (`C`).
     */
    change_to_line_end?: KeybindingsSpec;
    /**
     * Delete character under cursor (`x`).
     */
    delete_char?: KeybindingsSpec;
    /**
     * Delete from cursor to end of line (`D`).
     */
    delete_to_line_end?: KeybindingsSpec;
    /**
     * Enter insert mode at cursor (`i`).
     */
    enter_insert?: KeybindingsSpec;
    /**
     * Enter replace mode and overwrite characters under the cursor (`R`).
     */
    enter_replace_mode?: KeybindingsSpec;
    /**
     * Find the previous character on the current line (`F`).
     */
    find_backward?: KeybindingsSpec;
    /**
     * Find the next character on the current line (`f`).
     */
    find_forward?: KeybindingsSpec;
    /**
     * Enter insert mode at first non-blank of line (`I`).
     */
    insert_line_start?: KeybindingsSpec;
    /**
     * Jump to the last buffer line (`G`).
     */
    jump_bottom?: KeybindingsSpec;
    /**
     * Begin a jump to the first buffer line (`gg`).
     */
    jump_top?: KeybindingsSpec;
    /**
     * Move cursor down (`j`), or recall newer composer history at history boundaries.
     */
    move_down?: KeybindingsSpec;
    /**
     * Move cursor left (`h`).
     */
    move_left?: KeybindingsSpec;
    /**
     * Move cursor to end of line (`$`).
     */
    move_line_end?: KeybindingsSpec;
    /**
     * Move cursor to start of line (`0`).
     */
    move_line_start?: KeybindingsSpec;
    /**
     * Move cursor right (`l`).
     */
    move_right?: KeybindingsSpec;
    /**
     * Move cursor up (`k`), or recall older composer history at history boundaries.
     */
    move_up?: KeybindingsSpec;
    /**
     * Move cursor to start of previous word (`b`).
     */
    move_word_backward?: KeybindingsSpec;
    /**
     * Move cursor to end of current/next word (`e`).
     */
    move_word_end?: KeybindingsSpec;
    /**
     * Move cursor to start of next word (`w`).
     */
    move_word_forward?: KeybindingsSpec;
    /**
     * Open a new line above and enter insert mode (`O`).
     */
    open_line_above?: KeybindingsSpec;
    /**
     * Open a new line below and enter insert mode (`o`).
     */
    open_line_below?: KeybindingsSpec;
    /**
     * Paste after cursor (`p`).
     */
    paste_after?: KeybindingsSpec;
    /**
     * Redo the last undone edit (`ctrl-r`).
     */
    redo?: KeybindingsSpec;
    /**
     * Repeat the last complete edit (`.`).
     */
    repeat_last_change?: KeybindingsSpec;
    /**
     * Replace the character under the cursor (`r`).
     */
    replace_char?: KeybindingsSpec;
    /**
     * Begin change operator; next keys select a text object.
     */
    start_change_operator?: KeybindingsSpec;
    /**
     * Begin delete operator; next key selects motion (`d`).
     */
    start_delete_operator?: KeybindingsSpec;
    /**
     * Begin yank operator; next key selects motion (`y`).
     */
    start_yank_operator?: KeybindingsSpec;
    /**
     * Delete character under cursor and enter insert mode (`s`).
     */
    substitute_char?: KeybindingsSpec;
    /**
     * Stop after the previous character on the current line (`T`).
     */
    till_backward?: KeybindingsSpec;
    /**
     * Stop before the next character on the current line (`t`).
     */
    till_forward?: KeybindingsSpec;
    /**
     * Undo the last complete edit (`u`).
     */
    undo?: KeybindingsSpec;
    /**
     * Yank the entire line (`Y`).
     */
    yank_line?: KeybindingsSpec;
}
/**
 * Vim operator-pending keybindings for modal editing inside text areas.
 *
 * This context is active only while waiting for a motion after `d` or `y`. Repeating the operator key (`dd`, `yy`) targets the entire line. Pressing `Esc` cancels the pending operator and returns to normal mode without modifying text.
 */
interface TuiVimOperatorKeymap {
    /**
     * Cancel the pending operator and return to normal mode.
     */
    cancel?: KeybindingsSpec;
    /**
     * Repeat delete operator to delete the whole line (`dd`).
     */
    delete_line?: KeybindingsSpec;
    /**
     * Motion: down one line (`j`).
     */
    motion_down?: KeybindingsSpec;
    /**
     * Motion: find the previous character on the current line (`F`).
     */
    motion_find_backward?: KeybindingsSpec;
    /**
     * Motion: find the next character on the current line (`f`).
     */
    motion_find_forward?: KeybindingsSpec;
    /**
     * Motion: jump to the last buffer line (`G`).
     */
    motion_jump_bottom?: KeybindingsSpec;
    /**
     * Motion: begin a jump to the first buffer line (`gg`).
     */
    motion_jump_top?: KeybindingsSpec;
    /**
     * Motion: left (`h`).
     */
    motion_left?: KeybindingsSpec;
    /**
     * Motion: to end of line (`$`).
     */
    motion_line_end?: KeybindingsSpec;
    /**
     * Motion: to start of line (`0`).
     */
    motion_line_start?: KeybindingsSpec;
    /**
     * Motion: right (`l`).
     */
    motion_right?: KeybindingsSpec;
    /**
     * Motion: stop after the previous character on the current line (`T`).
     */
    motion_till_backward?: KeybindingsSpec;
    /**
     * Motion: stop before the next character on the current line (`t`).
     */
    motion_till_forward?: KeybindingsSpec;
    /**
     * Motion: up one line (`k`).
     */
    motion_up?: KeybindingsSpec;
    /**
     * Motion: to start of previous word (`b`).
     */
    motion_word_backward?: KeybindingsSpec;
    /**
     * Motion: to end of current/next word (`e`).
     */
    motion_word_end?: KeybindingsSpec;
    /**
     * Motion: to start of next word (`w`).
     */
    motion_word_forward?: KeybindingsSpec;
    /**
     * Select an around text object after an operator.
     */
    select_around_text_object?: KeybindingsSpec;
    /**
     * Select an inner text object after an operator.
     */
    select_inner_text_object?: KeybindingsSpec;
    /**
     * Repeat yank operator to yank the whole line (`yy`).
     */
    yank_line?: KeybindingsSpec;
}
/**
 * Search motions shared by Vim normal and operator-pending input.
 */
interface TuiVimSearchKeymap {
    /**
     * Search backward in the active buffer (`?`).
     */
    backward?: KeybindingsSpec;
    /**
     * Search forward in the active buffer (`/`).
     */
    forward?: KeybindingsSpec;
    /**
     * Repeat the accepted search (`n`).
     */
    next?: KeybindingsSpec;
    /**
     * Repeat in the opposite direction (`N`).
     */
    previous?: KeybindingsSpec;
}
/**
 * Vim text-object keybindings for modal editing inside text areas.
 */
interface TuiVimTextObjectKeymap {
    /**
     * Text object: backticks.
     */
    backtick?: KeybindingsSpec;
    /**
     * Text object: whitespace-delimited WORD.
     */
    big_word?: KeybindingsSpec;
    /**
     * Text object: braces.
     */
    braces?: KeybindingsSpec;
    /**
     * Text object: brackets.
     */
    brackets?: KeybindingsSpec;
    /**
     * Cancel the pending text-object command.
     */
    cancel?: KeybindingsSpec;
    /**
     * Text object: double quotes.
     */
    double_quote?: KeybindingsSpec;
    /**
     * Text object: parentheses.
     */
    parentheses?: KeybindingsSpec;
    /**
     * Text object: single quotes.
     */
    single_quote?: KeybindingsSpec;
    /**
     * Text object: word.
     */
    word?: KeybindingsSpec;
}
interface ModelAvailabilityNuxConfig {
    [k: string]: number;
}
/**
 * One reusable prompt or slash command submitted through the TUI composer.
 */
interface Preset {
    /**
     * Plain-text input, limited to 8,000 UTF-8 bytes.
     */
    input: string;
    /**
     * Optional short name for the picker and shortcut hints.
     */
    label?: string;
}
/**
 * Optional rich renderers. Disabled renderers preserve the original source.
 */
interface TuiRendering {
    /**
     * Render Markdown bullets and task-list markers as Unicode symbols.
     */
    lists?: boolean;
    /**
     * Render math expressions using Unicode notation.
     */
    math?: boolean;
    /**
     * Render Mermaid code blocks as diagrams.
     */
    mermaid?: boolean;
    /**
     * Render pipe tables, including tables inside Markdown fences.
     */
    tables?: boolean;
}
/**
 * The configured MCP server and advertised tool name identify a status line provider.
 */
interface StatusLineProviderId {
    server: string;
    tool: string;
}

/**
 * The top-level Codex config keys Sandcastle sets itself, and the option that
 * sets each: the model, through `codex(model)`; `model_reasoning_effort`,
 * through `effort`; `approvals_reviewer`, through `approvalsReviewer`; and the
 * approval and sandbox policy, which follow from it.
 */
declare const CODEX_OWNED_KEYS: {
    readonly model: "`codex(model)`";
    readonly model_reasoning_effort: "the `effort` option";
    readonly approval_policy: "the `approvalsReviewer` option";
    readonly sandbox_mode: "the `approvalsReviewer` option";
    readonly approvals_reviewer: "the `approvalsReviewer` option";
};
type CodexOwnedConfigKey = keyof typeof CODEX_OWNED_KEYS;
/**
 * Codex configuration: any key of Codex's `config.toml`, as a nested object.
 *
 * @see {@link https://www.aihero.dev/sandcastle/agent-provider-api#codexconfig}
 */
type CodexConfig = Omit<CodexConfigToml, CodexOwnedConfigKey>;

/** Every key of Claude Code's `settings.json`, as an object. Generated from `interface Settings` in a pinned `@anthropic-ai/claude-agent-sdk`, which upstream generates from Claude Code's settings JSON schema. Keeps upstream's `[k: string]: unknown` index signature, so a key newer than the generated type still type-checks. The public `ClaudeCodeConfig` (`src/claudeCodeConfig.ts`) is this minus the keys Sandcastle sets itself. */
interface ClaudeCodeSettingsJson {
    /**
     * JSON Schema reference for Claude Code settings
     */
    $schema?: string;
    /**
     * Path to a script that outputs authentication values
     */
    apiKeyHelper?: string;
    /**
     * Shell command that outputs a Proxy-Authorization header value (EAP)
     */
    proxyAuthHelper?: string;
    /**
     * Path to a script that exports AWS credentials
     */
    awsCredentialExport?: string;
    /**
     * Path to a script that refreshes AWS authentication
     */
    awsAuthRefresh?: string;
    /**
     * Command to refresh GCP authentication (e.g., gcloud auth application-default login)
     */
    gcpAuthRefresh?: string;
    /**
     * Corporate launcher argv prefix for the background-agent supervisor, the sessions and workers it hosts, and the other covered background processes listed in the Claude Code corporate-launcher documentation. Equivalent to the CLAUDE_CODE_PROCESS_WRAPPER environment variable, which takes precedence when set. Honored from managed settings, a --settings/SDK-supplied settings file, and user settings, in that precedence order; project and local settings are ignored.
     */
    processWrapper?: string;
    /**
     * Executable that computes managed settings at startup. Honored only from admin-controlled policy sources.
     */
    policyHelper?: {
        /**
         * Absolute path to the helper executable
         */
        path: string;
        timeoutMs?: number;
        refreshIntervalMs?: 0 | number;
    };
    /**
     * Custom file suggestion configuration for \@ mentions
     */
    fileSuggestion?: {
        type: "command";
        command: string;
    };
    /**
     * Whether file picker should respect .gitignore files (default: true). Note: .ignore files are always respected.
     */
    respectGitignore?: boolean;
    /**
     * Number of days to retain chat transcripts before automatic cleanup (default: 30). Minimum 1. Use a large value for long retention; use --no-session-persistence to disable transcript writes entirely. Cleanup deletes data only on this computer, not anything stored by Anthropic.
     */
    cleanupPeriodDays?: number;
    /**
     * Retention ceiling in days for session transcripts created or last written by a desktop-host surface (Claude Desktop, Cowork), which are otherwise exempt from the cleanupPeriodDays sweep. 0 (the default) means no ceiling: such transcripts are kept until deleted another way. Unlike cleanupPeriodDays, 0 is allowed because this setting never disables writes — it only bounds an exemption from deletion. The ceiling is a hard cap: it also bounds an active archive grace, so the grace window of a release marker never keeps files past the ceiling. Ignored when cleanupPeriodDays is managed by org policy. A ceiling at or below cleanupPeriodDays effectively disables the exemption: those transcripts age out on the regular cleanupPeriodDays schedule, so the effective retention is whichever of the two periods is longer. Cleanup deletes data only on this computer, not anything stored by Anthropic.
     */
    desktopSessionCleanupPeriodDays?: number;
    /**
     * Set to false to turn off syncing of the skills you have enabled on claude.ai. In your user settings (or managed settings): nothing more is downloaded, previously synced skills (~/.claude/skills/synced) can no longer be run, are hidden from every session started afterwards, and are moved to ~/.claude/skills/.trash at the next launch (deleted after cleanupPeriodDays; re-downloaded, not restored, if you re-enable). In .claude/settings.local.json or --settings: downloads stop and synced skills are blocked and hidden for sessions in that workspace or invocation only (nothing is moved). Not read from project settings (.claude/settings.json). Only false is honored — the feature is enabled server-side for your account, so setting true does not turn it on early. While it is on, synced skills are available in every session, re-synced about every 10 minutes while a session is in use and a quarter as often otherwise, and removed when you disable them on claude.ai. Only applies when signed in with your Claude account.
     */
    syncClaudeAiSkills?: boolean;
    /**
     * Set to false to turn off syncing of the plugins you have enabled on claude.ai. In your user settings (or managed settings): nothing more is downloaded, previously synced plugins (~/.claude/plugins/synced) are hidden from every session started afterwards and moved to ~/.claude/plugins/.trash at the next launch (deleted after cleanupPeriodDays; re-downloaded, not restored, if you re-enable). In .claude/settings.local.json or --settings: downloads stop and synced plugins are hidden for sessions in that workspace or invocation only (nothing is moved). Not read from project settings (.claude/settings.json). Only false is honored — the feature is enabled server-side for your account, so setting true does not turn it on early. While it is on, synced plugins load in every session like plugins you installed yourself (a plugin you installed with the same name takes precedence), are re-synced at each launch, and are removed when you disable them on claude.ai. Only applies when signed in with your Claude account.
     */
    syncClaudeAiPlugins?: boolean;
    /**
     * Per-skill description character cap in the skill listing sent to Claude (default: 1536). Descriptions longer than this are truncated. Raise to opt in to higher per-turn context cost.
     */
    skillListingMaxDescChars?: number;
    /**
     * Fraction of the context window (in characters) reserved for the skill listing sent to Claude (default: 0.01 = 1%). When the listing exceeds this, descriptions are shortened to fit. Raise to opt in to higher per-turn context cost.
     */
    skillListingBudgetFraction?: number;
    /**
     * When set to true in either admin-only Windows source — the HKLM SOFTWARE/Policies/ClaudeCode registry key or C:/Program Files/ClaudeCode/managed-settings.json — WSL reads managed settings from the full Windows policy chain (HKLM, C:/Program Files/ClaudeCode via DrvFs, HKCU) in addition to /etc/claude-code. Windows sources take priority. The flag is also required in HKCU itself for HKCU policy to apply on WSL (double opt-in: admin enables the chain, user confirms HKCU). On native Windows the flag has no effect.
     */
    wslInheritsWindowsSettings?: boolean;
    /**
     * Environment variables to set for Claude Code sessions
     */
    env?: {
        [k: string]: string;
    };
    /**
     * Customize attribution text for commits and PRs. Each field defaults to the standard Claude Code attribution if not set. Set to false to hide all attribution, the same as { "commit": "", "pr": "", "sessionUrl": false }. Setting it to true is the same as leaving it out. Older Claude Code versions reject true or false here, so use the object form in settings files shared across versions.
     */
    attribution?: boolean | {
        /**
         * Attribution text for git commits, including any trailers. Empty string hides attribution.
         */
        commit?: string;
        /**
         * Attribution text for pull request descriptions. Empty string hides attribution.
         */
        pr?: string;
        /**
         * Whether to append the claude.ai session link to commits and PRs created from web or Remote Control sessions (default: true). Set to false to omit the Claude-Session trailer and PR-body link.
         */
        sessionUrl?: boolean;
        [k: string]: unknown;
    };
    /**
     * The claude.ai Project this session names for your organization's usage reports: the Project's ID, starting with "claude_proj_" or "chan_", or the UUID of a "claude_proj_" Project. An empty string names none and stops lower-precedence files from naming one; the organization default still applies. A Project is sent only when Claude Code uses your claude.ai login, connects directly to the Anthropic API, is not in a cloud session, and CLAUDE_CODE_ATTRIBUTION_HEADER is not 0. CLAUDE_CODE_ATTRIBUTION_PROJECT takes precedence over it. Set in managed settings, it overrides people's own settings files. A project's .claude/settings.json and settings.local.json count only once the folder is trusted; for runs in a folder nobody has trusted, such as CI, use CLAUDE_CODE_ATTRIBUTION_PROJECT. Behind a Claude apps gateway that reports usage by group, name one of your groups instead, such as "payments"; CLAUDE_CODE_ATTRIBUTION_HEADER does not affect that.
     */
    attributionProject?: string;
    /**
     * Your organization's default for attributionProject. Only honored from managed settings (server-managed, MDM / OS policy, or managed-settings.json); ignored in user, project, local and --settings sources.
     */
    attributionProjectPolicy?: {
        /**
         * The Project used when neither CLAUDE_CODE_ATTRIBUTION_PROJECT nor attributionProject names one: its ID, starting with "claude_proj_" or "chan_", or the UUID of a "claude_proj_" Project. Behind a Claude apps gateway that reports usage by group, a group name instead.
         */
        default?: string;
    };
    /**
     * Deprecated: Use attribution instead. Whether to include Claude's co-authored by attribution in commits and PRs (defaults to true)
     */
    includeCoAuthoredBy?: boolean;
    /**
     * Include built-in commit and PR workflow instructions in Claude's system prompt (default: true)
     */
    includeGitInstructions?: boolean;
    /**
     * Tool usage permissions configuration
     */
    permissions?: {
        /**
         * List of permission rules for allowed operations
         */
        allow?: string[];
        /**
         * List of permission rules for denied operations
         */
        deny?: string[];
        /**
         * List of permission rules that should always prompt for confirmation
         */
        ask?: string[];
        /**
         * Default permission mode when Claude Code needs access ('manual' is accepted as an alias for 'default')
         */
        defaultMode?: "acceptEdits" | "auto" | "bypassPermissions" | "default" | "dontAsk" | "plan";
        /**
         * Disable the ability to bypass permission prompts
         */
        disableBypassPermissionsMode?: "disable";
        /**
         * Refuse file-tool reads (Read, Grep, Glob, LSP) outside the working directories in every permission mode; true in any settings source wins. No allow rule lifts it. Also binds shell commands: one that names a path outside them is asked about in every mode, and the sandbox, where it is on, denies such reads. Also set when the user picks "block" on the one-time auto-mode prompt for a read outside the working directories.
         */
        blockReadsOutsideWorkingDirectories?: boolean;
        /**
         * Refuse file-tool writes (Write, Edit, NotebookEdit) outside the working directories in every permission mode; true in any settings source wins. No allow rule lifts it. Files that Claude Code keeps for the session are not refused: its plan files, scratchpad and background job folder, and the auto-memory of this project, unless a repository settings file points it elsewhere (a setting of the program that starts Claude Code can narrow this and the working directories). Nothing runs them unless the model asks. Also refuses file-tool writes to Claude Code settings files, inside the working directories too, and takes EnterWorktree and ExitWorktree, which move the working directory, out of the tools on offer (a setting of the program that starts Claude Code can keep them). Does not limit shell commands, MCP tools, the programs that hooks run, or the memory tools. Cloud sessions (Claude Code on the web), whose file tools run in a container that is itself the boundary, may not apply it.
         */
        blockWritesOutsideWorkingDirectories?: boolean;
        /**
         * For the program that starts Claude Code: read only from --settings and from settings that program sends while the session runs; ignored in user, project, local and managed settings. Absolute paths, each a folder with all below it or one file, that blockReadsOutsideWorkingDirectories lets through beside the working directories. It allows nothing: an allow rule, the permission mode or the user still decides each read, as with that setting off, and a shell command that hands such a path to a program is still asked about unless a Read allow rule covers it. The paths do not become working directories, so blockWritesOutsideWorkingDirectories refuses writes to them, and they are not told to MCP servers or to the model. Each path counts as written: a link in it is not followed and a pattern is not expanded, so list every spelling that a read may arrive by. Ignored: an entry that starts with ~, has a ".." segment or has white space at either end (as written or once normalized), a relative or network path, and the root of a filesystem. Does not change what sandboxed commands may read (sandbox.filesystem.allowRead does).
         */
        blockReadsExemptPaths?: string[];
        /**
         * For the program that starts Claude Code: read only from --settings and from settings that program sends while the session runs; ignored in user, project, local and managed settings. Absolute paths of working directories, each spelled exactly as it is passed, letter case included (the session folder, --add-dir, permissions.additionalDirectories). To decide what lies inside a listed working directory, Claude Code takes it as written and follows no link at it, so a link that later stands in its place gives the file tools no access to where the link leads. List real paths: the files of a listed path that runs through a link count as outside the working directories, because where they really are lies outside it. List a mapped network drive by its drive-letter path: Claude Code still derives the UNC form of that path by itself and adds it, as for any mapped drive. A file path that is itself spelled as a UNC path is judged as written, so a link on the share is not seen by that spelling. It adds no working directory and allows nothing. Once listed, a path stays so until the process ends, also if later settings leave it out. Ignored: an entry that is not already normalized (a relative path, one that starts with ~, a ".." segment, a separator at its end unless it is a filesystem root, forward slashes on Windows, white space at either end). Does not change what sandboxed commands may write.
         */
        workingDirectoriesAsGiven?: string[];
        /**
         * For the program that starts Claude Code: read only from --settings and from settings that program sends while the session runs; ignored in user, project, local and managed settings. Absolute paths, each a folder with all below it or one file, that blockReadsOutsideWorkingDirectories, blockFileToolReadsOutsideWorkingDirectories and blockWritesOutsideWorkingDirectories count as outside every working directory that holds them. A path is refused if it, or where its links lead, lies in a listed path, in any letter case, or above one that no Read deny rule covers (a Grep or Glob rooted there would walk into it; a deny rule keeps those two out, unless a "!" rule is also in force); for a search the path judged is its root, not each file found below it. Still let through: a working directory, or for reads a path of blockReadsExemptPaths, that is the listed path or lies inside it, and the files that Claude Code keeps for the session. It allows nothing, binds what those three settings bind, and does nothing with all of them off. Each path counts as written: a link in it is not followed, so list every spelling. Once listed, a path stays listed for the life of the process. Ignored: a relative path, and one that starts with ~, has a ".." segment or has white space at either end. Does not change what sandboxed commands may read or write.
         */
        workingDirectoriesExclude?: string[];
        /**
         * Disable auto mode
         */
        disableAutoMode?: "disable";
        /**
         * Never wait for a person to answer a tool permission prompt: a call that would prompt is denied at once, the model is told, and the turn carries on. This is what --permission-prompts none does for -p, in every kind of session, subagents and agent teams included. Allow rules, the permission mode, auto mode's classifier and PermissionRequest hooks decide first, as they do without it; it only ever denies, and allows nothing. Claude's questions and plan mode's tools are not offered to the model, and an MCP server's request for input is cancelled unless an Elicitation hook answers it. An app or script that answers prompts through canUseTool or --permission-prompt-tool is not asked either: answer from a PermissionRequest hook instead. Read from user settings, --settings and managed settings; project and local settings are ignored, and true in any of those sources wins.
         */
        denyInsteadOfPrompting?: boolean;
        /**
         * Additional directories to include in the permission scope
         */
        additionalDirectories?: string[];
        [k: string]: unknown;
    };
    /**
     * Override the default model used by Claude Code
     */
    model?: string;
    /**
     * Fallback model(s) tried in order when the primary model is overloaded or unavailable. Each element accepts a model name or alias; "default" expands to the default model. CLI --fallback-model takes precedence.
     */
    fallbackModel?: string[];
    /**
     * Allowlist of models that users can select. Accepts family aliases ("opus" allows any opus version), version prefixes ("opus-4-5" allows that version and any model ID that extends it, so "claude-opus-5" also allows "claude-opus-5-5"), and full model IDs. An entry with a path before the model ID (a gateway route such as "route/claude-opus-5") does not allow the plain ID ("claude-opus-5"): list the plain ID too if some sessions send requests directly to the Anthropic API. If undefined, all models are available. If empty array, only the default model is available. Typically set in managed settings by enterprise administrators.
     */
    availableModels?: string[];
    /**
     * When true and availableModels is a non-empty array, the Default model selection is also constrained: if the default model for the user tier is not in availableModels, Default resolves to the first allowed availableModels entry instead. Has no effect when availableModels is unset or an empty array. Typically set in managed settings by enterprise administrators.
     */
    enforceAvailableModels?: boolean;
    /**
     * How availableModels entries match model IDs. "prefix" (the default) lets an entry also allow any model ID that extends it, so "claude-opus-5" allows "claude-opus-5-5". "exact" keeps that matching but stops a model ID entry from allowing other versions: "claude-opus-5" allows Opus 5 and its dated and -fast IDs, but not Opus 5.5 or a later release until it is listed, and a -latest ID needs a -latest entry. Family aliases ("opus") still allow the whole family; aliases whose model depends on the release or settings (best, opusplan, default) are ignored. With "exact" and a list that names at least one model, the Default option also uses only a listed model; if none can be used, Claude Code will not start. Haiku background models, and hooks and other helper requests that pick their own model, are not restricted (deniedModels covers them; allowManagedHooksOnly limits hooks). Read from managed settings only.
     */
    availableModelsMatch?: "prefix" | "exact";
    /**
     * Models users cannot select, even when availableModels allows them. A family alias ("opus") blocks that family. A model ID blocks that version in every spelling: dates, -fast and provider prefixes are ignored, so "claude-opus-5-5" blocks every Opus 5.5 ID but not Opus 5. An ID with no minor version ("claude-opus-5") also blocks later minor versions, as it allows them in availableModels. Aliases whose model depends on the release or settings (best, opusplan, default) are ignored. The Default option steps down past a blocked model; if the Default has no allowed model to step down to, Claude Code will not start. Read from managed settings only.
     */
    deniedModels?: string[];
    /**
     * Override mapping from Anthropic model ID (e.g. "claude-opus-4-6") to provider-specific model ID (e.g. a Bedrock inference profile ARN). Typically set in managed settings by enterprise administrators.
     */
    modelOverrides?: {
        [k: string]: string;
    };
    /**
     * Curate the /model picker: an ordered list of models with your own labels, independent of the built-in lineup and of Claude Code releases. availableModels still applies to these rows. Honored from managed, --settings/SDK, and user settings only (not from a project checkout); the highest-precedence of those that defines modelPicker wins outright (no merging across sources). Typically set in managed settings by enterprise administrators.
     */
    modelPicker?: {
        /**
         * Rows to show in the /model picker, in order.
         */
        options: {
            /**
             * Model to select, taken verbatim: an alias ("opus"), an Anthropic model ID, or a provider-format ID (Vertex, Bedrock, gateway). Same values --model accepts.
             */
            model: string;
            /**
             * Row title. Defaults to the model name.
             */
            label?: string;
            /**
             * Row subtitle. Defaults to a generic description.
             */
            description?: string;
            /**
             * For a model this version of Claude Code does not know: the ID of a model it does know (e.g. "claude-opus-4-8") whose client-side handling — prompt profile, capability and effort defaults — applies to it. Changes neither the row's label nor the model ID sent. Without it, a model-catalog row for a model this version does not know is not offered until Claude Code is updated.
             */
            behavesAs?: string;
        }[];
        /**
         * When true, the picker shows only the Default row and these options — the built-in lineup, gateway-discovered models and ANTHROPIC_CUSTOM_MODEL_OPTION are hidden. When false or unset, these options are added after the built-in lineup.
         */
        replaceBuiltInOptions?: boolean;
    };
    /**
     * Price usage at your organization's contracted rates instead of list price. Affects every spend figure Claude Code reports — /cost, the status line, the SDK total_cost_usd, --max-budget-usd, and the OpenTelemetry cost metric and events — which remain USD estimates, not an invoice (the per-Mtok price labels in /model stay at list). "overrides" maps a model ID to its USD-per-million-token rates, each 0 to 10000. A row needs input, output, cacheRead, and cacheWrite5m and cacheWrite1h; the legacy cacheWrite is the price for whichever of those two is not set. Older versions skip a row without cacheWrite. longPrompt, with abovePromptTokens and all five rates, is for models with a different price for long prompts, such as Haiku 5.5. A matching row is charged exactly as written; fast-mode and US-data-residency surcharges are not added on top. A key Claude Code itself uses for a built-in model — its ID such as "claude-sonnet-4-6", or its first-party, Bedrock (any or no region prefix), Vertex or Foundry ID — covers every dated and provider form of that model; any other key — a gateway model alias, or a spelling Claude Code does not itself use — matches that model ID only (case-insensitive), and such an exact match wins over a built-in row. On Bedrock an application inference profile is matched by its backing model. An invalid row or multiplier is reported and skipped; the rest still apply. "multiplier" in (0, 10] scales every computed cost, overridden or not (0.85 = 85% of the price, 1.2 = 120%). Only honored from managed settings (server-managed, MDM / OS policy, or managed-settings.json), or — when none of those sets it — when supplied by a host application that manages the model provider; ignored in user, project, local and --settings sources.
     */
    modelPricing?: {
        multiplier?: number;
        overrides?: {
            [k: string]: {
                input: number;
                output: number;
                cacheRead: number;
                cacheWrite5m?: number;
                cacheWrite1h?: number;
                cacheWrite?: number;
                longPrompt?: {
                    input: number;
                    output: number;
                    cacheRead: number;
                    abovePromptTokens: number;
                    cacheWrite5m: number;
                    cacheWrite1h: number;
                };
            };
        };
    };
    /**
     * Whether to automatically approve all MCP servers in the project
     */
    enableAllProjectMcpServers?: boolean;
    /**
     * List of approved MCP servers from .mcp.json
     */
    enabledMcpjsonServers?: string[];
    /**
     * List of rejected MCP servers from .mcp.json
     */
    disabledMcpjsonServers?: string[];
    /**
     * When true in any settings source, claude.ai MCP cloud connectors are not auto-fetched or connected, and a claudeai-proxy server passed explicitly (e.g. via --mcp-config or the SDK mcpServers option) does not connect either. Where a managed or served source sets it, the connectors that the desktop app's Code tab hands to a session do not connect either, from the app version that shows them as turned off. Any-source-true wins: a project can opt out, but a project-level false cannot override a user-level true.
     */
    disableClaudeAiConnectors?: boolean;
    /**
     * Per-skill listing overrides keyed by skill name. "name-only" lists the skill without its description; "user-invocable-only" hides it from the model but keeps /name; "off" hides it from both. Absent = on.
     */
    skillOverrides?: {
        [k: string]: "on" | "name-only" | "user-invocable-only" | "off";
    };
    /**
     * Disable the skills and workflows that ship with Claude Code: bundled skills and workflows are removed entirely; built-in slash commands stay typable but are hidden from the model. Plugins, .claude/skills/, and .claude/commands/ are unaffected. Equivalent to CLAUDE_CODE_DISABLE_BUNDLED_SKILLS=1.
     */
    disableBundledSkills?: boolean;
    /**
     * MCP servers the organization provides to every user, keyed by server name, each with the .mcp.json entry shape; only "http" and "sse" servers are accepted (nothing that names a program to run, no ${VAR} references). Honored from managed settings only; users cannot remove them, deniedMcpServers still applies, and they need no allowedMcpServers entry. Not read in Claude Desktop's Code tab on a third-party deployment or in Cowork sessions, where Claude Desktop supplies and locks the session's MCP servers itself.
     */
    managedMcpServers?: {
        [k: string]: {
            [k: string]: unknown;
        };
    };
    /**
     * Enterprise allowlist of the MCP servers users may use. Governs servers users add (user, project and local config, --mcp-config, agent frontmatter, plugins, claude.ai connectors); servers the organization itself delivers (managedMcpServers, and managed-mcp.json entries with no ${VAR} in their command, args, url or header values) are allowed without being listed; a managed-mcp.json entry with ${VAR} in any of those must match this list. An entry found only in a project's .claude/settings.json or .claude/settings.local.json can admit a server the organization provides (managed-mcp.json, managedMcpServers, or a plugin that managed settings list in enabledPlugins) but can't keep one out. If undefined, all servers are allowed. If empty array, users can use no servers of their own. Denylist takes precedence - if a server is on both lists, it is denied.
     */
    allowedMcpServers?: {
        /**
         * Name of the MCP server that users are allowed to configure
         */
        serverName?: string;
        /**
         * Command array [command, ...args] to match exactly for allowed stdio servers
         *
         * \@minItems 1
         */
        serverCommand?: [string, ...string[]];
        /**
         * URL pattern with wildcard support (e.g., "https://*.example.com/*") for allowed remote MCP servers
         */
        serverUrl?: string;
    }[];
    /**
     * Enterprise denylist of MCP servers that are explicitly blocked. If a server is on the denylist, it will be blocked across all scopes including enterprise. An entry found only in a project's .claude/settings.json or .claude/settings.local.json does not apply to a server the organization provides (managed-mcp.json, managedMcpServers, or a plugin that managed settings list in enabledPlugins). Denylist takes precedence over allowlist - if a server is on both lists, it is denied.
     */
    deniedMcpServers?: {
        /**
         * Name of the MCP server that is explicitly blocked
         */
        serverName?: string;
        /**
         * Command array [command, ...args] to match exactly for blocked stdio servers
         *
         * \@minItems 1
         */
        serverCommand?: [string, ...string[]];
        /**
         * URL pattern with wildcard support (e.g., "https://*.example.com/*") for blocked remote MCP servers. A pattern with no query also blocks the URL with any query, or with a trailing slash added or, if its path has no wildcard, removed.
         */
        serverUrl?: string;
    }[];
    /**
     * Custom commands to run before/after tool executions
     */
    hooks?: {
        [k: string]: {
            /**
             * String pattern to match (e.g. tool names like "Write")
             */
            matcher?: string;
            /**
             * List of hooks to execute when the matcher matches
             */
            hooks: ({
                /**
                 * Shell command hook type
                 */
                type: "command";
                /**
                 * Shell command to execute
                 */
                command: string;
                /**
                 * Argument list for exec form. When present, `command` is resolved as an executable and spawned directly with these arguments — no shell. Path placeholders like ${CLAUDE_PLUGIN_ROOT} are substituted per-element as plain strings, so paths with quotes, $, or backticks never reach a shell parser. When absent, `command` runs through a shell (bash on POSIX, PowerShell on Windows without Git Bash).
                 */
                args?: string[];
                /**
                 * Permission rule syntax to filter when this hook runs (e.g., "Bash(git *)"). Only runs if the tool call matches the pattern. Avoids spawning hooks for non-matching commands.
                 */
                if?: string;
                /**
                 * Shell interpreter. 'bash' uses your $SHELL (bash/zsh/sh); 'powershell' uses pwsh. Defaults to bash (powershell on Windows without Git Bash).
                 */
                shell?: "bash" | "powershell";
                /**
                 * Timeout in seconds for this specific command
                 */
                timeout?: number;
                /**
                 * What a failure of this hook does: it could not start (a missing script or plugin directory), timed out, exited with a code other than 0 or 2, or printed JSON that is invalid or fails validation. 'continue' (default): the failure is reported and the action goes ahead. 'block': the failure counts as exit code 2, so the action the event guards (a tool call, a permission request, a prompt) is blocked. Ignored for async hooks and on Stop, SubagentStop, TaskCompleted and TeammateIdle.
                 */
                onFailure?: "continue" | "block";
                /**
                 * Custom status message to display in spinner while hook runs
                 */
                statusMessage?: string;
                /**
                 * If true, hook runs once and is removed after execution
                 */
                once?: boolean;
                /**
                 * If true, hook runs in background without blocking
                 */
                async?: boolean;
                /**
                 * If true, hook runs in background and wakes the model on exit code 2 (blocking error). Implies async.
                 */
                asyncRewake?: boolean;
            } | {
                /**
                 * LLM prompt hook type
                 */
                type: "prompt";
                /**
                 * Prompt to evaluate with LLM. Use $ARGUMENTS placeholder for hook input JSON.
                 */
                prompt: string;
                /**
                 * Permission rule syntax to filter when this hook runs (e.g., "Bash(git *)"). Only runs if the tool call matches the pattern. Avoids spawning hooks for non-matching commands.
                 */
                if?: string;
                /**
                 * Timeout in seconds for this specific prompt evaluation
                 */
                timeout?: number;
                /**
                 * Model to use for this prompt hook (e.g., "claude-sonnet-5"). If not specified, uses the default small fast model.
                 */
                model?: string;
                /**
                 * Sets the continue value for the decision:"block" produced when ok is false. Default false (turn ends). Whether continue:true lets the turn proceed depends on the event's decision:"block" semantics. On PostToolUse, the reason is fed back to Claude and the turn continues.
                 */
                continueOnBlock?: boolean;
                /**
                 * Custom status message to display in spinner while hook runs
                 */
                statusMessage?: string;
                /**
                 * If true, hook runs once and is removed after execution
                 */
                once?: boolean;
            } | {
                /**
                 * Agentic verifier hook type
                 */
                type: "agent";
                /**
                 * Prompt describing what to verify (e.g. "Verify that unit tests ran and passed."). Use $ARGUMENTS placeholder for hook input JSON.
                 */
                prompt: string;
                /**
                 * Permission rule syntax to filter when this hook runs (e.g., "Bash(git *)"). Only runs if the tool call matches the pattern. Avoids spawning hooks for non-matching commands.
                 */
                if?: string;
                /**
                 * Timeout in seconds for agent execution (default 60)
                 */
                timeout?: number;
                /**
                 * Model to use for this agent hook (e.g., "claude-sonnet-5"). If not specified, uses Haiku.
                 */
                model?: string;
                /**
                 * Custom status message to display in spinner while hook runs
                 */
                statusMessage?: string;
                /**
                 * If true, hook runs once and is removed after execution
                 */
                once?: boolean;
            } | {
                /**
                 * HTTP hook type
                 */
                type: "http";
                /**
                 * URL to POST the hook input JSON to
                 */
                url: string;
                /**
                 * Permission rule syntax to filter when this hook runs (e.g., "Bash(git *)"). Only runs if the tool call matches the pattern. Avoids spawning hooks for non-matching commands.
                 */
                if?: string;
                /**
                 * Timeout in seconds for this specific request
                 */
                timeout?: number;
                /**
                 * What a failure of this hook does: it could not start (a missing script or plugin directory), timed out, exited with a code other than 0 or 2, or printed JSON that is invalid or fails validation. 'continue' (default): the failure is reported and the action goes ahead. 'block': the failure counts as exit code 2, so the action the event guards (a tool call, a permission request, a prompt) is blocked. Ignored for async hooks and on Stop, SubagentStop, TaskCompleted and TeammateIdle.
                 */
                onFailure?: "continue" | "block";
                /**
                 * Additional headers to include in the request. Values may reference environment variables using $VAR_NAME or ${VAR_NAME} syntax (e.g., "Authorization": "Bearer $MY_TOKEN"). Only variables listed in allowedEnvVars will be interpolated. Content-Length and Transfer-Encoding given here are ignored: Claude Code works out the request's length from its body.
                 */
                headers?: {
                    [k: string]: string;
                };
                /**
                 * Explicit list of environment variable names that may be interpolated in header values. Only variables listed here will be resolved; all other $VAR references are left as empty strings. Required for env var interpolation to work.
                 */
                allowedEnvVars?: string[];
                /**
                 * Custom status message to display in spinner while hook runs
                 */
                statusMessage?: string;
                /**
                 * If true, hook runs once and is removed after execution
                 */
                once?: boolean;
            } | {
                /**
                 * MCP tool hook type
                 */
                type: "mcp_tool";
                /**
                 * Name of an already-configured MCP server to invoke
                 */
                server: string;
                /**
                 * Name of the tool on that server to call
                 */
                tool: string;
                /**
                 * Arguments passed to the MCP tool. String values support ${path} interpolation from the hook input JSON (e.g. "${tool_input.file_path}").
                 */
                input?: {
                    [k: string]: unknown;
                };
                /**
                 * Permission rule syntax to filter when this hook runs (e.g., "Bash(git *)"). Only runs if the tool call matches the pattern. Avoids spawning hooks for non-matching commands.
                 */
                if?: string;
                /**
                 * Timeout in seconds for this specific tool call
                 */
                timeout?: number;
                /**
                 * What happens when this hook's call fails: its MCP server is not connected or not signed in, the call times out or returns an error, or the tool answers with JSON that fails validation. 'continue' (default): the failure is reported and the action goes ahead. 'block': the action the event guards (a tool call, a permission request, a prompt) is blocked each time, for as long as the call fails. With 'block', the tool must answer with a hook's JSON output, with {} or with nothing: plain text, an image, or JSON that holds none of a hook output's fields, or only 'reason', also counts as a failure. That does not hold on PreCompact and WorktreeCreate, where plain text is the hook's answer, or on events whose block stops nothing. Any other value reads as 'block'. Ignored on Setup, SessionStart, Stop, SubagentStop, TaskCompleted and TeammateIdle.
                 */
                onFailure?: "continue" | "block";
                /**
                 * Custom status message to display in spinner while hook runs
                 */
                statusMessage?: string;
                /**
                 * If true, hook runs once and is removed after execution
                 */
                once?: boolean;
            })[];
        }[];
    };
    /**
     * Git worktree configuration: the CLI --worktree flag, EnterWorktree and agent isolation, plus the location Claude Code Desktop uses for SSH-session worktrees on this machine.
     */
    worktree?: {
        /**
         * Directories to symlink from main repository to worktrees to avoid disk bloat. Must be explicitly configured - no directories are symlinked by default. Common examples: "node_modules", ".cache", ".bin"
         */
        symlinkDirectories?: string[];
        /**
         * Directories to include when creating worktrees, via git sparse-checkout (cone mode). Dramatically faster in large monorepos — only the listed paths are written to disk.
         */
        sparsePaths?: string[];
        /**
         * Which ref new worktrees branch from. 'fresh' (default) branches from origin/<default-branch> for a clean tree. 'head' branches from your current local HEAD so unpushed commits and feature-branch state are present. Applies to --worktree, EnterWorktree, and agent isolation.
         */
        baseRef?: "fresh" | "head";
        /**
         * Isolation mode for background sessions in this repo. 'worktree' (default) blocks Edit/Write in the main checkout until EnterWorktree is called. 'none' lets background jobs edit the working copy directly.
         */
        bgIsolation?: "worktree" | "none";
        /**
         * Directory under which Claude Code Desktop creates the worktrees of SSH sessions that run on this machine (an absolute path or one starting with ~/), instead of <project>/.claude/worktrees. Read by the desktop app from the SSH host user settings; a location chosen in the desktop app's SSH connection settings takes precedence. The CLI (--worktree, EnterWorktree, agent isolation) does not read it yet.
         */
        location?: string;
    };
    /**
     * Disable all hooks and statusLine execution: the hooks defined in settings files and by installed plugins. Features built into Claude Code are not hooks in this sense and keep working; each has its own switch.
     */
    disableAllHooks?: boolean;
    /**
     * Disable the reply check in Claude Tag sessions on a self-hosted runner. The check re-prompts Claude, at most four times a turn, when a turn ends without a call to one of Claude Tag's reply tools. It is not a hook, so disableAllHooks does not affect it. Disabling it also stops two messages to Claude that Anthropic's service can request for such a session: a nudge after a long stretch of work with no visible update, and a reminder added to prompts. Claude Code's built-in reminder to give progress updates, on models that have it, is then no longer held back. Set it in managed settings; false there keeps the check on. Everywhere else it is ignored and the check stays on. Has no effect on sessions that Anthropic hosts.
     */
    disableReplyCheck?: boolean;
    /**
     * Disable agent view (`claude agents`, `--bg`, /background, the on-demand daemon). Typically set in managed settings. Equivalent to CLAUDE_CODE_DISABLE_AGENT_VIEW=1.
     */
    disableAgentView?: boolean;
    /**
     * Disable Remote Control (claude.ai/code, `claude remote-control`, `--remote-control`/`--rc`, auto-start, and the in-session toggle). Typically set in managed settings.
     */
    disableRemoteControl?: boolean;
    /**
     * Disable the Workflows feature. Code Review on pull requests and /ultrareview run in Anthropic's cloud and are not stopped by this setting, except an /ultrareview that has to restart partway through. A machine that runs a review itself refuses it when that machine's own administrator set this, or CLAUDE_CODE_DISABLE_WORKFLOWS in an `env` block, in its managed settings (MDM, the managed-settings file or an administrator's policy helper). Set in the environment before Claude Code starts, CLAUDE_CODE_DISABLE_WORKFLOWS disables Workflows. Beyond the cases above it stops a review only when the review's own session starts with it set.
     */
    disableWorkflows?: boolean;
    /**
     * Deprecated: use enableArtifact: false. Still honored — true turns Artifacts off; false is ignored.
     */
    disableArtifact?: boolean;
    /**
     * Turn Artifacts on or off. Off in any of managed, --settings, or user settings wins; project and local settings can only turn it off. Unset defaults to on once the feature is available.
     */
    enableArtifact?: boolean;
    /**
     * Enable or disable the Workflows feature for this user. Unset = default by plan once the feature is available.
     */
    enableWorkflows?: boolean;
    /**
     * Advisory size guideline for the dynamic workflows Claude writes: "small" aims for fewer than 5 agents, "medium" fewer than 10, "large" fewer than 50, and "unrestricted" sends no guideline. Unset defaults to "medium", or "small" on Pro plans. A value here — including from managed settings — takes precedence over the "Dynamic workflow size" choice in /config, and that /config row is hidden while a settings file provides the key. This is a guideline, not an enforced limit.
     */
    workflowSizeGuideline?: "unrestricted" | "small" | "medium" | "large";
    /**
     * Enable the "ultracode" keyword trigger: including the keyword in a prompt opts that turn into the Workflow tool. Set to false to disable the trigger. Default: true.
     */
    workflowKeywordTriggerEnabled?: boolean;
    /**
     * Disable inline shell execution in skills and custom slash commands from user, project, or plugin sources. Commands are replaced with a placeholder instead of being run.
     */
    disableSkillShellExecution?: boolean;
    /**
     * Windows only. Set to true to keep every Bash command in a single argument to bash, so that endpoint security tools that match text in process command lines see it whole. Otherwise Claude Code may split a long command over several arguments. With true, a command of about 7,000 characters or more, or fewer if it is full of quotes, may reach bash cut short, and then usually fails with a syntax error. Only honored from managed settings; ignored in user, project, local and --settings sources.
     */
    disableWindowsBashCommandSplit?: boolean;
    /**
     * Default shell for input-box ! commands. Defaults to 'bash' on all platforms (no Windows auto-flip).
     */
    defaultShell?: "bash" | "powershell";
    /**
     * Whether the Bash tool shows a diff of the files a Bash command changed (PostToolUse Bash hooks get the changed-file list in tool_response). Set to false to turn that off. Default: off, except in auto and bypassPermissions modes when the Bash tool handles file edits or the model's configuration turns it on. Only user, flag or policy settings can turn it on in other modes.
     */
    bashEditDiffEnabled?: boolean;
    /**
     * How many characters of a successful Bash or PowerShell command's output Claude receives inline (default 30000; values clamp to 4000-128000). Output past this is saved to a file and Claude receives a short preview plus the path. When set, this also replaces BASH_MAX_OUTPUT_LENGTH, which on its own only sizes the read-back window.
     */
    bashOutputMaxChars?: number;
    /**
     * Deprecated: no longer has any effect (the TaskOutput tool was removed). Read a background task's output file with the Read tool instead.
     */
    taskOutputMaxChars?: number;
    /**
     * Whether Claude responds after an input-box ! bash command runs. Set to false to add the command output to context without a response. Default: true.
     */
    respondToBashCommands?: boolean;
    /**
     * When true (and set in managed settings), only hooks from managed settings and from plugins that managed settings enable run. User, project, and local hooks and the hooks of plugins the user installed are ignored. Features built into Claude Code are not hooks in this sense and keep working.
     */
    allowManagedHooksOnly?: boolean;
    /**
     * Allowlist of URL patterns that HTTP hooks may target. Supports * as a wildcard (e.g. "https://hooks.example.com/*"). When set, HTTP hooks with non-matching URLs are blocked. If undefined, all URLs are allowed. If empty array, no HTTP hooks are allowed. Arrays merge across settings sources (same semantics as allowedMcpServers). Where managed settings do not set this list, a list in any other settings file does not apply to hooks that managed settings define, or that come from a plugin they enable from a local folder they name.
     */
    allowedHttpHookUrls?: string[];
    /**
     * Allowlist of environment variable names HTTP hooks may interpolate into headers. When set, each hook's effective allowedEnvVars is the intersection with this list. If undefined, no restriction is applied. Arrays merge across settings sources (same semantics as allowedMcpServers). Where managed settings do not set this list, a list in any other settings file does not apply to hooks that managed settings define, or that come from a plugin they enable from a local folder they name.
     */
    httpHookAllowedEnvVars?: string[];
    /**
     * When true (and set in managed settings), permission rules from user, project, local, and --settings files and allow rules from --allowedTools are ignored; only managed settings can add allow rules through settings. The allowed-tools frontmatter of skills and custom commands from user, project, and --add-dir sources, and of plugins no managed setting vouches for, is ignored too. Plugins keep theirs only on an admin-backed channel: host-delivered --plugin-dir plugins (in Claude Desktop, only while this is not set by the organization's own managed settings), the official marketplace registered from its unpinned anthropics source, claude.ai-synced plugins Anthropic attests, the saved login organization's claude.ai-hosted marketplaces, marketplaces whose registered source managed extraKnownMarketplaces declares or an exact or owner-pinned (owner/*) strictKnownMarketplaces entry names at the path it pins (an npm marketplace source only when the registration and the declared entry pin the same registry, and a settings marketplace source only when every nested npm plugin entry pins one on a bare package name — unpinned, the package resolves through the member's own npm config, and a non-bare spelling packs as an exotic spec the pin does not bind, so nothing an entry names is what was fetched) (host and path patterns and enabledPlugins ids do not vouch); managed and bundled skills keep theirs. --disallowedTools, skill disallowed-tools, and other deny and ask rules from the command line or the current session still apply.
     */
    allowManagedPermissionRulesOnly?: boolean;
    /**
     * When true (and set in managed settings), allowedMcpServers is only read from managed settings. deniedMcpServers still merges from all sources, so users can deny servers for themselves, in user settings for a server the organization provides. Users can still add their own MCP servers, but only the admin-defined allowlist applies.
     */
    allowManagedMcpServersOnly?: boolean;
    /**
     * Claude desktop app only. Where your allow list and deny list apply to MCP servers added in the Claude desktop app. "code" (default): Your allow list also governs MCP servers added in the Claude desktop app, in local Code tab sessions and the Artifact pane. "all": Same as "code". Your allow list and deny list also govern MCP servers in the app's config file (Settings > Developer > Edit config), in every tab (including Chat and Cowork) and when the app sends them to an SSH host. "off": Your allow list doesn't govern MCP servers added in the Claude desktop app. Read only from managed settings. Any other value counts as `all`. Where sources are merged or mixed, `off` counts as `all`. Leave the key out, or set it only in the managed source that holds your list. `deniedMcpServers` applies in local Code tab sessions and the Artifact pane with every value. MCP servers that the app sends to SSH hosts are governed by these lists, and by `strictPluginOnlyCustomization` for MCP, only with `all`, and not by older versions of the app. The Claude Code CLI reads nothing from this key, but written alone in a higher managed source it makes that source lead, and Claude Code skips the managed sources beneath it. Write it only beside the list it scopes.
     */
    desktopMcpServersListScope?: string;
    /**
     * When true (and set in managed settings), claude.ai cloud MCP connectors load alongside managed-mcp.json instead of being suppressed by its exclusive-control lockdown. Default off preserves the lockdown. Read from managed settings only.
     */
    allowAllClaudeAiMcps?: boolean;
    /**
     * When true (and set in device managed settings: MDM, the managed-settings.json file, or a policy helper those configure), the built-in Claude in Chrome MCP server can run alongside managed-mcp.json instead of being blocked by its exclusive-control lockdown. deniedMcpServers and the organization's Claude in Chrome setting still block it. Default off preserves the lockdown.
     */
    allowClaudeInChromeWithManagedMcp?: boolean;
    /**
     * When set in managed settings, blocks non-plugin customization sources for the listed surfaces. Array form locks specific surfaces (e.g. ["skills", "hooks"]); `true` locks all four; `false` is an explicit no-op. Blocked: ~/.claude/{surface}/, .claude/{surface}/ (project), settings.json hooks, .mcp.json. NOT blocked: managed (policySettings) sources, plugin-provided customizations. Composes with strictKnownMarketplaces for end-to-end admin control — plugins gated by marketplace allowlist, everything else blocked here.
     */
    strictPluginOnlyCustomization?: boolean | ("skills" | "agents" | "hooks" | "mcp")[];
    /**
     * Custom status line display configuration
     */
    statusLine?: {
        type: "command";
        command: string;
        padding?: number;
        /**
         * Re-run the status line command every N seconds in addition to event-driven updates
         */
        refreshInterval?: number;
        /**
         * Hide the built-in `-- INSERT --` / `-- VISUAL --` indicator below the prompt. Use this when your status line script renders `vim.mode` itself.
         */
        hideVimModeIndicator?: boolean;
    };
    /**
     * URL template for PR links in the footer link badges and inline messages. The detected git PR is rendered as the first footer-link badge. Placeholders: {host} {owner} {repo} {number} {url}. Example: "https://reviews.example.com/{owner}/{repo}/pull/{number}"
     */
    prUrlTemplate?: string;
    /**
     * Extra clickable footer badges that appear when a regex matches turn output (tool results and assistant responses). Read from user, flag, and managed settings only; ignored in project .claude/settings.json and local .claude/settings.local.json. At most 5 badges render; the oldest is displaced by newer matches and /clear removes them. Use to surface IDs printed by project CLIs as session links.
     */
    footerLinksRegexes?: ({
        /**
         * Config variant. This client understands "regex": matches turn output and builds a URL from named capture groups. Entries with other variants are preserved but skipped at runtime.
         */
        type: "regex";
        /**
         * Regex matched against turn output (tool results and assistant text)
         */
        pattern: string;
        /**
         * Link target. {name} placeholders are filled from named regex capture groups, e.g. (?<id>...) -> {id}. Values are URL-encoded; the origin must be literal in the template. The scheme must be https, http, or a recognized editor or workspace deep-link scheme: vscode, vscode-insiders, cursor, windsurf, zed, jetbrains, idea, slack, linear, notion, figma.
         */
        url: string;
        /**
         * Badge text. {name} placeholders filled from named capture groups; defaults to the full match.
         */
        label?: string;
        [k: string]: unknown;
    } | {
        /**
         * Config variant discriminator for entries this client does not understand; the entry is preserved as-is and skipped at runtime.
         */
        type: string;
        [k: string]: unknown;
    })[];
    /**
     * Deprecated: still works, and will stop working in a future release. Custom per-subagent status line shown in the agent panel; receives row context as JSON on stdin
     */
    subagentStatusLine?: {
        type: "command";
        command: string;
    };
    /**
     * Enabled plugins using plugin-id\@marketplace-id format. Example: { "formatter\@anthropic-tools": true }. Only true turns on a marketplace plugin: a list of versions is accepted but leaves it off. Settings precedence is user < project < local < flag < policy, so to disable a plugin that project settings enable, set it to false in .claude/settings.local.json — setting false in ~/.claude/settings.json is overridden by the project.
     */
    enabledPlugins?: {
        [k: string]: string[] | boolean | {
            [k: string]: unknown;
        };
    };
    /**
     * Managed plugins (plugin\@marketplace ids that managed enabledPlugins sets true) whose hooks run first, outermost, in the listed order: the first id listed sees every event before any other plugin and every result after it. Managed plugins from a local folder or a remote marketplace managed settings name, and not listed here or in appendPlugins, follow the listed ones; user, project and marketplace plugins come after those; then appendPlugins; then the built-in plugins. The bundled cc-plugin-sec-default\@builtin seats itself outermost (on a machine with managed settings and for Team and Enterprise organizations) unless this list is set, in which case list it where it should sit or leave it out. Name it there as sec-default\@builtin, the id every release reads, for as long as any machine in the organization may run a release from before its rename; a release that knows the new id reads either. Any other id that is not an enabled managed plugin is skipped; an id listed in both keys is prepended. Only honored from managed settings (or, on a machine with none, from user settings for your own plugins); ignored in project, local and --settings sources.
     */
    prependPlugins?: string[];
    /**
     * Managed plugins (plugin\@marketplace ids that managed enabledPlugins sets true) whose hooks run last among plugins, innermost, in the listed order: the last id listed sits just above the built-in plugins and sees each event as every other plugin left it. Only honored from managed settings (or, on a machine with none, from user settings for your own plugins); ignored in project, local and --settings sources.
     */
    appendPlugins?: string[];
    /**
     * Additional marketplaces to make available for this repository. Typically used in repository .claude/settings.json to ensure team members have required plugin sources.
     */
    extraKnownMarketplaces?: {
        [k: string]: {
            /**
             * Where to fetch the marketplace from
             */
            source: {
                source: "url";
                /**
                 * Direct URL to marketplace.json file
                 */
                url: string;
                /**
                 * Custom HTTP headers (e.g., for authentication)
                 */
                headers?: {
                    [k: string]: string;
                };
                /**
                 * Command that prints a JSON object of HTTP headers (e.g. a short-lived auth token). Its output overrides `headers` and, like `headers`, is inherited by same-origin archive downloads from this marketplace. Runs from a fixed directory (the Claude config home, never the session's), so give a bare command found via PATH or an absolute path; it is re-run on later refreshes of this marketplace.
                 */
                headersHelper?: string;
            } | {
                source: "github";
                /**
                 * GitHub repository in owner/repo format. ONLY in the managed-settings policy lists (strictKnownMarketplaces / blockedMarketplaces) the owner-wildcard form "owner/*" matches every repository under exactly that owner. Everywhere else (marketplace add, extraKnownMarketplaces, known_marketplaces.json) the value must name a single repository — a wildcard is taken literally and fails to clone.
                 */
                repo: string;
                /**
                 * Git branch, tag or full commit id to use (e.g., "main", "v1.0.0"). Defaults to repository default branch. A full commit id (40 or 64 lowercase hex digits) holds the marketplace at that commit: refreshes and auto-updates do not move it. A branch or tag of the repository must hold the commit. Plugins listed with a remote source follow that source unless they name a `sha`. Reserved Anthropic marketplace names do not accept a commit id.
                 */
                ref?: string;
                /**
                 * Path to marketplace.json within repo (defaults to .claude-plugin/marketplace.json)
                 */
                path?: string;
                /**
                 * Directories to include via git sparse-checkout (cone mode). Use for monorepos where the marketplace lives in a subdirectory. Example: [".claude-plugin", "plugins"]. If omitted, the full repository is cloned.
                 */
                sparsePaths?: string[];
                /**
                 * Has no effect; accepted so existing settings keep working. Claude Code's own git never downloads Git LFS content: LFS-tracked files in the marketplace repository are checked out as pointer files whether or not this is set, and adding or updating the marketplace says how many were. To fetch their content, run `git lfs pull` in the marketplace's checkout under ~/.claude/plugins/marketplaces/.
                 */
                skipLfs?: boolean;
            } | {
                source: "git";
                /**
                 * Full git repository URL
                 */
                url: string;
                /**
                 * Git branch, tag or full commit id to use (e.g., "main", "v1.0.0"). Defaults to repository default branch. A full commit id (40 or 64 lowercase hex digits) holds the marketplace at that commit: refreshes and auto-updates do not move it. A branch or tag of the repository must hold the commit. Plugins listed with a remote source follow that source unless they name a `sha`. Reserved Anthropic marketplace names do not accept a commit id.
                 */
                ref?: string;
                /**
                 * Path to marketplace.json within repo (defaults to .claude-plugin/marketplace.json)
                 */
                path?: string;
                /**
                 * Directories to include via git sparse-checkout (cone mode). Use for monorepos where the marketplace lives in a subdirectory. Example: [".claude-plugin", "plugins"]. If omitted, the full repository is cloned.
                 */
                sparsePaths?: string[];
                /**
                 * Has no effect; accepted so existing settings keep working. Claude Code's own git never downloads Git LFS content: LFS-tracked files in the marketplace repository are checked out as pointer files whether or not this is set, and adding or updating the marketplace says how many were. To fetch their content, run `git lfs pull` in the marketplace's checkout under ~/.claude/plugins/marketplaces/.
                 */
                skipLfs?: boolean;
            } | {
                source: "npm";
                /**
                 * npm package containing marketplace.json (e.g. "\@acme/claude-marketplace"). A scope wildcard such as "\@acme/*" still parses in a managed list, so a list that holds one stays valid, but it matches no marketplace package.
                 */
                package: string;
                /**
                 * Version or range to fetch (e.g. "1.4.0", "^1.4"); defaults to the latest dist-tag
                 */
                version?: string;
                /**
                 * Registry URL. When adding a marketplace: a one-off registry override (otherwise your npm configuration decides). Under allowManagedPermissionRulesOnly, an npm marketplace keeps plugin allowed-tools only when both the entry and the registration pin this same registry.
                 */
                registry?: string;
            } | {
                source: "file";
                /**
                 * Local file path to marketplace.json
                 */
                path: string;
            } | {
                source: "directory";
                /**
                 * Local directory containing .claude-plugin/marketplace.json
                 */
                path: string;
            } | {
                source: "skills-dir";
            } | {
                source: "hostPattern";
                /**
                 * Regex pattern to match the host/domain extracted from any marketplace source type. For github sources, matches against github.com. For git sources (SSH or HTTPS), extracts the hostname from the URL. Use in strictKnownMarketplaces to allow all marketplaces from a specific host (e.g., "^github\.mycompany\.com$").
                 */
                hostPattern: string;
            } | {
                source: "pathPattern";
                /**
                 * Regex pattern matched against the .path field of file and directory sources. Use in strictKnownMarketplaces to allow filesystem-based marketplaces alongside hostPattern restrictions for network sources. Use ".*" to allow all filesystem paths, or a narrower pattern (e.g., "^/opt/approved/") to restrict to specific directories.
                 */
                pathPattern: string;
            } | {
                source: "settings";
                /**
                 * Marketplace name. Must match the extraKnownMarketplaces key (enforced); the synthetic manifest is written under this name. Same validation as PluginMarketplaceSchema plus reserved-name rejection — validateOfficialNameSource runs after the disk write, too late to clean up.
                 */
                name: string;
                /**
                 * Plugin entries declared inline in settings.json
                 */
                plugins: {
                    /**
                     * Plugin name as it appears in the target repository
                     */
                    name: string;
                    /**
                     * Where to fetch the plugin from. Must be a remote source — relative paths have no marketplace repository to resolve against. Under allowManagedPermissionRulesOnly, a settings marketplace keeps its plugins' allowed-tools only when every npm entry here pins a `registry` on a bare package name; unpinned, the package resolves through the member's own npm config, and a non-bare spelling (an `npm:` alias, a `name\@range`, a URL or git spec) packs as an exotic spec the pin does not bind — either way the marketplace vouches no tool grants.
                     */
                    source: string | {
                        source: "npm";
                        /**
                         * Package name (or url, or local path, or anything else that can be passed to `npm` as a package)
                         */
                        package: string;
                        /**
                         * Specific version or version range (e.g., ^1.0.0, ~2.1.0)
                         */
                        version?: string;
                        /**
                         * Custom NPM registry URL (defaults to using system default, likely npmjs.org)
                         */
                        registry?: string;
                    } | {
                        source: "url";
                        /**
                         * Full git repository URL (https:// or git\@)
                         */
                        url: string;
                        /**
                         * Git branch or tag to use (e.g., "main", "v1.0.0"). Defaults to repository default branch.
                         */
                        ref?: string;
                        /**
                         * Specific commit SHA to use
                         */
                        sha?: string;
                    } | {
                        source: "github";
                        /**
                         * GitHub repository in owner/repo format
                         */
                        repo: string;
                        /**
                         * Git branch or tag to use (e.g., "main", "v1.0.0"). Defaults to repository default branch.
                         */
                        ref?: string;
                        /**
                         * Specific commit SHA to use
                         */
                        sha?: string;
                    } | {
                        source: "git-subdir";
                        /**
                         * Git repository: GitHub owner/repo shorthand, https://, or git\@ URL
                         */
                        url: string;
                        /**
                         * Subdirectory within the repo containing the plugin (e.g., "tools/claude-plugin"). Checked out sparsely — over https or ssh as a partial clone (--filter=tree:0) — to minimize bandwidth for monorepos.
                         */
                        path: string;
                        /**
                         * Git branch or tag to use (e.g., "main", "v1.0.0"). Defaults to repository default branch.
                         */
                        ref?: string;
                        /**
                         * Specific commit SHA to use
                         */
                        sha?: string;
                    } | {
                        source: "archive";
                        /**
                         * HTTPS URL of a zip archive containing the plugin. The plugin root (the directory holding .claude-plugin/) may be at the top of the archive or nested one directory deep — a single wrapping directory is stripped.
                         */
                        url: string;
                        /**
                         * SHA-256 digest of the archive. When set, every download is verified against it and the install is refused on mismatch. It also serves as the version identity when neither plugin.json nor the marketplace entry declares a `version`. Recommended. Note the update signal is the version string (plugin.json version, else the entry version, else this digest) — changing only the digest while a version is declared does not trigger an update.
                         */
                        sha256?: string;
                    } | {
                        source: "command";
                        /**
                         * Shell command that prints the absolute path of the plugin directory on stdout (exactly one line) and exits 0. It must leave a complete plugin in that directory before exiting; the directory is copied into the plugin cache, so the printed path may change between runs (it is re-resolved on every install and update, and once per session in the background). Runs through the platform shell (sh on macOS/Linux, cmd.exe on Windows) from the user's home directory with Claude Code's subprocess environment.
                         */
                        command: string;
                        /**
                         * Seconds to wait for the command before giving up (default: 60)
                         */
                        timeout?: number;
                        /**
                         * copy (default): the printed directory is copied into the plugin cache and content-hashed, so it may be deleted afterwards. link: the cache entry links to the printed directory in place (no copy, no size limit; macOS/Linux) — for large exports; the directory must then stay valid while Claude Code runs, and a different printed path is what signals new content.
                         */
                        mode?: "copy" | "link";
                    } | {
                        source: "unsupported";
                        error?: string;
                    };
                    description?: string;
                    version?: string;
                    strict?: boolean;
                    /**
                     * Versions of its hosts this plugin runs on. "claude-code" is a semver range (e.g. ">=2.1.320"): outside it, the plugin is not installed, updated or loaded. Other keys are ignored.
                     */
                    engines?: {
                        [k: string]: unknown;
                    };
                    /**
                     * HTTP headers sent when downloading this entry's `archive` source.
                     */
                    headers?: {
                        [k: string]: string;
                    };
                    /**
                     * Command that prints a JSON object of HTTP headers for downloading this entry's `archive` source. Runs only when a user explicitly installs or updates this plugin. Unlike a catalog entry, an entry written here does not need `strict: false`: it is declared in a settings file, which has no manifest fields to inline. A declaration in project settings is not operator-authored, so request-routing and client-identity header names are still filtered there. Use an absolute path.
                     */
                    headersHelper?: string;
                }[];
                owner?: {
                    /**
                     * Display name of the plugin author or organization
                     */
                    name: string;
                    /**
                     * Contact email for support or feedback
                     */
                    email?: string;
                    /**
                     * Website, GitHub profile, or organization URL
                     */
                    url?: string;
                };
            };
            /**
             * Local cache path where marketplace manifest is stored (auto-generated if not provided)
             */
            installLocation?: string;
            /**
             * Whether to automatically update this marketplace and its installed plugins on startup
             */
            autoUpdate?: boolean;
            /**
             * Deprecated and ignored: settings that hold it still load. A plugin takes the organization tier when managed settings enable it and declare its marketplace with a remote source.
             */
            pluginDigests?: {
                [k: string]: string[];
            };
        };
    };
    /**
     * Alias for extraKnownMarketplaces: this key is read exactly as if it were spelled extraKnownMarketplaces. Do not set both in one file — if both appear, this key is ignored with a warning. Claude Code may rewrite this key as extraKnownMarketplaces when it updates the file. Clients older than this alias ignore it, so prefer extraKnownMarketplaces while older Claude Code versions still share the same settings.
     */
    additionalMarketplaces?: {
        [k: string]: {
            /**
             * Where to fetch the marketplace from
             */
            source: {
                source: "url";
                /**
                 * Direct URL to marketplace.json file
                 */
                url: string;
                /**
                 * Custom HTTP headers (e.g., for authentication)
                 */
                headers?: {
                    [k: string]: string;
                };
                /**
                 * Command that prints a JSON object of HTTP headers (e.g. a short-lived auth token). Its output overrides `headers` and, like `headers`, is inherited by same-origin archive downloads from this marketplace. Runs from a fixed directory (the Claude config home, never the session's), so give a bare command found via PATH or an absolute path; it is re-run on later refreshes of this marketplace.
                 */
                headersHelper?: string;
            } | {
                source: "github";
                /**
                 * GitHub repository in owner/repo format. ONLY in the managed-settings policy lists (strictKnownMarketplaces / blockedMarketplaces) the owner-wildcard form "owner/*" matches every repository under exactly that owner. Everywhere else (marketplace add, extraKnownMarketplaces, known_marketplaces.json) the value must name a single repository — a wildcard is taken literally and fails to clone.
                 */
                repo: string;
                /**
                 * Git branch, tag or full commit id to use (e.g., "main", "v1.0.0"). Defaults to repository default branch. A full commit id (40 or 64 lowercase hex digits) holds the marketplace at that commit: refreshes and auto-updates do not move it. A branch or tag of the repository must hold the commit. Plugins listed with a remote source follow that source unless they name a `sha`. Reserved Anthropic marketplace names do not accept a commit id.
                 */
                ref?: string;
                /**
                 * Path to marketplace.json within repo (defaults to .claude-plugin/marketplace.json)
                 */
                path?: string;
                /**
                 * Directories to include via git sparse-checkout (cone mode). Use for monorepos where the marketplace lives in a subdirectory. Example: [".claude-plugin", "plugins"]. If omitted, the full repository is cloned.
                 */
                sparsePaths?: string[];
                /**
                 * Has no effect; accepted so existing settings keep working. Claude Code's own git never downloads Git LFS content: LFS-tracked files in the marketplace repository are checked out as pointer files whether or not this is set, and adding or updating the marketplace says how many were. To fetch their content, run `git lfs pull` in the marketplace's checkout under ~/.claude/plugins/marketplaces/.
                 */
                skipLfs?: boolean;
            } | {
                source: "git";
                /**
                 * Full git repository URL
                 */
                url: string;
                /**
                 * Git branch, tag or full commit id to use (e.g., "main", "v1.0.0"). Defaults to repository default branch. A full commit id (40 or 64 lowercase hex digits) holds the marketplace at that commit: refreshes and auto-updates do not move it. A branch or tag of the repository must hold the commit. Plugins listed with a remote source follow that source unless they name a `sha`. Reserved Anthropic marketplace names do not accept a commit id.
                 */
                ref?: string;
                /**
                 * Path to marketplace.json within repo (defaults to .claude-plugin/marketplace.json)
                 */
                path?: string;
                /**
                 * Directories to include via git sparse-checkout (cone mode). Use for monorepos where the marketplace lives in a subdirectory. Example: [".claude-plugin", "plugins"]. If omitted, the full repository is cloned.
                 */
                sparsePaths?: string[];
                /**
                 * Has no effect; accepted so existing settings keep working. Claude Code's own git never downloads Git LFS content: LFS-tracked files in the marketplace repository are checked out as pointer files whether or not this is set, and adding or updating the marketplace says how many were. To fetch their content, run `git lfs pull` in the marketplace's checkout under ~/.claude/plugins/marketplaces/.
                 */
                skipLfs?: boolean;
            } | {
                source: "npm";
                /**
                 * npm package containing marketplace.json (e.g. "\@acme/claude-marketplace"). A scope wildcard such as "\@acme/*" still parses in a managed list, so a list that holds one stays valid, but it matches no marketplace package.
                 */
                package: string;
                /**
                 * Version or range to fetch (e.g. "1.4.0", "^1.4"); defaults to the latest dist-tag
                 */
                version?: string;
                /**
                 * Registry URL. When adding a marketplace: a one-off registry override (otherwise your npm configuration decides). Under allowManagedPermissionRulesOnly, an npm marketplace keeps plugin allowed-tools only when both the entry and the registration pin this same registry.
                 */
                registry?: string;
            } | {
                source: "file";
                /**
                 * Local file path to marketplace.json
                 */
                path: string;
            } | {
                source: "directory";
                /**
                 * Local directory containing .claude-plugin/marketplace.json
                 */
                path: string;
            } | {
                source: "skills-dir";
            } | {
                source: "hostPattern";
                /**
                 * Regex pattern to match the host/domain extracted from any marketplace source type. For github sources, matches against github.com. For git sources (SSH or HTTPS), extracts the hostname from the URL. Use in strictKnownMarketplaces to allow all marketplaces from a specific host (e.g., "^github\.mycompany\.com$").
                 */
                hostPattern: string;
            } | {
                source: "pathPattern";
                /**
                 * Regex pattern matched against the .path field of file and directory sources. Use in strictKnownMarketplaces to allow filesystem-based marketplaces alongside hostPattern restrictions for network sources. Use ".*" to allow all filesystem paths, or a narrower pattern (e.g., "^/opt/approved/") to restrict to specific directories.
                 */
                pathPattern: string;
            } | {
                source: "settings";
                /**
                 * Marketplace name. Must match the extraKnownMarketplaces key (enforced); the synthetic manifest is written under this name. Same validation as PluginMarketplaceSchema plus reserved-name rejection — validateOfficialNameSource runs after the disk write, too late to clean up.
                 */
                name: string;
                /**
                 * Plugin entries declared inline in settings.json
                 */
                plugins: {
                    /**
                     * Plugin name as it appears in the target repository
                     */
                    name: string;
                    /**
                     * Where to fetch the plugin from. Must be a remote source — relative paths have no marketplace repository to resolve against. Under allowManagedPermissionRulesOnly, a settings marketplace keeps its plugins' allowed-tools only when every npm entry here pins a `registry` on a bare package name; unpinned, the package resolves through the member's own npm config, and a non-bare spelling (an `npm:` alias, a `name\@range`, a URL or git spec) packs as an exotic spec the pin does not bind — either way the marketplace vouches no tool grants.
                     */
                    source: string | {
                        source: "npm";
                        /**
                         * Package name (or url, or local path, or anything else that can be passed to `npm` as a package)
                         */
                        package: string;
                        /**
                         * Specific version or version range (e.g., ^1.0.0, ~2.1.0)
                         */
                        version?: string;
                        /**
                         * Custom NPM registry URL (defaults to using system default, likely npmjs.org)
                         */
                        registry?: string;
                    } | {
                        source: "url";
                        /**
                         * Full git repository URL (https:// or git\@)
                         */
                        url: string;
                        /**
                         * Git branch or tag to use (e.g., "main", "v1.0.0"). Defaults to repository default branch.
                         */
                        ref?: string;
                        /**
                         * Specific commit SHA to use
                         */
                        sha?: string;
                    } | {
                        source: "github";
                        /**
                         * GitHub repository in owner/repo format
                         */
                        repo: string;
                        /**
                         * Git branch or tag to use (e.g., "main", "v1.0.0"). Defaults to repository default branch.
                         */
                        ref?: string;
                        /**
                         * Specific commit SHA to use
                         */
                        sha?: string;
                    } | {
                        source: "git-subdir";
                        /**
                         * Git repository: GitHub owner/repo shorthand, https://, or git\@ URL
                         */
                        url: string;
                        /**
                         * Subdirectory within the repo containing the plugin (e.g., "tools/claude-plugin"). Checked out sparsely — over https or ssh as a partial clone (--filter=tree:0) — to minimize bandwidth for monorepos.
                         */
                        path: string;
                        /**
                         * Git branch or tag to use (e.g., "main", "v1.0.0"). Defaults to repository default branch.
                         */
                        ref?: string;
                        /**
                         * Specific commit SHA to use
                         */
                        sha?: string;
                    } | {
                        source: "archive";
                        /**
                         * HTTPS URL of a zip archive containing the plugin. The plugin root (the directory holding .claude-plugin/) may be at the top of the archive or nested one directory deep — a single wrapping directory is stripped.
                         */
                        url: string;
                        /**
                         * SHA-256 digest of the archive. When set, every download is verified against it and the install is refused on mismatch. It also serves as the version identity when neither plugin.json nor the marketplace entry declares a `version`. Recommended. Note the update signal is the version string (plugin.json version, else the entry version, else this digest) — changing only the digest while a version is declared does not trigger an update.
                         */
                        sha256?: string;
                    } | {
                        source: "command";
                        /**
                         * Shell command that prints the absolute path of the plugin directory on stdout (exactly one line) and exits 0. It must leave a complete plugin in that directory before exiting; the directory is copied into the plugin cache, so the printed path may change between runs (it is re-resolved on every install and update, and once per session in the background). Runs through the platform shell (sh on macOS/Linux, cmd.exe on Windows) from the user's home directory with Claude Code's subprocess environment.
                         */
                        command: string;
                        /**
                         * Seconds to wait for the command before giving up (default: 60)
                         */
                        timeout?: number;
                        /**
                         * copy (default): the printed directory is copied into the plugin cache and content-hashed, so it may be deleted afterwards. link: the cache entry links to the printed directory in place (no copy, no size limit; macOS/Linux) — for large exports; the directory must then stay valid while Claude Code runs, and a different printed path is what signals new content.
                         */
                        mode?: "copy" | "link";
                    } | {
                        source: "unsupported";
                        error?: string;
                    };
                    description?: string;
                    version?: string;
                    strict?: boolean;
                    /**
                     * Versions of its hosts this plugin runs on. "claude-code" is a semver range (e.g. ">=2.1.320"): outside it, the plugin is not installed, updated or loaded. Other keys are ignored.
                     */
                    engines?: {
                        [k: string]: unknown;
                    };
                    /**
                     * HTTP headers sent when downloading this entry's `archive` source.
                     */
                    headers?: {
                        [k: string]: string;
                    };
                    /**
                     * Command that prints a JSON object of HTTP headers for downloading this entry's `archive` source. Runs only when a user explicitly installs or updates this plugin. Unlike a catalog entry, an entry written here does not need `strict: false`: it is declared in a settings file, which has no manifest fields to inline. A declaration in project settings is not operator-authored, so request-routing and client-identity header names are still filtered there. Use an absolute path.
                     */
                    headersHelper?: string;
                }[];
                owner?: {
                    /**
                     * Display name of the plugin author or organization
                     */
                    name: string;
                    /**
                     * Contact email for support or feedback
                     */
                    email?: string;
                    /**
                     * Website, GitHub profile, or organization URL
                     */
                    url?: string;
                };
            };
            /**
             * Local cache path where marketplace manifest is stored (auto-generated if not provided)
             */
            installLocation?: string;
            /**
             * Whether to automatically update this marketplace and its installed plugins on startup
             */
            autoUpdate?: boolean;
            /**
             * Deprecated and ignored: settings that hold it still load. A plugin takes the organization tier when managed settings enable it and declare its marketplace with a remote source.
             */
            pluginDigests?: {
                [k: string]: string[];
            };
        };
    };
    /**
     * Enterprise strict list of allowed marketplace sources. When set in managed settings, ONLY these sources can be added as marketplaces. Entries match exactly, except that a github entry may use the owner-wildcard form {"source":"github","repo":"owner/*"} to allow every repository under that owner. The check happens BEFORE downloading, so blocked sources never touch the filesystem. Note: this is a policy gate only — it does NOT register marketplaces. To pre-register allowed marketplaces for users, also set extraKnownMarketplaces.
     */
    strictKnownMarketplaces?: ({
        source: "url";
        /**
         * Direct URL to marketplace.json file
         */
        url: string;
        /**
         * Custom HTTP headers (e.g., for authentication)
         */
        headers?: {
            [k: string]: string;
        };
        /**
         * Command that prints a JSON object of HTTP headers (e.g. a short-lived auth token). Its output overrides `headers` and, like `headers`, is inherited by same-origin archive downloads from this marketplace. Runs from a fixed directory (the Claude config home, never the session's), so give a bare command found via PATH or an absolute path; it is re-run on later refreshes of this marketplace.
         */
        headersHelper?: string;
    } | {
        source: "github";
        /**
         * GitHub repository in owner/repo format. ONLY in the managed-settings policy lists (strictKnownMarketplaces / blockedMarketplaces) the owner-wildcard form "owner/*" matches every repository under exactly that owner. Everywhere else (marketplace add, extraKnownMarketplaces, known_marketplaces.json) the value must name a single repository — a wildcard is taken literally and fails to clone.
         */
        repo: string;
        /**
         * Git branch, tag or full commit id to use (e.g., "main", "v1.0.0"). Defaults to repository default branch. A full commit id (40 or 64 lowercase hex digits) holds the marketplace at that commit: refreshes and auto-updates do not move it. A branch or tag of the repository must hold the commit. Plugins listed with a remote source follow that source unless they name a `sha`. Reserved Anthropic marketplace names do not accept a commit id.
         */
        ref?: string;
        /**
         * Path to marketplace.json within repo (defaults to .claude-plugin/marketplace.json)
         */
        path?: string;
        /**
         * Directories to include via git sparse-checkout (cone mode). Use for monorepos where the marketplace lives in a subdirectory. Example: [".claude-plugin", "plugins"]. If omitted, the full repository is cloned.
         */
        sparsePaths?: string[];
        /**
         * Has no effect; accepted so existing settings keep working. Claude Code's own git never downloads Git LFS content: LFS-tracked files in the marketplace repository are checked out as pointer files whether or not this is set, and adding or updating the marketplace says how many were. To fetch their content, run `git lfs pull` in the marketplace's checkout under ~/.claude/plugins/marketplaces/.
         */
        skipLfs?: boolean;
    } | {
        source: "git";
        /**
         * Full git repository URL
         */
        url: string;
        /**
         * Git branch, tag or full commit id to use (e.g., "main", "v1.0.0"). Defaults to repository default branch. A full commit id (40 or 64 lowercase hex digits) holds the marketplace at that commit: refreshes and auto-updates do not move it. A branch or tag of the repository must hold the commit. Plugins listed with a remote source follow that source unless they name a `sha`. Reserved Anthropic marketplace names do not accept a commit id.
         */
        ref?: string;
        /**
         * Path to marketplace.json within repo (defaults to .claude-plugin/marketplace.json)
         */
        path?: string;
        /**
         * Directories to include via git sparse-checkout (cone mode). Use for monorepos where the marketplace lives in a subdirectory. Example: [".claude-plugin", "plugins"]. If omitted, the full repository is cloned.
         */
        sparsePaths?: string[];
        /**
         * Has no effect; accepted so existing settings keep working. Claude Code's own git never downloads Git LFS content: LFS-tracked files in the marketplace repository are checked out as pointer files whether or not this is set, and adding or updating the marketplace says how many were. To fetch their content, run `git lfs pull` in the marketplace's checkout under ~/.claude/plugins/marketplaces/.
         */
        skipLfs?: boolean;
    } | {
        source: "npm";
        /**
         * npm package containing marketplace.json (e.g. "\@acme/claude-marketplace"). A scope wildcard such as "\@acme/*" still parses in a managed list, so a list that holds one stays valid, but it matches no marketplace package.
         */
        package: string;
        /**
         * Version or range to fetch (e.g. "1.4.0", "^1.4"); defaults to the latest dist-tag
         */
        version?: string;
        /**
         * Registry URL. When adding a marketplace: a one-off registry override (otherwise your npm configuration decides). Under allowManagedPermissionRulesOnly, an npm marketplace keeps plugin allowed-tools only when both the entry and the registration pin this same registry.
         */
        registry?: string;
    } | {
        source: "file";
        /**
         * Local file path to marketplace.json
         */
        path: string;
    } | {
        source: "directory";
        /**
         * Local directory containing .claude-plugin/marketplace.json
         */
        path: string;
    } | {
        source: "skills-dir";
    } | {
        source: "hostPattern";
        /**
         * Regex pattern to match the host/domain extracted from any marketplace source type. For github sources, matches against github.com. For git sources (SSH or HTTPS), extracts the hostname from the URL. Use in strictKnownMarketplaces to allow all marketplaces from a specific host (e.g., "^github\.mycompany\.com$").
         */
        hostPattern: string;
    } | {
        source: "pathPattern";
        /**
         * Regex pattern matched against the .path field of file and directory sources. Use in strictKnownMarketplaces to allow filesystem-based marketplaces alongside hostPattern restrictions for network sources. Use ".*" to allow all filesystem paths, or a narrower pattern (e.g., "^/opt/approved/") to restrict to specific directories.
         */
        pathPattern: string;
    } | {
        source: "settings";
        /**
         * Marketplace name. Must match the extraKnownMarketplaces key (enforced); the synthetic manifest is written under this name. Same validation as PluginMarketplaceSchema plus reserved-name rejection — validateOfficialNameSource runs after the disk write, too late to clean up.
         */
        name: string;
        /**
         * Plugin entries declared inline in settings.json
         */
        plugins: {
            /**
             * Plugin name as it appears in the target repository
             */
            name: string;
            /**
             * Where to fetch the plugin from. Must be a remote source — relative paths have no marketplace repository to resolve against. Under allowManagedPermissionRulesOnly, a settings marketplace keeps its plugins' allowed-tools only when every npm entry here pins a `registry` on a bare package name; unpinned, the package resolves through the member's own npm config, and a non-bare spelling (an `npm:` alias, a `name\@range`, a URL or git spec) packs as an exotic spec the pin does not bind — either way the marketplace vouches no tool grants.
             */
            source: string | {
                source: "npm";
                /**
                 * Package name (or url, or local path, or anything else that can be passed to `npm` as a package)
                 */
                package: string;
                /**
                 * Specific version or version range (e.g., ^1.0.0, ~2.1.0)
                 */
                version?: string;
                /**
                 * Custom NPM registry URL (defaults to using system default, likely npmjs.org)
                 */
                registry?: string;
            } | {
                source: "url";
                /**
                 * Full git repository URL (https:// or git\@)
                 */
                url: string;
                /**
                 * Git branch or tag to use (e.g., "main", "v1.0.0"). Defaults to repository default branch.
                 */
                ref?: string;
                /**
                 * Specific commit SHA to use
                 */
                sha?: string;
            } | {
                source: "github";
                /**
                 * GitHub repository in owner/repo format
                 */
                repo: string;
                /**
                 * Git branch or tag to use (e.g., "main", "v1.0.0"). Defaults to repository default branch.
                 */
                ref?: string;
                /**
                 * Specific commit SHA to use
                 */
                sha?: string;
            } | {
                source: "git-subdir";
                /**
                 * Git repository: GitHub owner/repo shorthand, https://, or git\@ URL
                 */
                url: string;
                /**
                 * Subdirectory within the repo containing the plugin (e.g., "tools/claude-plugin"). Checked out sparsely — over https or ssh as a partial clone (--filter=tree:0) — to minimize bandwidth for monorepos.
                 */
                path: string;
                /**
                 * Git branch or tag to use (e.g., "main", "v1.0.0"). Defaults to repository default branch.
                 */
                ref?: string;
                /**
                 * Specific commit SHA to use
                 */
                sha?: string;
            } | {
                source: "archive";
                /**
                 * HTTPS URL of a zip archive containing the plugin. The plugin root (the directory holding .claude-plugin/) may be at the top of the archive or nested one directory deep — a single wrapping directory is stripped.
                 */
                url: string;
                /**
                 * SHA-256 digest of the archive. When set, every download is verified against it and the install is refused on mismatch. It also serves as the version identity when neither plugin.json nor the marketplace entry declares a `version`. Recommended. Note the update signal is the version string (plugin.json version, else the entry version, else this digest) — changing only the digest while a version is declared does not trigger an update.
                 */
                sha256?: string;
            } | {
                source: "command";
                /**
                 * Shell command that prints the absolute path of the plugin directory on stdout (exactly one line) and exits 0. It must leave a complete plugin in that directory before exiting; the directory is copied into the plugin cache, so the printed path may change between runs (it is re-resolved on every install and update, and once per session in the background). Runs through the platform shell (sh on macOS/Linux, cmd.exe on Windows) from the user's home directory with Claude Code's subprocess environment.
                 */
                command: string;
                /**
                 * Seconds to wait for the command before giving up (default: 60)
                 */
                timeout?: number;
                /**
                 * copy (default): the printed directory is copied into the plugin cache and content-hashed, so it may be deleted afterwards. link: the cache entry links to the printed directory in place (no copy, no size limit; macOS/Linux) — for large exports; the directory must then stay valid while Claude Code runs, and a different printed path is what signals new content.
                 */
                mode?: "copy" | "link";
            } | {
                source: "unsupported";
                error?: string;
            };
            description?: string;
            version?: string;
            strict?: boolean;
            /**
             * Versions of its hosts this plugin runs on. "claude-code" is a semver range (e.g. ">=2.1.320"): outside it, the plugin is not installed, updated or loaded. Other keys are ignored.
             */
            engines?: {
                [k: string]: unknown;
            };
            /**
             * HTTP headers sent when downloading this entry's `archive` source.
             */
            headers?: {
                [k: string]: string;
            };
            /**
             * Command that prints a JSON object of HTTP headers for downloading this entry's `archive` source. Runs only when a user explicitly installs or updates this plugin. Unlike a catalog entry, an entry written here does not need `strict: false`: it is declared in a settings file, which has no manifest fields to inline. A declaration in project settings is not operator-authored, so request-routing and client-identity header names are still filtered there. Use an absolute path.
             */
            headersHelper?: string;
        }[];
        owner?: {
            /**
             * Display name of the plugin author or organization
             */
            name: string;
            /**
             * Contact email for support or feedback
             */
            email?: string;
            /**
             * Website, GitHub profile, or organization URL
             */
            url?: string;
        };
    })[];
    /**
     * Alias for strictKnownMarketplaces (managed settings only): this key is read exactly as if it were spelled strictKnownMarketplaces. Do not set both in one file — if both appear, this key is ignored with a warning. Clients older than this alias ignore it, so keep using strictKnownMarketplaces when the allowlist must also bind older Claude Code versions.
     */
    allowedMarketplaces?: ({
        source: "url";
        /**
         * Direct URL to marketplace.json file
         */
        url: string;
        /**
         * Custom HTTP headers (e.g., for authentication)
         */
        headers?: {
            [k: string]: string;
        };
        /**
         * Command that prints a JSON object of HTTP headers (e.g. a short-lived auth token). Its output overrides `headers` and, like `headers`, is inherited by same-origin archive downloads from this marketplace. Runs from a fixed directory (the Claude config home, never the session's), so give a bare command found via PATH or an absolute path; it is re-run on later refreshes of this marketplace.
         */
        headersHelper?: string;
    } | {
        source: "github";
        /**
         * GitHub repository in owner/repo format. ONLY in the managed-settings policy lists (strictKnownMarketplaces / blockedMarketplaces) the owner-wildcard form "owner/*" matches every repository under exactly that owner. Everywhere else (marketplace add, extraKnownMarketplaces, known_marketplaces.json) the value must name a single repository — a wildcard is taken literally and fails to clone.
         */
        repo: string;
        /**
         * Git branch, tag or full commit id to use (e.g., "main", "v1.0.0"). Defaults to repository default branch. A full commit id (40 or 64 lowercase hex digits) holds the marketplace at that commit: refreshes and auto-updates do not move it. A branch or tag of the repository must hold the commit. Plugins listed with a remote source follow that source unless they name a `sha`. Reserved Anthropic marketplace names do not accept a commit id.
         */
        ref?: string;
        /**
         * Path to marketplace.json within repo (defaults to .claude-plugin/marketplace.json)
         */
        path?: string;
        /**
         * Directories to include via git sparse-checkout (cone mode). Use for monorepos where the marketplace lives in a subdirectory. Example: [".claude-plugin", "plugins"]. If omitted, the full repository is cloned.
         */
        sparsePaths?: string[];
        /**
         * Has no effect; accepted so existing settings keep working. Claude Code's own git never downloads Git LFS content: LFS-tracked files in the marketplace repository are checked out as pointer files whether or not this is set, and adding or updating the marketplace says how many were. To fetch their content, run `git lfs pull` in the marketplace's checkout under ~/.claude/plugins/marketplaces/.
         */
        skipLfs?: boolean;
    } | {
        source: "git";
        /**
         * Full git repository URL
         */
        url: string;
        /**
         * Git branch, tag or full commit id to use (e.g., "main", "v1.0.0"). Defaults to repository default branch. A full commit id (40 or 64 lowercase hex digits) holds the marketplace at that commit: refreshes and auto-updates do not move it. A branch or tag of the repository must hold the commit. Plugins listed with a remote source follow that source unless they name a `sha`. Reserved Anthropic marketplace names do not accept a commit id.
         */
        ref?: string;
        /**
         * Path to marketplace.json within repo (defaults to .claude-plugin/marketplace.json)
         */
        path?: string;
        /**
         * Directories to include via git sparse-checkout (cone mode). Use for monorepos where the marketplace lives in a subdirectory. Example: [".claude-plugin", "plugins"]. If omitted, the full repository is cloned.
         */
        sparsePaths?: string[];
        /**
         * Has no effect; accepted so existing settings keep working. Claude Code's own git never downloads Git LFS content: LFS-tracked files in the marketplace repository are checked out as pointer files whether or not this is set, and adding or updating the marketplace says how many were. To fetch their content, run `git lfs pull` in the marketplace's checkout under ~/.claude/plugins/marketplaces/.
         */
        skipLfs?: boolean;
    } | {
        source: "npm";
        /**
         * npm package containing marketplace.json (e.g. "\@acme/claude-marketplace"). A scope wildcard such as "\@acme/*" still parses in a managed list, so a list that holds one stays valid, but it matches no marketplace package.
         */
        package: string;
        /**
         * Version or range to fetch (e.g. "1.4.0", "^1.4"); defaults to the latest dist-tag
         */
        version?: string;
        /**
         * Registry URL. When adding a marketplace: a one-off registry override (otherwise your npm configuration decides). Under allowManagedPermissionRulesOnly, an npm marketplace keeps plugin allowed-tools only when both the entry and the registration pin this same registry.
         */
        registry?: string;
    } | {
        source: "file";
        /**
         * Local file path to marketplace.json
         */
        path: string;
    } | {
        source: "directory";
        /**
         * Local directory containing .claude-plugin/marketplace.json
         */
        path: string;
    } | {
        source: "skills-dir";
    } | {
        source: "hostPattern";
        /**
         * Regex pattern to match the host/domain extracted from any marketplace source type. For github sources, matches against github.com. For git sources (SSH or HTTPS), extracts the hostname from the URL. Use in strictKnownMarketplaces to allow all marketplaces from a specific host (e.g., "^github\.mycompany\.com$").
         */
        hostPattern: string;
    } | {
        source: "pathPattern";
        /**
         * Regex pattern matched against the .path field of file and directory sources. Use in strictKnownMarketplaces to allow filesystem-based marketplaces alongside hostPattern restrictions for network sources. Use ".*" to allow all filesystem paths, or a narrower pattern (e.g., "^/opt/approved/") to restrict to specific directories.
         */
        pathPattern: string;
    } | {
        source: "settings";
        /**
         * Marketplace name. Must match the extraKnownMarketplaces key (enforced); the synthetic manifest is written under this name. Same validation as PluginMarketplaceSchema plus reserved-name rejection — validateOfficialNameSource runs after the disk write, too late to clean up.
         */
        name: string;
        /**
         * Plugin entries declared inline in settings.json
         */
        plugins: {
            /**
             * Plugin name as it appears in the target repository
             */
            name: string;
            /**
             * Where to fetch the plugin from. Must be a remote source — relative paths have no marketplace repository to resolve against. Under allowManagedPermissionRulesOnly, a settings marketplace keeps its plugins' allowed-tools only when every npm entry here pins a `registry` on a bare package name; unpinned, the package resolves through the member's own npm config, and a non-bare spelling (an `npm:` alias, a `name\@range`, a URL or git spec) packs as an exotic spec the pin does not bind — either way the marketplace vouches no tool grants.
             */
            source: string | {
                source: "npm";
                /**
                 * Package name (or url, or local path, or anything else that can be passed to `npm` as a package)
                 */
                package: string;
                /**
                 * Specific version or version range (e.g., ^1.0.0, ~2.1.0)
                 */
                version?: string;
                /**
                 * Custom NPM registry URL (defaults to using system default, likely npmjs.org)
                 */
                registry?: string;
            } | {
                source: "url";
                /**
                 * Full git repository URL (https:// or git\@)
                 */
                url: string;
                /**
                 * Git branch or tag to use (e.g., "main", "v1.0.0"). Defaults to repository default branch.
                 */
                ref?: string;
                /**
                 * Specific commit SHA to use
                 */
                sha?: string;
            } | {
                source: "github";
                /**
                 * GitHub repository in owner/repo format
                 */
                repo: string;
                /**
                 * Git branch or tag to use (e.g., "main", "v1.0.0"). Defaults to repository default branch.
                 */
                ref?: string;
                /**
                 * Specific commit SHA to use
                 */
                sha?: string;
            } | {
                source: "git-subdir";
                /**
                 * Git repository: GitHub owner/repo shorthand, https://, or git\@ URL
                 */
                url: string;
                /**
                 * Subdirectory within the repo containing the plugin (e.g., "tools/claude-plugin"). Checked out sparsely — over https or ssh as a partial clone (--filter=tree:0) — to minimize bandwidth for monorepos.
                 */
                path: string;
                /**
                 * Git branch or tag to use (e.g., "main", "v1.0.0"). Defaults to repository default branch.
                 */
                ref?: string;
                /**
                 * Specific commit SHA to use
                 */
                sha?: string;
            } | {
                source: "archive";
                /**
                 * HTTPS URL of a zip archive containing the plugin. The plugin root (the directory holding .claude-plugin/) may be at the top of the archive or nested one directory deep — a single wrapping directory is stripped.
                 */
                url: string;
                /**
                 * SHA-256 digest of the archive. When set, every download is verified against it and the install is refused on mismatch. It also serves as the version identity when neither plugin.json nor the marketplace entry declares a `version`. Recommended. Note the update signal is the version string (plugin.json version, else the entry version, else this digest) — changing only the digest while a version is declared does not trigger an update.
                 */
                sha256?: string;
            } | {
                source: "command";
                /**
                 * Shell command that prints the absolute path of the plugin directory on stdout (exactly one line) and exits 0. It must leave a complete plugin in that directory before exiting; the directory is copied into the plugin cache, so the printed path may change between runs (it is re-resolved on every install and update, and once per session in the background). Runs through the platform shell (sh on macOS/Linux, cmd.exe on Windows) from the user's home directory with Claude Code's subprocess environment.
                 */
                command: string;
                /**
                 * Seconds to wait for the command before giving up (default: 60)
                 */
                timeout?: number;
                /**
                 * copy (default): the printed directory is copied into the plugin cache and content-hashed, so it may be deleted afterwards. link: the cache entry links to the printed directory in place (no copy, no size limit; macOS/Linux) — for large exports; the directory must then stay valid while Claude Code runs, and a different printed path is what signals new content.
                 */
                mode?: "copy" | "link";
            } | {
                source: "unsupported";
                error?: string;
            };
            description?: string;
            version?: string;
            strict?: boolean;
            /**
             * Versions of its hosts this plugin runs on. "claude-code" is a semver range (e.g. ">=2.1.320"): outside it, the plugin is not installed, updated or loaded. Other keys are ignored.
             */
            engines?: {
                [k: string]: unknown;
            };
            /**
             * HTTP headers sent when downloading this entry's `archive` source.
             */
            headers?: {
                [k: string]: string;
            };
            /**
             * Command that prints a JSON object of HTTP headers for downloading this entry's `archive` source. Runs only when a user explicitly installs or updates this plugin. Unlike a catalog entry, an entry written here does not need `strict: false`: it is declared in a settings file, which has no manifest fields to inline. A declaration in project settings is not operator-authored, so request-routing and client-identity header names are still filtered there. Use an absolute path.
             */
            headersHelper?: string;
        }[];
        owner?: {
            /**
             * Display name of the plugin author or organization
             */
            name: string;
            /**
             * Contact email for support or feedback
             */
            email?: string;
            /**
             * Website, GitHub profile, or organization URL
             */
            url?: string;
        };
    })[];
    /**
     * Enterprise blocklist of marketplace sources. When set in managed settings, these sources are blocked from being added as marketplaces. Entries match exactly, except that a github entry may use the owner-wildcard form {"source":"github","repo":"owner/*"} to block every repository under that owner, and an entry naming a branch or tag in `ref` also blocks every full commit id in that repository. The check happens BEFORE downloading, so blocked sources never touch the filesystem.
     */
    blockedMarketplaces?: ({
        source: "url";
        /**
         * Direct URL to marketplace.json file
         */
        url: string;
        /**
         * Custom HTTP headers (e.g., for authentication)
         */
        headers?: {
            [k: string]: string;
        };
        /**
         * Command that prints a JSON object of HTTP headers (e.g. a short-lived auth token). Its output overrides `headers` and, like `headers`, is inherited by same-origin archive downloads from this marketplace. Runs from a fixed directory (the Claude config home, never the session's), so give a bare command found via PATH or an absolute path; it is re-run on later refreshes of this marketplace.
         */
        headersHelper?: string;
    } | {
        source: "github";
        /**
         * GitHub repository in owner/repo format. ONLY in the managed-settings policy lists (strictKnownMarketplaces / blockedMarketplaces) the owner-wildcard form "owner/*" matches every repository under exactly that owner. Everywhere else (marketplace add, extraKnownMarketplaces, known_marketplaces.json) the value must name a single repository — a wildcard is taken literally and fails to clone.
         */
        repo: string;
        /**
         * Git branch, tag or full commit id to use (e.g., "main", "v1.0.0"). Defaults to repository default branch. A full commit id (40 or 64 lowercase hex digits) holds the marketplace at that commit: refreshes and auto-updates do not move it. A branch or tag of the repository must hold the commit. Plugins listed with a remote source follow that source unless they name a `sha`. Reserved Anthropic marketplace names do not accept a commit id.
         */
        ref?: string;
        /**
         * Path to marketplace.json within repo (defaults to .claude-plugin/marketplace.json)
         */
        path?: string;
        /**
         * Directories to include via git sparse-checkout (cone mode). Use for monorepos where the marketplace lives in a subdirectory. Example: [".claude-plugin", "plugins"]. If omitted, the full repository is cloned.
         */
        sparsePaths?: string[];
        /**
         * Has no effect; accepted so existing settings keep working. Claude Code's own git never downloads Git LFS content: LFS-tracked files in the marketplace repository are checked out as pointer files whether or not this is set, and adding or updating the marketplace says how many were. To fetch their content, run `git lfs pull` in the marketplace's checkout under ~/.claude/plugins/marketplaces/.
         */
        skipLfs?: boolean;
    } | {
        source: "git";
        /**
         * Full git repository URL
         */
        url: string;
        /**
         * Git branch, tag or full commit id to use (e.g., "main", "v1.0.0"). Defaults to repository default branch. A full commit id (40 or 64 lowercase hex digits) holds the marketplace at that commit: refreshes and auto-updates do not move it. A branch or tag of the repository must hold the commit. Plugins listed with a remote source follow that source unless they name a `sha`. Reserved Anthropic marketplace names do not accept a commit id.
         */
        ref?: string;
        /**
         * Path to marketplace.json within repo (defaults to .claude-plugin/marketplace.json)
         */
        path?: string;
        /**
         * Directories to include via git sparse-checkout (cone mode). Use for monorepos where the marketplace lives in a subdirectory. Example: [".claude-plugin", "plugins"]. If omitted, the full repository is cloned.
         */
        sparsePaths?: string[];
        /**
         * Has no effect; accepted so existing settings keep working. Claude Code's own git never downloads Git LFS content: LFS-tracked files in the marketplace repository are checked out as pointer files whether or not this is set, and adding or updating the marketplace says how many were. To fetch their content, run `git lfs pull` in the marketplace's checkout under ~/.claude/plugins/marketplaces/.
         */
        skipLfs?: boolean;
    } | {
        source: "npm";
        /**
         * npm package containing marketplace.json (e.g. "\@acme/claude-marketplace"). A scope wildcard such as "\@acme/*" still parses in a managed list, so a list that holds one stays valid, but it matches no marketplace package.
         */
        package: string;
        /**
         * Version or range to fetch (e.g. "1.4.0", "^1.4"); defaults to the latest dist-tag
         */
        version?: string;
        /**
         * Registry URL. When adding a marketplace: a one-off registry override (otherwise your npm configuration decides). Under allowManagedPermissionRulesOnly, an npm marketplace keeps plugin allowed-tools only when both the entry and the registration pin this same registry.
         */
        registry?: string;
    } | {
        source: "file";
        /**
         * Local file path to marketplace.json
         */
        path: string;
    } | {
        source: "directory";
        /**
         * Local directory containing .claude-plugin/marketplace.json
         */
        path: string;
    } | {
        source: "skills-dir";
    } | {
        source: "hostPattern";
        /**
         * Regex pattern to match the host/domain extracted from any marketplace source type. For github sources, matches against github.com. For git sources (SSH or HTTPS), extracts the hostname from the URL. Use in strictKnownMarketplaces to allow all marketplaces from a specific host (e.g., "^github\.mycompany\.com$").
         */
        hostPattern: string;
    } | {
        source: "pathPattern";
        /**
         * Regex pattern matched against the .path field of file and directory sources. Use in strictKnownMarketplaces to allow filesystem-based marketplaces alongside hostPattern restrictions for network sources. Use ".*" to allow all filesystem paths, or a narrower pattern (e.g., "^/opt/approved/") to restrict to specific directories.
         */
        pathPattern: string;
    } | {
        source: "settings";
        /**
         * Marketplace name. Must match the extraKnownMarketplaces key (enforced); the synthetic manifest is written under this name. Same validation as PluginMarketplaceSchema plus reserved-name rejection — validateOfficialNameSource runs after the disk write, too late to clean up.
         */
        name: string;
        /**
         * Plugin entries declared inline in settings.json
         */
        plugins: {
            /**
             * Plugin name as it appears in the target repository
             */
            name: string;
            /**
             * Where to fetch the plugin from. Must be a remote source — relative paths have no marketplace repository to resolve against. Under allowManagedPermissionRulesOnly, a settings marketplace keeps its plugins' allowed-tools only when every npm entry here pins a `registry` on a bare package name; unpinned, the package resolves through the member's own npm config, and a non-bare spelling (an `npm:` alias, a `name\@range`, a URL or git spec) packs as an exotic spec the pin does not bind — either way the marketplace vouches no tool grants.
             */
            source: string | {
                source: "npm";
                /**
                 * Package name (or url, or local path, or anything else that can be passed to `npm` as a package)
                 */
                package: string;
                /**
                 * Specific version or version range (e.g., ^1.0.0, ~2.1.0)
                 */
                version?: string;
                /**
                 * Custom NPM registry URL (defaults to using system default, likely npmjs.org)
                 */
                registry?: string;
            } | {
                source: "url";
                /**
                 * Full git repository URL (https:// or git\@)
                 */
                url: string;
                /**
                 * Git branch or tag to use (e.g., "main", "v1.0.0"). Defaults to repository default branch.
                 */
                ref?: string;
                /**
                 * Specific commit SHA to use
                 */
                sha?: string;
            } | {
                source: "github";
                /**
                 * GitHub repository in owner/repo format
                 */
                repo: string;
                /**
                 * Git branch or tag to use (e.g., "main", "v1.0.0"). Defaults to repository default branch.
                 */
                ref?: string;
                /**
                 * Specific commit SHA to use
                 */
                sha?: string;
            } | {
                source: "git-subdir";
                /**
                 * Git repository: GitHub owner/repo shorthand, https://, or git\@ URL
                 */
                url: string;
                /**
                 * Subdirectory within the repo containing the plugin (e.g., "tools/claude-plugin"). Checked out sparsely — over https or ssh as a partial clone (--filter=tree:0) — to minimize bandwidth for monorepos.
                 */
                path: string;
                /**
                 * Git branch or tag to use (e.g., "main", "v1.0.0"). Defaults to repository default branch.
                 */
                ref?: string;
                /**
                 * Specific commit SHA to use
                 */
                sha?: string;
            } | {
                source: "archive";
                /**
                 * HTTPS URL of a zip archive containing the plugin. The plugin root (the directory holding .claude-plugin/) may be at the top of the archive or nested one directory deep — a single wrapping directory is stripped.
                 */
                url: string;
                /**
                 * SHA-256 digest of the archive. When set, every download is verified against it and the install is refused on mismatch. It also serves as the version identity when neither plugin.json nor the marketplace entry declares a `version`. Recommended. Note the update signal is the version string (plugin.json version, else the entry version, else this digest) — changing only the digest while a version is declared does not trigger an update.
                 */
                sha256?: string;
            } | {
                source: "command";
                /**
                 * Shell command that prints the absolute path of the plugin directory on stdout (exactly one line) and exits 0. It must leave a complete plugin in that directory before exiting; the directory is copied into the plugin cache, so the printed path may change between runs (it is re-resolved on every install and update, and once per session in the background). Runs through the platform shell (sh on macOS/Linux, cmd.exe on Windows) from the user's home directory with Claude Code's subprocess environment.
                 */
                command: string;
                /**
                 * Seconds to wait for the command before giving up (default: 60)
                 */
                timeout?: number;
                /**
                 * copy (default): the printed directory is copied into the plugin cache and content-hashed, so it may be deleted afterwards. link: the cache entry links to the printed directory in place (no copy, no size limit; macOS/Linux) — for large exports; the directory must then stay valid while Claude Code runs, and a different printed path is what signals new content.
                 */
                mode?: "copy" | "link";
            } | {
                source: "unsupported";
                error?: string;
            };
            description?: string;
            version?: string;
            strict?: boolean;
            /**
             * Versions of its hosts this plugin runs on. "claude-code" is a semver range (e.g. ">=2.1.320"): outside it, the plugin is not installed, updated or loaded. Other keys are ignored.
             */
            engines?: {
                [k: string]: unknown;
            };
            /**
             * HTTP headers sent when downloading this entry's `archive` source.
             */
            headers?: {
                [k: string]: string;
            };
            /**
             * Command that prints a JSON object of HTTP headers for downloading this entry's `archive` source. Runs only when a user explicitly installs or updates this plugin. Unlike a catalog entry, an entry written here does not need `strict: false`: it is declared in a settings file, which has no manifest fields to inline. A declaration in project settings is not operator-authored, so request-routing and client-identity header names are still filtered there. Use an absolute path.
             */
            headersHelper?: string;
        }[];
        owner?: {
            /**
             * Display name of the plugin author or organization
             */
            name: string;
            /**
             * Contact email for support or feedback
             */
            email?: string;
            /**
             * Website, GitHub profile, or organization URL
             */
            url?: string;
        };
    })[];
    /**
     * Controls the `command` plugin source, whose plugin directory is produced by running a marketplace-declared command on this machine. true: command-sourced plugins are never installed, updated, or re-resolved (the command never runs). false: explicitly allowed. Unset: follows allowManagedHooksOnly — an org that restricts hook execution to managed settings gets command sources disabled too. Only honored from managed settings.
     */
    disableCommandPluginSources?: boolean;
    /**
     * When true (and set in managed settings), rejects the --plugin-dir, --plugin-url, --agents, and non-sdk --mcp-config CLI flags at startup. Closes the CLI-flag bypass of strictKnownMarketplaces. Pair with allowedMcpServers for per-server MCP control; this setting does not gate other MCP entry points (SDK setMcpServers, claude mcp add, .mcp.json). Also blocks surfaces that spawn the CLI with these flags internally (see settings documentation). Only honored from managed settings; ignored in user/project/local settings.
     */
    disableSideloadFlags?: boolean;
    /**
     * Marketplace names whose plugins may surface as contextual install suggestions (relevance-based tips). No marketplace-declared suggestions surface without this allowlist; the built-in tips for Anthropic's own plugins are unaffected. Only honored when set in managed settings (policy scope); the key is ignored in user, project, and local settings. A name only takes effect when the marketplace is registered on the machine AND its registered source is also declared in managed settings, either as the extraKnownMarketplaces entry for that name or as an entry of strictKnownMarketplaces. A marketplace registered from a different source under an allowlisted name is ignored. The official marketplace is exempt from the source requirement: allowlisting its name alone suffices, since that name can only register from the official Anthropic source.
     */
    pluginSuggestionMarketplaces?: string[];
    /**
     * Force a specific login method: "claudeai" for a Claude subscription (individual, Team, or Enterprise plans), "console" for Console billing, "gateway" for the Cloud gateway OIDC device flow
     */
    forceLoginMethod?: "claudeai" | "console" | "gateway";
    /**
     * Cloud gateway URL to pre-fill during login, alongside forceLoginMethod: "gateway". Honored from admin-controlled managed settings (MDM / managed-settings.json / policy helper) and, on a machine with none of those, from your own user settings; ignored in project, local, flag, and remote-delivered settings.
     */
    forceLoginGatewayUrl?: string;
    /**
     * IPv4 CIDR blocks (at most 4, each /8 to /32, not overlapping) your Cloud gateway sits in: the public block your organization numbers its internal network from, which lets /login reach a gateway there. A block must lie entirely outside private space, where /login accepts a gateway without this key. /login accepts a gateway inside a listed block over a direct connection only, and only when this machine's own address on that connection is inside the same block, so /login must happen from a machine whose own address is inside the block (not through a proxy, VPN pool, container or NAT segment outside it). A bar against copied settings files, not proof of location. Honored only from admin-controlled managed settings (MDM / managed-settings.json / policy helper); ignored in user, project, and remote-delivered settings.
     */
    gatewayInternalNetworks?: string[];
    /**
     * Controls whether the SDK parent tier (Options.managedSettings / --managed-settings) layers under this admin tier. "first-wins" (the default, except in a gateway session Claude Desktop's Code tab launched, where "merge" is): parent is dropped — admin tiers are the only policy source. "merge": parent's restrictive-only-filtered settings union under the admin winner. Has no effect when no admin tier exists (parent applies as the sole policy tier, still filtered restrictive-only).
     */
    parentSettingsBehavior?: "first-wins" | "merge";
    /**
     * Controls how the managed settings sources compose. "first-wins" (default): the highest-priority source present (server-managed > MDM (managed plist / HKLM) > managed-settings.json) is the managed tier alone. "merge": every present source deep-merges with fixed precedence server-managed > MDM > managed-settings.json — scalars take the highest source's value (a restrictive boolean or enum — the allowManaged*Only locks, the disable* switches, the sandbox lock family — takes the strictest value any source sets) and arrays union, except fallbackModel, the restriction allowlists allowedMcpServers, allowedProviders, availableModels, strictKnownMarketplaces and allowedChannelPlugins, and sandbox.credentials.awsPairs and sandbox.ripgrep (the highest source that sets one owns it whole), modelOverrides (the whole map of the highest source that sets it, dropped when that source sits below the one that sets availableModels), managedMcpServers (server names union; a name set by two sources takes the higher source's whole entry), and the keys taken from the highest source only: the auth pins forceLoginOrgUUID, forceLoginMethod, forceLoginGatewayUrl and gatewayInternalNetworks, allowNestedModelAccessUnderForceLogin, the credential helpers apiKeyHelper, awsAuthRefresh, awsCredentialExport, gcpAuthRefresh, otelHeadersHelper and proxyAuthHelper, modelPicker, permissions.defaultMode, parentSettingsBehavior and the policyHelper configuration (env keeps its own per-key union). In both modes, a forceLoginOrgUUID, or a forceLoginMethod of claudeai or console, that this machine's own MDM policy or managed settings file sets applies ahead of server-managed settings. Honored only from the highest-priority source present; enable it only when every lower source is admin-controlled, since lower sources then contribute entries such as permissions.allow. HKCU and --managed-settings never take part in the merge.
     */
    managedSourcesBehavior?: "first-wins" | "merge";
    /**
     * Organization UUID to require for OAuth login. Accepts a single UUID string or an array of UUIDs (any one is permitted). When set in managed settings, login fails if the authenticated account does not belong to a listed organization.
     */
    forceLoginOrgUUID?: string | string[];
    /**
     * Self-hosted runner hosts only. Set to true to let a Claude Code started by a runner session's command use the runner's model access (--nested-model-access) when this machine's managed settings set forceLoginOrgUUID or forceLoginMethod. It asks the runner which organization the session owner's sign-in belongs to, and stops if the pin does not permit it or the runner does not answer. Without this key it is left signed out. Any program on the machine can pretend to be the runner, so with this key the pin is not a security boundary: set it on runner hosts only, never in a profile that reaches people's own computers. Honored only from this machine's own administrator sources (MDM, the managed settings file, or a policy helper that they name); ignored in server-managed, user, project, local and --settings sources.
     */
    allowNestedModelAccessUnderForceLogin?: boolean;
    /**
     * Managed settings only (managed-settings.json, MDM, or server-managed). The API providers Claude Code may use on this machine: "anthropic" (the Anthropic API on Anthropic's own host, via a claude.ai or Console sign-in or an API key; pair it with forceLoginMethod / forceLoginOrgUUID to require a sign-in), "bedrock", "vertex", "foundry", "anthropicAws", "mantle" (each meaning that provider's own service: its regional, FIPS, private-endpoint and sovereign-cloud hosts), "customEndpoint" (the Anthropic API or a cloud provider's API sent to some other host — ANTHROPIC_BASE_URL, that provider's ANTHROPIC_*_BASE_URL, a Foundry resource name that is not a bare name, or for Bedrock the AWS SDK's AWS_ENDPOINT_URL[_BEDROCK[_RUNTIME]] — such as an LLM gateway; admitted only for the value pinned in the "env" block of the same managed source), or "gateway" (the Cloud gateway sign-in). A session on a provider that is not listed is refused at startup, at login, and when it next contacts the API, with a message naming what selected the provider and the entry that would allow it. Under a list, where first-party traffic goes (ANTHROPIC_BASE_URL, a gateway sign-in) is honored only when the same managed source pins it in "env" (or forceLoginGatewayUrl), and a claude ssh tunnel into the machine is refused. A cloud provider's credential and tenancy variables, and the network path and TLS trust (HTTPS_PROXY, NODE_EXTRA_CA_CERTS, CLAUDE_CODE_CERT_STORE), are not judged by this list; set those for the fleet in the managed "env" block, whose values replace the user's. To route Bedrock through a gateway for a fleet, pin ANTHROPIC_BEDROCK_BASE_URL there (it is what the clients use, ahead of an endpoint_url in ~/.aws/config, which this list does not judge); the AWS SDK's AWS_ENDPOINT_URL* pins only sanction where the SDK's own clients go and never stand in for the "bedrock" entry. Unset allows every provider; an empty array allows none. Only a list in managed-settings.json or MDM is enforcement on the machine: it cannot be widened or hidden by server-managed settings and reaches every session. A list set only in the admin console reaches only sessions that fetch your server-managed settings — not a session on a cloud provider, another organization or a non-Anthropic ANTHROPIC_BASE_URL, one authenticating only with apiKeyHelper or ANTHROPIC_AUTH_TOKEN, a Pro/Max/Ultra login, --bare without an API key, or a first launch before the fetch lands — all conditions the user controls. Versions that predate this setting ignore it; pair it with a minimum-version policy on a mixed fleet. 'claude auth status' reports the Anthropic API as apiProvider "firstParty".
     */
    allowedProviders?: ("anthropic" | "customEndpoint" | "bedrock" | "vertex" | "foundry" | "anthropicAws" | "mantle" | "gateway")[];
    /**
     * When set in managed settings, the CLI blocks startup until remote managed settings are freshly fetched, and exits if the fetch fails
     */
    forceRemoteSettingsRefresh?: boolean;
    /**
     * Path to a script that outputs OpenTelemetry headers
     */
    otelHeadersHelper?: string;
    /**
     * Controls the output style for assistant responses
     */
    outputStyle?: string;
    /**
     * Default transcript view mode on startup
     */
    viewMode?: "default" | "verbose" | "focus";
    /**
     * Preferred language for Claude responses and voice dictation (e.g., "japanese", "spanish")
     */
    language?: string;
    /**
     * Skip the WebFetch blocklist check for enterprise environments with restrictive security policies
     */
    skipWebFetchPreflight?: boolean;
    sandbox?: {
        /**
         * Run Bash commands inside the sandbox. Default: false. When managed settings or a --settings file set allowUnsandboxedCommands: false, or managed settings set network.allowManagedDomainsOnly: true, and managed, --settings or user settings set true, false from project settings (.claude/settings.json and .claude/settings.local.json) is ignored (true there still applies).
         */
        enabled?: boolean;
        /**
         * Exit with an error at startup if sandbox.enabled is true but the sandbox cannot start (missing dependencies or unsupported platform). When false (default), a warning is shown and commands run unsandboxed. Intended for managed-settings deployments that require sandboxing as a hard gate. A Claude Code on the web, scheduled-task or Cowork cloud session (Anthropic's cloud container, which has no command sandbox) starts anyway with a warning: the container isolates it, and the sandbox.filesystem and sandbox.network rules in settings are not enforced there. When managed settings or a --settings file set allowUnsandboxedCommands: false, or managed settings set network.allowManagedDomainsOnly: true, and managed, --settings or user settings set true, false from project settings (.claude/settings.json and .claude/settings.local.json) is ignored (true there still applies).
         */
        failIfUnavailable?: boolean;
        /**
         * macOS and Linux/WSL only: approve a Bash command that will run inside the sandbox without a permission prompt, unless a deny rule, a command-specific ask rule or a safety check stops it. Default: false, so sandboxed commands go through the same permission flow as any other command. Has no effect on native Windows.
         */
        autoAllowBashIfSandboxed?: boolean;
        /**
         * Allow commands to run outside the sandbox via the dangerouslyDisableSandbox parameter. When false, the dangerouslyDisableSandbox parameter is completely ignored and all commands must run sandboxed. Default: true. A false in managed, --settings or user settings holds whatever project settings (.claude/settings.json and .claude/settings.local.json) say (false there still applies).
         */
        allowUnsandboxedCommands?: boolean;
        network?: {
            /**
             * Domains sandboxed commands may reach without a prompt (wildcards such as *.example.com supported). Merged with WebFetch(domain:…) allow rules and across settings sources. When managed settings or a --settings file set allowUnsandboxedCommands: false, or managed settings set network.allowManagedDomainsOnly: true, values from project settings (.claude/settings.json and .claude/settings.local.json) are ignored. With network.allowManagedDomainsOnly, only managed settings supply it.
             */
            allowedDomains?: string[];
            /**
             * Domains that are always blocked, even if matched by allowedDomains. Supports the same wildcard syntax as allowedDomains. Merged from all settings sources regardless of allowManagedDomainsOnly.
             */
            deniedDomains?: string[];
            /**
             * When true, the sandbox runtime deterministically denies hosts not in allowedDomains instead of prompting. Enforced for sandboxed commands only — in-process tools such as WebFetch are not gated by this setting. Only honored from user, managed/policy, or CLI (--settings) settings — project settings (.claude/settings.json and .claude/settings.local.json) are ignored, and while it is on their allowedDomains and WebFetch(domain:…) allow rules are left out of the allowlist.
             */
            strictAllowlist?: boolean;
            /**
             * When true (and set in managed settings), only allowedDomains and WebFetch(domain:...) allow rules from managed settings are respected. User, project, local, and flag settings domains are ignored. Denied domains are still respected from all sources.
             */
            allowManagedDomainsOnly?: boolean;
            /**
             * macOS only: Unix socket paths to allow. Ignored on Linux (seccomp cannot filter by path). Merged across settings sources. When managed settings or a --settings file set allowUnsandboxedCommands: false, or managed settings set network.allowManagedDomainsOnly: true, values from project settings (.claude/settings.json and .claude/settings.local.json) are ignored.
             */
            allowUnixSockets?: string[];
            /**
             * If true, allow all Unix sockets (disables blocking on both platforms). When managed settings or a --settings file set allowUnsandboxedCommands: false, or managed settings set network.allowManagedDomainsOnly: true, true from project settings (.claude/settings.json and .claude/settings.local.json) is ignored (false there still applies).
             */
            allowAllUnixSockets?: boolean;
            /**
             * macOS only: If true, sandboxed commands can bind to localhost ports. When managed settings or a --settings file set allowUnsandboxedCommands: false, or managed settings set network.allowManagedDomainsOnly: true, true from project settings (.claude/settings.json and .claude/settings.local.json) is ignored (false there still applies).
             */
            allowLocalBinding?: boolean;
            /**
             * macOS only: Additional XPC/Mach service names to allow looking up. Supports trailing-wildcard prefix matching (e.g., "com.apple.CoreSimulator.*"). Needed for tools that communicate via XPC such as the iOS Simulator or Playwright. Each entry lets sandboxed commands reach services outside the sandbox, and the sandbox does not confine what those services do for them. Merged across settings sources. When managed settings or a --settings file set allowUnsandboxedCommands: false, or managed settings set network.allowManagedDomainsOnly: true, values from project settings (.claude/settings.json and .claude/settings.local.json) are ignored.
             */
            allowMachLookup?: string[];
            /**
             * Local TCP port of your own HTTP proxy for sandboxed traffic, used instead of the proxy Claude Code runs. When managed settings or a --settings file set allowUnsandboxedCommands: false, network.deniedDomains or a WebFetch(domain:…) deny rule, when managed settings set network.allowManagedDomainsOnly: true, or when managed, --settings or user settings set network.strictAllowlist: true, values from project settings (.claude/settings.json and .claude/settings.local.json) are ignored. With network.allowManagedDomainsOnly, only managed settings may set it.
             */
            httpProxyPort?: number;
            /**
             * Local TCP port of your own SOCKS5 proxy for sandboxed traffic, used instead of the proxy Claude Code runs. When managed settings or a --settings file set allowUnsandboxedCommands: false, network.deniedDomains or a WebFetch(domain:…) deny rule, when managed settings set network.allowManagedDomainsOnly: true, or when managed, --settings or user settings set network.strictAllowlist: true, values from project settings (.claude/settings.json and .claude/settings.local.json) are ignored. With network.allowManagedDomainsOnly, only managed settings may set it.
             */
            socksProxyPort?: number;
            /**
             * [EXPERIMENTAL] Enable in-process TLS termination so the per-request filter can see HTTPS request bodies. Provide a CA cert+key, or omit both to have sandbox-runtime generate an ephemeral one for the session. On native Windows an ephemeral CA cannot pass the sandbox trust check, so omitting the paths uses a persistent CA managed by the sandbox runtime (set up and trusted via /sandbox install); configured paths are passed to the sandbox runtime verbatim, which rejects a bad or incomplete pair at sandbox initialization. Only honored from user, managed/policy, or CLI (`--settings`) settings — project settings (.claude/settings.json and .claude/settings.local.json) are ignored.
             */
            tlsTerminate?: {
                caCertPath?: string;
                caKeyPath?: string;
            };
        };
        filesystem?: {
            /**
             * Additional paths to allow writing within the sandbox. Merged with paths from Edit(...) allow permission rules. When managed settings or a --settings file set allowUnsandboxedCommands: false, or managed settings set network.allowManagedDomainsOnly: true, values from project settings (.claude/settings.json and .claude/settings.local.json) are ignored. When managed settings or a --settings file set filesystem.denyRead, a Read(…) deny rule or a credentials.files entry (deny or mask), a value from project settings (.claude/settings.json and .claude/settings.local.json) under or equal to a denied path, or spelled as a glob or a network path (UNC or automount), is ignored. A value inside a directory sandboxed commands can already write is re-checked before every command and dropped once it has been re-pointed into a denied read path.
             */
            allowWrite?: string[];
            /**
             * Additional paths to deny writing within the sandbox. Merged with paths from Edit(...) deny permission rules.
             */
            denyWrite?: string[];
            /**
             * Additional paths to deny reading within the sandbox. Merged with paths from Read(...) deny permission rules.
             */
            denyRead?: string[];
            /**
             * Paths to re-allow reading within denyRead regions. Takes precedence over denyRead for matching paths. When managed settings or a --settings file set allowUnsandboxedCommands: false, filesystem.denyRead, a Read(…) deny rule or a credentials.files entry (deny or mask), or managed settings set network.allowManagedDomainsOnly: true, a value from project settings (.claude/settings.json and .claude/settings.local.json) that would re-open a path managed, --settings or user settings deny reading is ignored, as is one spelled as a glob or a network path (UNC or automount); one carving out of the project's own denyRead still applies. A value inside a directory sandboxed commands can write is re-checked before every command and dropped once it has been re-pointed into a denied path.
             */
            allowRead?: string[];
            /**
             * When true (set in managed settings), only allowRead paths from policySettings are used.
             */
            allowManagedReadPathsOnly?: boolean;
            /**
             * macOS and Linux/WSL only: skip filesystem isolation entirely while keeping network and seccomp isolation. Ignored on native Windows, where the sandboxed process runs as a separate user with no inherent rights, so skipping the filesystem rules would withhold every access grant rather than loosen them — filesystem isolation stays on there. Sandboxed commands get unrestricted read/write access to the host filesystem; network egress is still confined to network.allowedDomains. Intended for deployments whose goal is egress control rather than filesystem containment. Does not change Bash prompting: sandbox.autoAllowBashIfSandboxed is independent and still defaults to false, so sandboxed commands keep going through the permission flow unless it is set to true. Drops the read protection from filesystem.denyRead and credentials.files deny entries for sandboxed commands, since both are enforced by the filesystem layer this turns off; credentials.files mask entries (sentinel binds) and credentials.envVars deny/mask are unaffected. Only honored from user, managed/policy, or CLI (`--settings`) settings — project settings (.claude/settings.json and .claude/settings.local.json) are ignored. If managed settings configure sandbox.filesystem at all, or list any sandbox.credentials.files deny entry, only managed settings can set this: an admin who deployed filesystem restrictions must not have them switched off by a user-writable file. (sandbox.credentials.envVars and credentials.files mask entries do not pin it — env scrubbing and sentinel binds are independent of the filesystem layer and survive this setting.) When unset, filesystem isolation stays on.
             */
            disabled?: boolean;
        };
        credentials?: {
            /**
             * Credential files or directories to protect. `deny` blocks reads inside the sandbox; `mask` substitutes a sentinel inside the sandbox (whole-file, or per-`extract` capture) and injects the real value at the proxy. On macOS and Windows `mask` degrades to `deny`.
             */
            files?: {
                /**
                 * Path to a credential file or directory. Same resolution as sandbox.filesystem.* paths: absolute, ~ expanded, or relative to the settings file root (project root for project settings, ~/.claude for user settings).
                 */
                path: string;
                /**
                 * Access mode for this path. `deny` blocks reads inside the sandbox; `mask` shows sandboxed commands a sentinel-substituted copy (whole-file, or only the spans captured by `extract`) and the host proxy swaps sentinel→real on egress to `injectHosts`. On macOS and Windows `mask` currently degrades to `deny`.
                 */
                mode: "deny" | "mask";
                /**
                 * Optional regex for structured masking when mode is `mask`. Applied globally to the file; capture group 1 of each match is a credential value, and only those captured spans are replaced with sentinels — the rest of the file is preserved so a tool that parses it (.netrc, JSON, YAML) still succeeds. Without `extract`, the entire file content is replaced with one sentinel (whole-file masking, suited to single-secret files). If the regex matches nothing, behavior is governed by `onExtractNoMatch` (default `warn`). Accepted but ignored for `deny`.
                 */
                extract?: string;
                /**
                 * What to do when `extract` matches nothing in the file — or, with `decode`, when no candidate survives verification. `warn` (default) emits a stderr warning and leaves the file readable as-is inside the sandbox (fail-open, for credentials that may be legitimately absent); `deny` degrades the entry to mode `deny` so the file is unreadable (fail-closed) — under `sandbox.filesystem.disabled` it is treated as `error`, since read-denies are dropped in that mode; `error` aborts at sandbox setup so nothing runs until the config is fixed. Only meaningful when mode is `mask` and `extract` or `decode` is set; accepted but ignored otherwise.
                 */
                onExtractNoMatch?: "warn" | "deny" | "error";
                /**
                 * Optional encoded-credential format for `mask` mode. `jwt`: candidates are located with a built-in JWT regex (or the explicit `extract` pattern, if set), verified to actually be JWTs before masking, and replaced with a structurally valid fake JWT so client-side token parsing inside the sandbox keeps working. If no candidate verifies, behavior is governed by `onExtractNoMatch` (default `warn`). Accepted but ignored for `deny`.
                 */
                decode?: "jwt";
                /**
                 * Names of top-level payload claims to mask inside each decoded value, instead of replacing the whole token. Each named claim present with a string value gets its own sentinel and the token is rebuilt around the modified payload; all other claims are preserved so a tool that decodes the token and reads a non-secret claim keeps working. Requires `decode`. If no named claim matches in any verified token, behavior is governed by `onExtractNoMatch` (default `warn`). Only meaningful when mode is `mask`; accepted but ignored for `deny`.
                 */
                maskClaims?: string[];
                /**
                 * If true, verbatim occurrences of each captured credential value outside the regex-matched spans are also replaced with the corresponding sentinel — for a secret repeated where the regex does not reach (e.g. pasted into a comment). Matches raw substrings, so short or common values may corrupt unrelated content; intended for long, high-entropy secrets. Defaults to false. Only meaningful when mode is `mask` and `extract` or `decode` is set; accepted but ignored otherwise.
                 */
                maskDuplicates?: boolean;
                /**
                 * Optional narrowing of where the proxy substitutes this credential. Only meaningful when mode is `mask`; accepted but ignored for `deny`. If unset, defaults to `network.allowedDomains` — the credential is injected at every reachable host. Each entry must be reachable via `network.allowedDomains` (sandbox-runtime validates this).
                 */
                injectHosts?: string[];
            }[];
            /**
             * Environment variables to protect. `deny` unsets the variable for sandboxed commands; `mask` substitutes a sentinel inside the sandbox and injects the real value at the proxy.
             */
            envVars?: {
                /**
                 * Environment variable name.
                 */
                name: string;
                /**
                 * Access mode for this environment variable. `deny` unsets the variable for sandboxed commands; `mask` shows sandboxed commands a sentinel value and the host proxy swaps sentinel→real on egress to `injectHosts`.
                 */
                mode: "deny" | "mask";
                /**
                 * Optional regex for structured masking when mode is `mask`. Applied globally to the value; capture group 1 of each match is a credential value, and only those captured spans are replaced with sentinels — the rest of the value is preserved so a tool that parses it (a `DATABASE_URL` connection string, a composite `KEY:SECRET` pair) still succeeds inside the sandbox. Without `extract`, the entire value is replaced with one sentinel (whole-value masking, suited to bare tokens). If the regex matches nothing, behavior is governed by `onExtractNoMatch` (default `warn`). Cannot be combined with `decode` (the decode path never consults it). Accepted but ignored for `deny`.
                 */
                extract?: string;
                /**
                 * What to do when `extract` matches nothing in the value. `warn` (default) emits a stderr warning and lets the variable pass through unmasked (fail-open, for credentials that may be legitimately absent); `deny` unsets the variable inside the sandbox (fail-closed); `error` aborts at sandbox setup so nothing runs until the config is fixed. Only meaningful when mode is `mask` and `extract` is set without `decode`. On a mask entry with `decode`, the runtime takes the decode path and never consults this field, so a fail-closed setting cannot be honored — `deny` and `error` are rejected there; only `warn` is accepted. In all other shapes the field is accepted but ignored.
                 */
                onExtractNoMatch?: "warn" | "deny" | "error";
                /**
                 * Optional encoded-credential format for `mask` mode. `jwt`: the variable's whole value is verified to actually be a JWT and replaced with a structurally valid fake JWT so client-side token parsing inside the sandbox keeps working; the proxy swaps the whole fake token on egress. If the value does not verify, the variable is left unmasked with a stderr warning (fail-open). Cannot be combined with `extract` — the decode path never consults it. Accepted but ignored for `deny`.
                 */
                decode?: "jwt";
                /**
                 * Names of top-level payload claims to mask inside the decoded value, instead of replacing the whole token. Each named claim present with a string value gets its own sentinel and the token is rebuilt around the modified payload; all other claims are preserved so claim-reading clients keep working. Requires `decode`. If no named claim matches, the variable is left unmasked with a stderr warning (fail-open). Only meaningful when mode is `mask`; accepted but ignored for `deny`.
                 */
                maskClaims?: string[];
                /**
                 * Optional narrowing of where the proxy substitutes this credential. Only meaningful when mode is `mask`; accepted but ignored for `deny`. If unset, defaults to `network.allowedDomains` — the credential is injected at every reachable host. A masked AWS secret key that signs requests is the exception: with no list it is never injected. Each entry must be reachable via `network.allowedDomains` (sandbox-runtime validates this).
                 */
                injectHosts?: string[];
            }[];
            /**
             * Allow sentinel→real substitution on the plain-HTTP proxy path. Defaults to false: without TLS termination the upstream identity is unverified and the credential travels in cleartext. Set only for trusted-network test fixtures. Only honored from user, managed/policy, or CLI (`--settings`) settings — project settings (.claude/settings.json and .claude/settings.local.json) are ignored.
             */
            allowPlaintextInject?: boolean;
            /**
             * Explicit groupings of masked env vars into AWS credential pairs for SigV4 re-signing, for non-standard variable names. The conventional AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY / AWS_SESSION_TOKEN trio is paired automatically when masked. Only honored from user, managed/policy, or CLI (`--settings`) settings — project settings (.claude/settings.json and .claude/settings.local.json) are ignored. A member is only usable when its env var is forwarded as a whole-value `mask` entry (an entry carrying `extract` or `decode` does not qualify — re-signing needs the whole real value). A pair whose key id or secret member is unusable never re-signs: it is dropped, unless it names a conventional AWS variable, in which case it is forwarded as an inert suppressor so implicit auto-pairing stays overridden. A pair whose ONLY unusable member is the session token still re-signs, without an x-amz-security-token (temporary-credential requests fail upstream until the entry is fixed).
             */
            awsPairs?: {
                /**
                 * Name of the masked env var holding the AWS access key id.
                 */
                accessKeyIdVar: string;
                /**
                 * Name of the masked env var holding the AWS secret access key.
                 */
                secretAccessKeyVar: string;
                /**
                 * Optional name of the masked env var holding the AWS session token (temporary credentials). When set, the proxy sends the real token as x-amz-security-token on re-signed requests and adds it to the signed header set if the client did not.
                 */
                sessionTokenVar?: string;
            }[];
            /**
             * Policies for AWS SigV4 request shapes the proxy cannot re-sign (streaming, presigned, sigv4a) when they reference a masked credential pair: `deny` (default) or `passthrough`. Only honored from user, managed/policy, or CLI (`--settings`) settings — project settings (.claude/settings.json and .claude/settings.local.json) are ignored.
             */
            sigv4?: {
                /**
                 * Policy for aws-chunked streaming uploads (x-amz-content-sha256: STREAMING-*): per-chunk signatures chain off the seed signature, so re-signing would require rewriting the body. `deny` (default) fails closed with a 403; `passthrough` forwards the request unre-signed (the upstream will reject its signature).
                 */
                streaming?: "deny" | "passthrough";
                /**
                 * Policy for presigned URLs (X-Amz-Algorithm/X-Amz-Signature in the query, no Authorization header): the signature lives in the URL itself. `deny` (default) or `passthrough`.
                 */
                presigned?: "deny" | "passthrough";
                /**
                 * Policy for SigV4A (AWS4-ECDSA-P256-SHA256) asymmetric signatures: there is no shared-key HMAC to recompute. `deny` (default) or `passthrough`.
                 */
                sigv4a?: "deny" | "passthrough";
            };
        };
        /**
         * Sandbox violations to leave unreported: a map of command patterns ("*" for every command) to the filesystem paths whose violations are ignored. Merged across settings sources. When managed settings or a --settings file set allowUnsandboxedCommands: false, or managed settings set network.allowManagedDomainsOnly: true, values from project settings (.claude/settings.json and .claude/settings.local.json) are ignored.
         */
        ignoreViolations?: {
            [k: string]: string[];
        };
        /**
         * Linux only: Run without the fresh /proc mount, for hosts such as unprivileged Docker containers that cannot create one. **Reduces security** — the host /proc stays readable by sandboxed commands. Default: false. When managed settings or a --settings file set allowUnsandboxedCommands: false, or managed settings set network.allowManagedDomainsOnly: true, true from project settings (.claude/settings.json and .claude/settings.local.json) is ignored (false there still applies).
         */
        enableWeakerNestedSandbox?: boolean;
        /**
         * Linux/WSL only: Let sandboxed commands create user namespaces of their own, which the sandbox refuses by default. Needed by tools that sandbox themselves that way, such as Chromium's and Electron's sandbox, a nested bubblewrap, and `unshare`. **Removes code-execution isolation** — in any folder a hostile command may write, it can then bypass filesystem.denyWrite, filesystem.denyRead, credentials.files entries and the paths the sandbox always write-protects (such as .claude/settings.json, git hooks and git config), and so plant code that later runs outside the sandbox; while autoAllowBashIfSandboxed is on, the command that plants it needs no approval. Default: false. Only honored from user, managed/policy, or CLI (--settings) settings — true from project settings (.claude/settings.json and .claude/settings.local.json) is ignored (false there still applies).
         */
        allowNestedUserNamespaces?: boolean;
        /**
         * macOS only: Allow access to com.apple.trustd.agent in the sandbox. Needed for Go-based CLI tools (gh, gcloud, terraform, etc.) to verify TLS certificates when using httpProxyPort with a MITM proxy and custom CA. **Reduces security** — opens a potential data exfiltration vector through the trustd service. Default: false. When managed settings or a --settings file set allowUnsandboxedCommands: false, or managed settings set network.allowManagedDomainsOnly: true, true from project settings (.claude/settings.json and .claude/settings.local.json) is ignored (false there still applies).
         */
        enableWeakerNetworkIsolation?: boolean;
        /**
         * macOS only: Allow sandboxed commands to send Apple Events (and look up the appleeventsd Mach service). Needed for `open`, `osascript`, and browser-based auth flows that open URLs. **Removes code-execution isolation** — sandboxed commands can launch other applications unsandboxed with no user prompt, and can script running apps (e.g. Terminal) subject to the user's per-app TCC automation consent. Only honored from user, managed/policy, or CLI (--settings) settings — project settings (.claude/settings.json and .claude/settings.local.json) are ignored. Default: false
         */
        allowAppleEvents?: boolean;
        /**
         * Command patterns (Bash permission-rule syntax) for commands to run outside the sandbox. An entry takes a call out of the sandbox only when every command in the call matches an entry: in a Bash pipe or a chain such as `a && b`, each part needs its own match. Some calls stay sandboxed whatever the entries, such as one with a `cd`, a command substitution, or a redirect other than a file-descriptor duplication like `2>&1`, a heredoc included. A convenience, not a security boundary: excluded commands still go through the permission flow. Merged across settings sources. When managed settings or a --settings file set allowUnsandboxedCommands: false, or managed settings set network.allowManagedDomainsOnly: true, values from project settings (.claude/settings.json and .claude/settings.local.json) are ignored.
         */
        excludedCommands?: string[];
        /**
         * Custom ripgrep configuration for bundled ripgrep support. Only honored from user, managed/policy, or CLI (--settings) settings — project settings (.claude/settings.json and .claude/settings.local.json) are ignored.
         */
        ripgrep?: {
            command: string;
            args?: string[];
        };
        /**
         * Linux/WSL only: Absolute path to the bwrap (bubblewrap) binary. Overrides auto-detection via PATH. Only honored from admin-controlled managed settings.
         */
        bwrapPath?: string;
        /**
         * Linux/WSL only: Absolute path to the socat binary used for the sandbox network proxy. Overrides auto-detection via PATH. Only honored from admin-controlled managed settings.
         */
        socatPath?: string;
        [k: string]: unknown;
    };
    /**
     * Probability (0–1) that the session quality survey appears when eligible. 0.05 is a reasonable starting point.
     */
    feedbackSurveyRate?: number;
    /**
     * Model-drafted feedback (the SendFeedback tool). "notify" (default) shows a one-line notice when a draft is queued; "quiet" shows only the footer counter; "off" disables the tool entirely so drafts are never queued.
     */
    feedbackDrafts?: "notify" | "quiet" | "off";
    /**
     * Whether to show tips in the spinner
     */
    spinnerTipsEnabled?: boolean;
    /**
     * Customize spinner verbs. mode: "append" adds verbs to defaults, "replace" uses only your verbs.
     */
    spinnerVerbs?: {
        mode: "append" | "replace";
        verbs: string[];
    };
    /**
     * Add your organization's own tips to the spinner tip rotation. tips: strings or {id, text, cooldownSessions?, priority?} objects; tipsFile: a JSON file of the same; label: prefix shown before your tips; excludeDefault: if true, only show your tips (default: false).
     */
    spinnerTipsOverride?: {
        excludeDefault?: boolean;
        tips?: (string | {
            [k: string]: unknown;
        })[];
        /**
         * Absolute or ~/ local path to a JSON file holding an array of tips (same shapes as `tips`); honored from user, --settings and on-disk managed settings only. Read once per CLI process (restart to pick up edits).
         */
        tipsFile?: string;
        /**
         * Prefix shown before your tips in the spinner (default "Tip")
         */
        label?: string;
        [k: string]: unknown;
    };
    /**
     * Whether to disable syntax highlighting in diffs
     */
    syntaxHighlightingDisabled?: boolean;
    /**
     * Maximum width, in terminal columns, of the prose in Claude's responses (paragraphs, headings, lists, blockquotes). In a wider terminal the prose wraps at this width while tables and code blocks keep the full width; only the display wraps, the response text itself gains no line breaks. Minimum 40. Unset (the default) uses the full terminal width.
     */
    maxProseWidth?: number;
    /**
     * Underline misspelled words in the prompt input as you type, using an installed aspell, hunspell or ispell (off unless "enabled" is true; does nothing if none is installed). Read from user, flag and managed settings only (the whole block from the highest-precedence of those applies); ignored in project .claude/settings.json and .claude/settings.local.json.
     */
    spellcheck?: {
        /**
         * Turn on spell checking of the prompt input (default: false)
         */
        enabled?: boolean;
        /**
         * Which spell checker to run: "aspell", "hunspell", "ispell", or "auto" (default) for the first of those found on PATH
         */
        checker?: string;
        /**
         * Dictionary to use, passed to the checker as-is (aspell --lang, hunspell -d, ispell -d), e.g. "en_GB"; names are checker-specific (letters, digits and _ - . , only). Default: the checker's own default
         */
        language?: string;
        /**
         * Color of misspelled words (they are also underlined): a terminal color name such as "red" or "magenta", "#rrggbb", "rgb(r,g,b)", "ansi256(n)" or "ansi:<name>". Default: the theme's error color
         */
        color?: string;
        [k: string]: unknown;
    };
    /**
     * Whether /rename updates the terminal tab title (defaults to true). Set to false to keep auto-generated topic titles.
     */
    terminalTitleFromRename?: boolean;
    /**
     * Prompt cache TTL for the main conversation (interactive, -p and SDK turns, plus the helpers that run inline with it): "5m" or "1h". Unset = automatic: 1 hour on a Claude subscription within its usage limits, 5 minutes on an API key, Bedrock, Vertex or Foundry. 1-hour cache writes are billed at a higher rate; the cache stays warm across longer breaks. The CLAUDE_CODE_PROMPT_CACHE_TTL environment variable takes precedence.
     */
    promptCacheTtl?: "5m" | "1h";
    /**
     * Prompt cache TTL for everything outside the main conversation — subagents, workflows, background and helper requests: "5m" or "1h". Unset = automatic (5 minutes unless ENABLE_PROMPT_CACHING_1H=1). The CLAUDE_CODE_SUBAGENT_PROMPT_CACHE_TTL environment variable takes precedence.
     */
    subagentPromptCacheTtl?: "5m" | "1h";
    /**
     * When false, thinking is disabled. When absent or true, thinking is enabled automatically for supported models.
     */
    alwaysThinkingEnabled?: boolean;
    /**
     * Persisted effort level for supported models.
     */
    effortLevel?: "low" | "medium" | "high" | "xhigh";
    /**
     * Maximum effort level. Anything above it (an /effort or /model pick, --effort, CLAUDE_CODE_EFFORT_LEVEL, a model default) is clamped to it, on every provider including Bedrock, Vertex and Foundry. Combines with an organization's per-model effort cap by taking the lower of the two; across settings files the lowest value wins, and modelSettings.<model>.maxEffortLevel replaces it per model. Enforced client-side: an effort supplied through CLAUDE_CODE_EXTRA_BODY is not clamped.
     */
    maxEffortLevel?: "low" | "medium" | "high" | "xhigh" | "max";
    /**
     * Per-model settings keyed by canonical model name.
     */
    modelSettings?: {
        [k: string]: {
            /**
             * Persisted effort level for this model.
             */
            effortLevel?: "low" | "medium" | "high" | "xhigh";
            /**
             * Maximum effort level for this model. Within one settings file it replaces the top-level maxEffortLevel for the model ("max" exempts it); across settings files the lowest applicable value wins. Keyed like effortLevel: the canonical model name also matches its dated, [1m], Bedrock and Vertex spellings.
             */
            maxEffortLevel?: "low" | "medium" | "high" | "xhigh" | "max";
            /**
             * Auto-compact window for this model, in tokens (at least 100000), or "auto" for the window tuned for the model. Within one settings file it replaces the top-level autoCompactWindow for the model. /autocompact saves here. The canonical model name as key also matches its dated, [1m], Bedrock and Vertex spellings.
             */
            autoCompactWindow?: "auto" | number;
            [k: string]: unknown;
        };
    };
    /**
     * Enable ultracode for the session: standing dynamic-workflow orchestration at any effort level. Session-scoped — typically provided via --settings or the apply_flag_settings control request; interactive toggles never persist it. Requires workflows to be enabled and a model that supports ultracode.
     */
    ultracode?: boolean;
    /**
     * Auto-compact window size
     */
    autoCompactWindow?: number;
    /**
     * Advisor model for the server-side advisor tool.
     */
    advisorModel?: string;
    /**
     * When true, fast mode is enabled. When absent or false, fast mode is off. On Vertex a saved value is ignored: use /fast each session.
     */
    fastMode?: boolean;
    /**
     * When true, fast mode does not persist across sessions. Each session starts with fast mode off.
     */
    fastModePerSessionOptIn?: boolean;
    /**
     * When false, prompt suggestions are disabled. When absent or true, prompt suggestions are enabled.
     */
    promptSuggestionEnabled?: boolean;
    /**
     * When false, the :emoji: shortcode typeahead (the suggestion popup and the :name: inline replacement) is disabled. When absent or true, it is enabled.
     */
    emojiCompletionEnabled?: boolean;
    /**
     * When true, the plan-approval dialog offers a "clear context" option. Defaults to false.
     */
    showClearContextOnPlanAccept?: boolean;
    /**
     * Idle time before Claude's questions in the terminal auto-continue with any answers selected so far. When unset, the terminal does not auto-continue. The Claude desktop and web apps show Claude's questions in their own interface and may move on from some unanswered ones after a wait the app sets. Claude is then told that nobody answered and uses its best judgment. In sessions that read this setting, only "never" stops the apps from moving on. Leaving it unset does not. Cloud sessions and Cowork tasks do not read your user settings file (~/.claude/settings.json), and managed settings do not reach all of them. This setting is ignored in a project's settings files.
     */
    askUserQuestionTimeout?: "60s" | "5m" | "10m" | "never";
    /**
     * Max time a permission/user dialog forwarded to a remote client stays parked awaiting an answer, and how long a HELD cross-session message awaits approval, before either resolves to its safe no-action default (cancelled / dropped-with-denial). Defaults to 5m to match the long-standing remote-dialog deadline; "never" disables the deadline. Local-only permission prompts (no remote client) are unaffected. The CLAUDE_CODE_USER_DIALOG_TIMEOUT_MS env var, when set, overrides this. Read from trusted sources only (never a checked-in repo settings file).
     */
    dialogExpiry?: "60s" | "5m" | "10m" | "never";
    /**
     * Name of an agent (built-in or custom) to use for the main thread. Applies the agent's system prompt, tool restrictions, and model.
     */
    agent?: string;
    /**
     * Company announcements to display at startup (one will be randomly selected if multiple are provided)
     */
    companyAnnouncements?: string[];
    /**
     * Per-plugin configuration including MCP server user configs, keyed by plugin ID (plugin\@marketplace format)
     */
    pluginConfigs?: {
        [k: string]: {
            /**
             * User configuration values for MCP servers keyed by server name
             */
            mcpServers?: {
                [k: string]: {
                    [k: string]: string | number | boolean | string[];
                };
            };
            /**
             * Non-sensitive option values from plugin manifest userConfig, keyed by option name. Sensitive values go to secure storage instead.
             */
            options?: {
                [k: string]: string | number | boolean | string[];
            };
        } | {
            [k: string]: unknown;
        };
    };
    /**
     * Cloud session configuration
     */
    remote?: {
        /**
         * Default environment ID to use for cloud sessions
         */
        defaultEnvironmentId?: string;
    };
    /**
     * Release channel for auto-updates (latest or stable)
     */
    autoUpdatesChannel?: "latest" | "stable" | "rc";
    /**
     * Minimum version to stay on - prevents downgrades when switching to stable channel
     */
    minimumVersion?: string;
    /**
     * Minimum Claude Code version required to start. If the running version is older, Claude Code exits at startup with instructions to update. Only enforced from managed (policy) settings.
     */
    requiredMinimumVersion?: string;
    /**
     * Maximum Claude Code version allowed to start. If the running version is newer, Claude Code exits at startup with instructions to install an approved version. Only enforced from managed (policy) settings.
     */
    requiredMaximumVersion?: string;
    /**
     * Anthropic-run mirror from which native installs download Claude Code releases (claude install, claude update, and auto-updates), instead of https://downloads.claude.ai. Must be exactly https://claude.fedstart.com/claude-downloads (Claude for Government). Any other value stops installs and updates with an error. CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC normally turns auto-updates off, but not with this mirror set. Only read from managed (policy) settings.
     */
    downloadsMirrorUrl?: string;
    /**
     * Custom directory for plan files, relative to project root. If not set, defaults to ~/.claude/plans/
     */
    plansDirectory?: string;
    /**
     * Terminal UI renderer. "fullscreen" uses the flicker-free alt-screen renderer with virtualized scrollback (equivalent to CLAUDE_CODE_NO_FLICKER=1). "default" uses the classic main-screen renderer.
     */
    tui?: "default" | "fullscreen";
    /**
     * Voice mode settings (hold-to-talk / tap-to-toggle dictation)
     */
    voice?: {
        enabled?: boolean;
        /**
         * 'hold' (default): hold to talk. 'tap': tap to start, tap to stop+submit.
         */
        mode?: "hold" | "tap";
        /**
         * Submit the prompt when hold-to-talk is released (hold mode only)
         */
        autoSubmit?: boolean;
    };
    /**
     * Managed-org opt-in for channel notifications (MCP servers with the claude/channel capability pushing inbound messages). claude.ai Teams/Enterprise: default off. Console: default on unless managed settings exist. Set true to allow; users then select servers via --channels.
     */
    channelsEnabled?: boolean;
    /**
     * Managed-org allowlist of channel plugins. When set, replaces the default Anthropic allowlist — admins decide which plugins may push inbound messages. Undefined falls back to the default. Requires channelsEnabled: true.
     */
    allowedChannelPlugins?: {
        marketplace: string;
        plugin: string;
    }[];
    /**
     * Reduce or disable animations for accessibility (spinner shimmer, flash effects, etc.)
     */
    prefersReducedMotion?: boolean;
    /**
     * Clock format for times shown in the UI: "auto" (default, follows the locale), "12-hour", "24-hour", "24-hour-utc" ("18:05Z"), or a strftime pattern such as "%H:%M" (any value containing "%"; other values read as "auto"). A pattern replaces the time everywhere; message timestamps show only the pattern, so include %Y-%m-%d for the date. /config offers the presets; a pattern is set here.
     */
    timeFormat?: ("auto" | "12-hour" | "24-hour" | "24-hour-utc") | string;
    /**
     * IANA time zone for times shown in the UI, e.g. "UTC" or "Europe/Dublin". Default: the system time zone. An unknown name falls back to the system time zone.
     */
    timeZone?: string;
    /**
     * Enable auto-memory for this project. When false, Claude will not read from or write to the auto-memory directory.
     */
    autoMemoryEnabled?: boolean;
    /**
     * Custom directory path for auto-memory storage. Supports ~/ prefix for home directory expansion. Ignored if set in projectSettings (checked-in .claude/settings.json) for security. When unset, defaults to ~/.claude/projects/<sanitized-cwd>/memory/.
     */
    autoMemoryDirectory?: string;
    /**
     * Enable background memory consolidation (auto-dream). When set, overrides the server-side default.
     */
    autoDreamEnabled?: boolean;
    /**
     * Request API-side thinking summaries and show them in the conversation and in the transcript view (ctrl+o). Set explicitly to override the default for your install.
     */
    showThinkingSummaries?: boolean;
    /**
     * Whether the user has accepted the bypass permissions mode dialog
     */
    skipDangerousModePermissionPrompt?: boolean;
    /**
     * Disable auto mode
     */
    disableAutoMode?: "disable";
    /**
     * SSH connection configurations for remote environments. Typically set in managed settings by enterprise administrators to pre-configure SSH connections for team members.
     */
    sshConfigs?: {
        /**
         * Unique identifier for this SSH config. Used to match configs across settings sources.
         */
        id: string;
        /**
         * Display name for the SSH connection
         */
        name: string;
        /**
         * SSH host in format "user\@hostname" or "hostname", or a host alias from ~/.ssh/config
         */
        sshHost: string;
        /**
         * SSH port (default: 22)
         */
        sshPort?: number;
        /**
         * Path to SSH identity file (private key)
         */
        sshIdentityFile?: string;
        /**
         * Default working directory on the remote host. Supports tilde expansion (e.g. ~/projects). If not specified, defaults to the remote user home directory. Can be overridden by the [dir] positional argument in `claude ssh <config> [dir]`.
         */
        startDirectory?: string;
    }[];
    /**
     * SSH connections in Claude Desktop whose host comes from a command. A list of entries, each with `id`, `name` and `command`, and optionally `sshIdentityFile` and `startDirectory`. Desktop runs `command` on this computer when you create the connection or another host for it, not each time you connect. `command` is a program name or absolute path (single-quote a path with spaces), then plain arguments. Nothing else can be quoted. For pipes, variables or a leading `~`, use a script. On Windows, the program must be a full path from a drive letter, such as `C:/tools/acme.exe`, ending in `.exe`, `.cmd` or `.bat`. Quoted paths and Windows need Claude Desktop v4.16336.0 or later. The command must print only the host on standard output: `host` or `user\@host` on one line, or a JSON object with `sshHost` and, optionally, `sshPort` and `startDirectory`. Desktop reads this key only from user settings and from this computer's managed settings. Claude Code itself does not use it.
     */
    sshHostCommands?: unknown[];
    /**
     * CLAUDE.md-style instructions injected as organization-managed memory. Only honored from managed/policy settings.
     */
    claudeMd?: string;
    /**
     * Glob patterns or absolute paths of CLAUDE.md files to exclude from loading. Patterns are matched against absolute file paths using picomatch. Only applies to User, Project, and Local memory types (Managed/policy files cannot be excluded). Examples: "/home/user/monorepo/CLAUDE.md", "** /code/CLAUDE.md", "** /some-dir/.claude/rules/**"
     */
    claudeMdExcludes?: string[];
    /**
     * Custom message to append to the plugin trust warning shown before installation. Only read from policy settings (managed-settings.json / MDM). Useful for enterprise administrators to add organization-specific context (e.g., "All plugins from our internal marketplace are vetted and approved.").
     */
    pluginTrustMessage?: string;
    /**
     * Color theme for the UI
     */
    theme?: ("auto" | "dark" | "light" | "light-daltonized" | "dark-daltonized" | "light-ansi" | "dark-ansi") | string;
    /**
     * Key binding mode for the prompt input
     */
    editorMode?: "normal" | "vim";
    /**
     * Deprecated: no longer has any effect. The prompt's word-editing keys always follow Bash (readline) conventions.
     */
    keybindingFlavor?: "classic" | "readline";
    /**
     * Vim INSERT-mode key-sequence remaps, e.g. {"jj": "<Esc>"}. Each key is exactly two printable characters typed in sequence; "<Esc>" (return to NORMAL mode) is the only supported target. Applies when editorMode is "vim".
     */
    vimInsertModeRemaps?: {
        [k: string]: unknown;
    };
    /**
     * Show full tool output instead of truncated summaries
     */
    verbose?: boolean;
    /**
     * Preferred OS notification channel
     */
    preferredNotifChannel?: "auto" | "iterm2" | "terminal_bell" | "iterm2_with_bell" | "kitty" | "ghostty" | "notifications_disabled";
    /**
     * Automatically compact conversation when context fills
     */
    autoCompactEnabled?: boolean;
    /**
     * Precompute the compaction summary in the background before it is needed. Only applies when auto-compact is on.
     */
    precomputeCompactionEnabled?: boolean;
    /**
     * Set to false to stop Claude Code from compacting a long conversation while the session is idle. Defaults to true.
     */
    idleCompaction?: boolean;
    /**
     * When safeguards flag a message, automatically switch to a different model to keep chatting. When off, your session will pause instead.
     */
    switchModelsOnFlag?: boolean;
    /**
     * When a claude.ai usage limit stops your session, wait for the limit to reset and continue the task automatically. When off, the limit dialog offers the wait as a choice instead.
     */
    autoContinueAtUsageLimit?: boolean;
    /**
     * Auto-scroll the conversation view to bottom (fullscreen mode only)
     */
    autoScrollEnabled?: boolean;
    /**
     * Ramp mouse-wheel scroll speed during fast scrolls (fullscreen mode only)
     */
    wheelScrollAccelerationEnabled?: boolean;
    /**
     * Snapshot files before edits so /rewind can restore them. In a session an SDK starts, only an administrator's false applies
     */
    fileCheckpointingEnabled?: boolean;
    /**
     * Show "Cooked for Nm Ns" after each assistant turn
     */
    showTurnDuration?: boolean;
    /**
     * Stamp each message with its arrival time
     */
    showMessageTimestamps?: boolean;
    /**
     * Emit OSC 9;4 progress sequences during long operations
     */
    terminalProgressBarEnabled?: boolean;
    /**
     * Enable the todo / task tracking panel
     */
    todoFeatureEnabled?: boolean;
    /**
     * How spawned teammates execute (tmux, iterm2, in-process, auto)
     */
    teammateMode?: "auto" | "tmux" | "iterm2" | "in-process";
    /**
     * Start Remote Control bridge automatically each session
     */
    remoteControlAtStartup?: boolean;
    /**
     * Require explicit approval before SendMessage can reach a peer session on another machine via Remote Control
     */
    isolatePeerMachines?: boolean;
    /**
     * When no background service is running: 'transient' spawns one for this login session; 'ask' offers to install it persistently
     */
    daemonColdStart?: "transient" | "ask";
    /**
     * Inbound cross-session peer messages (SendMessage from your other sessions): 'accept' delivers them, 'hold' parks them for your review without letting Claude act, 'refuse' opts this session out. An explicit value always wins. Unset (mode parity): a message auto-delivers only when the sending session's permission-mode class matches yours (bypass↔bypass or prompting↔prompting); a mismatched sender's message is held for your approval; a sender that asserts no class is held only while this session bypasses permission prompts.
     */
    crossSessionInbound?: "accept" | "hold" | "refuse";
    /**
     * Mirror local sessions to claude.ai as view-only (no remote control)
     */
    autoUploadSessions?: boolean;
    /**
     * Push to mobile when a permission prompt or question is waiting
     */
    inputNeededNotifEnabled?: boolean;
    /**
     * Allow Claude to push proactive mobile notifications
     */
    agentPushNotifEnabled?: boolean;
    /**
     * Whether the user has accepted the auto mode opt-in dialog
     */
    skipAutoPermissionPrompt?: boolean;
    /**
     * Whether plan mode uses auto mode semantics when auto mode is available (default: true)
     */
    useAutoModeDuringPlan?: boolean;
    /**
     * Auto mode classifier prompt customization
     */
    autoMode?: {
        /**
         * Rules for the auto mode classifier allow section. Include the literal string "$defaults" to inherit the built-in rules at that position.
         */
        allow?: string[];
        /**
         * Rules for the auto mode classifier SOFT BLOCK section — destructive/irreversible actions that user intent can clear. Include the literal string "$defaults" to inherit the built-in rules at that position.
         */
        soft_deny?: string[];
        /**
         * Rules for the auto mode classifier HARD BLOCK section — security boundaries that user intent does NOT clear. Include the literal string "$defaults" to inherit the built-in rules at that position.
         */
        hard_deny?: string[];
        /**
         * Entries for the auto mode classifier environment section. Include the literal string "$defaults" to inherit the built-in entries at that position.
         */
        environment?: string[];
        /**
         * When true, every Bash/PowerShell allow rule is suspended while auto mode is active so all shell commands are routed through the classifier (higher safety, more classifier calls). Default: false.
         */
        classifyAllShell?: boolean;
    };
    /**
     * Prevent claude-cli:// protocol handler registration with the OS
     */
    disableDeepLinkRegistration?: "disable";
    /**
     * Enable voice mode (hold-to-talk dictation)
     */
    voiceEnabled?: boolean;
    /**
     * Default transcript view: chat (SendUserMessage checkpoints only) or transcript (full)
     */
    defaultView?: "chat" | "transcript";
    [k: string]: unknown;
}

/**
 * `T` without the keys `K`. Unlike `Omit`, it keeps an index signature next to
 * the known keys: `Omit` maps over `keyof T`, which an index signature
 * collapses to `string`, so every known key would be lost.
 */
type Without<T, K extends PropertyKey> = {
    [P in keyof T as P extends K ? never : P]: T[P];
};
type Permissions = NonNullable<ClaudeCodeSettingsJson["permissions"]>;
/** Claude Code's `permissions`, minus the mode Sandcastle sets. */
interface ClaudeCodePermissionsConfig extends Without<Permissions, "defaultMode"> {
    /** Set with `claudeCode()`'s `permissionMode` option instead. */
    readonly defaultMode?: never;
}
/**
 * Claude Code configuration: any key of Claude Code's `settings.json`, as an object.
 *
 * @see {@link https://www.aihero.dev/sandcastle/agent-provider-api#claudecodeconfig}
 */
interface ClaudeCodeConfig extends Without<ClaudeCodeSettingsJson, "model" | "effortLevel" | "env" | "permissions"> {
    /** Set with `claudeCode(model)` instead. */
    readonly model?: never;
    /** Set with `claudeCode()`'s `effort` option instead. */
    readonly effortLevel?: never;
    /** Set with `claudeCode()`'s `env` option instead. */
    readonly env?: never;
    /**
     * Permission rules and settings. `defaultMode` is set with `claudeCode()`'s
     * `permissionMode` option instead.
     */
    readonly permissions?: ClaudeCodePermissionsConfig;
}

/**
 * Log level
 */
type LogLevel = "DEBUG" | "INFO" | "WARN" | "ERROR";
/**
 * Server configuration for opencode serve and web commands
 */
type ServerConfig = {
    port?: number;
    hostname?: string;
    mdns?: boolean;
    mdnsDomain?: string;
    cors?: Array<string>;
};
type PermissionActionConfig = "ask" | "allow" | "deny";
type PermissionObjectConfig = {
    [key: string]: PermissionActionConfig;
};
type PermissionRuleConfig = PermissionActionConfig | PermissionObjectConfig;
type PermissionConfig = PermissionActionConfig | {
    read?: PermissionRuleConfig;
    edit?: PermissionRuleConfig;
    glob?: PermissionRuleConfig;
    grep?: PermissionRuleConfig;
    list?: PermissionRuleConfig;
    bash?: PermissionRuleConfig;
    task?: PermissionRuleConfig;
    external_directory?: PermissionRuleConfig;
    todowrite?: PermissionActionConfig;
    question?: PermissionActionConfig;
    webfetch?: PermissionActionConfig;
    websearch?: PermissionActionConfig;
    lsp?: PermissionRuleConfig;
    doom_loop?: PermissionActionConfig;
    skill?: PermissionRuleConfig;
    [key: string]: PermissionRuleConfig | PermissionActionConfig | undefined;
};
type AgentConfig = {
    model?: string;
    variant?: string;
    temperature?: number;
    top_p?: number;
    prompt?: string;
    tools?: {
        [key: string]: boolean;
    };
    disable?: boolean;
    description?: string;
    mode?: "subagent" | "primary" | "all";
    hidden?: boolean;
    options?: {
        [key: string]: unknown;
    };
    /**
     * Hex color code (e.g., #FF5733) or theme color (e.g., primary)
     */
    color?: string | "primary" | "secondary" | "accent" | "success" | "warning" | "error" | "info";
    steps?: number;
    maxSteps?: number;
    permission?: PermissionConfig;
    [key: string]: unknown | string | number | {
        [key: string]: boolean;
    } | boolean | "subagent" | "primary" | "all" | {
        [key: string]: unknown;
    } | string | "primary" | "secondary" | "accent" | "success" | "warning" | "error" | "info" | number | PermissionConfig | undefined;
};
type ProviderConfig = {
    api?: string;
    name?: string;
    env?: Array<string>;
    id?: string;
    npm?: string;
    whitelist?: Array<string>;
    blacklist?: Array<string>;
    options?: {
        apiKey?: string;
        baseURL?: string;
        enterpriseUrl?: string;
        setCacheKey?: boolean;
        /**
         * Timeout in milliseconds for full requests to this provider. Set to false to disable timeout.
         */
        timeout?: number | false;
        /**
         * Timeout in milliseconds to wait for response headers (default: 300000). Set to false to disable timeout.
         */
        headerTimeout?: number | false;
        /**
         * Timeout in milliseconds between streamed SSE chunks for this provider (default: 300000). If no chunk arrives within this window, the request is aborted. Set to false to disable timeout.
         */
        chunkTimeout?: number | false;
        [key: string]: unknown | string | boolean | number | false | number | false | number | false | undefined;
    };
    models?: {
        [key: string]: {
            id?: string;
            name?: string;
            family?: string;
            release_date?: string;
            attachment?: boolean;
            reasoning?: boolean;
            /**
             * Reasoning controls the model accepts, used to build its variants
             */
            reasoning_options?: Array<{
                type: "effort";
                values: Array<string>;
            } | {
                type: "toggle";
            } | {
                type: "budget_tokens";
                min?: number;
                max?: number;
            }>;
            temperature?: boolean;
            tool_call?: boolean;
            interleaved?: boolean | "reasoning" | "reasoning_content" | "reasoning_text" | string | {
                field: "reasoning" | "reasoning_content" | "reasoning_text" | string;
            };
            cost?: {
                input: number;
                output: number;
                cache_read?: number;
                cache_write?: number;
                context_over_200k?: {
                    input: number;
                    output: number;
                    cache_read?: number;
                    cache_write?: number;
                };
            };
            limit?: {
                context: number;
                input?: number;
                output: number;
            };
            modalities?: {
                input?: Array<"text" | "audio" | "image" | "video" | "pdf">;
                output?: Array<"text" | "audio" | "image" | "video" | "pdf">;
            };
            experimental?: boolean;
            status?: "alpha" | "beta" | "deprecated" | "active";
            provider?: {
                npm?: string;
                api?: string;
            };
            options?: {
                [key: string]: unknown;
            };
            headers?: {
                [key: string]: string;
            };
            /**
             * Variant-specific configuration
             */
            variants?: {
                [key: string]: {
                    disabled?: boolean;
                    [key: string]: unknown | boolean | undefined;
                };
            };
        };
    };
};
type McpLocalConfig = {
    /**
     * Type of MCP server connection
     */
    type: "local";
    /**
     * Command and arguments to run the MCP server
     */
    command: Array<string>;
    cwd?: string;
    environment?: {
        [key: string]: string;
    };
    enabled?: boolean;
    timeout?: number;
};
type McpOAuthConfig = {
    clientId?: string;
    clientSecret?: string;
    scope?: string;
    callbackPort?: number;
    redirectUri?: string;
};
type McpRemoteConfig = {
    /**
     * Type of MCP server connection
     */
    type: "remote";
    /**
     * URL of the remote MCP server
     */
    url: string;
    enabled?: boolean;
    headers?: {
        [key: string]: string;
    };
    /**
     * OAuth authentication configuration for the MCP server. Set to false to disable OAuth auto-detection.
     */
    oauth?: McpOAuthConfig | false;
    timeout?: number;
};
/**
 * @deprecated Always uses stretch layout.
 */
type LayoutConfig = "auto" | "stretch";
type ImageAttachmentConfig = {
    auto_resize?: boolean;
    max_width?: number;
    max_height?: number;
    max_base64_bytes?: number;
};
type AttachmentConfig = {
    image?: ImageAttachmentConfig;
};
/** Every key of OpenCode's `opencode.json`, as an object. Generated from the `v2` `Config` type of a pinned `@opencode-ai/sdk`, the same schema `opencode.ai/config.json` serves. Strict at the top level, so an unknown key there is a type error. The public `OpenCodeConfig` (`src/openCodeConfig.ts`) is this minus the keys Sandcastle sets itself. */
type OpenCodeConfigJson = {
    $schema?: string;
    shell?: string;
    logLevel?: LogLevel;
    server?: ServerConfig;
    command?: {
        [key: string]: {
            template: string;
            description?: string;
            agent?: string;
            model?: string;
            variant?: string;
            subtask?: boolean;
        };
    };
    skills?: {
        paths?: Array<string>;
        urls?: Array<string>;
    };
    references?: {
        [key: string]: string | ConfigV2ReferenceGit | ConfigV2ReferenceLocal;
    };
    reference?: {
        [key: string]: string | ConfigV2ReferenceGit | ConfigV2ReferenceLocal;
    };
    watcher?: {
        ignore?: Array<string>;
    };
    snapshot?: boolean;
    plugin?: Array<string | [
        string,
        {
            [key: string]: unknown;
        }
    ]>;
    share?: "manual" | "auto" | "disabled";
    autoshare?: boolean;
    /**
     * Check for new versions and show an update notice. Updates are never installed automatically; run /update or `opencode upgrade`. Set to false to disable update checks. true and 'notify' behave the same
     */
    autoupdate?: boolean | "notify";
    disabled_providers?: Array<string>;
    enabled_providers?: Array<string>;
    model?: string;
    small_model?: string;
    default_agent?: string;
    subagent_depth?: number;
    username?: string;
    mode?: {
        build?: AgentConfig;
        plan?: AgentConfig;
        [key: string]: AgentConfig | undefined;
    };
    agent?: {
        plan?: AgentConfig;
        build?: AgentConfig;
        general?: AgentConfig;
        explore?: AgentConfig;
        title?: AgentConfig;
        summary?: AgentConfig;
        compaction?: AgentConfig;
        [key: string]: AgentConfig | undefined;
    };
    provider?: {
        [key: string]: ProviderConfig;
    };
    mcp?: {
        [key: string]: McpLocalConfig | McpRemoteConfig | {
            enabled: boolean;
        };
    };
    /**
     * Enable or configure formatters. Omit or set to false to disable, true to enable built-ins, or an object to enable built-ins with overrides.
     */
    formatter?: boolean | {
        [key: string]: {
            disabled?: boolean;
            command?: Array<string>;
            environment?: {
                [key: string]: string;
            };
            extensions?: Array<string>;
        };
    };
    /**
     * Enable or configure LSP servers. Omit or set to false to disable, true to enable built-ins, or an object to enable built-ins with overrides.
     */
    lsp?: boolean | {
        [key: string]: {
            disabled: true;
        } | {
            command: Array<string>;
            extensions?: Array<string>;
            disabled?: boolean;
            env?: {
                [key: string]: string;
            };
            initialization?: {
                [key: string]: unknown;
            };
        };
    };
    instructions?: Array<string>;
    layout?: LayoutConfig;
    permission?: PermissionConfig;
    tools?: {
        [key: string]: boolean;
    };
    attachment?: AttachmentConfig;
    enterprise?: {
        url?: string;
    };
    tool_output?: {
        max_lines?: number;
        max_bytes?: number;
    };
    compaction?: {
        auto?: boolean;
        prune?: boolean;
        tail_turns?: number;
        preserve_recent_tokens?: number;
        reserved?: number;
    };
    experimental?: {
        disable_paste_summary?: boolean;
        batch_tool?: boolean;
        openTelemetry?: boolean;
        primary_tools?: Array<string>;
        continue_loop_on_deny?: boolean;
        mcp_timeout?: number;
        policies?: Array<ConfigV2ExperimentalPolicy>;
    };
};
type ConfigV2ReferenceGit = {
    repository: string;
    branch?: string;
    description?: string;
    hidden?: boolean;
};
type ConfigV2ReferenceLocal = {
    path: string;
    description?: string;
    hidden?: boolean;
};
type PolicyEffect = "allow" | "deny";
type ConfigV2ExperimentalPolicy = {
    action: "provider.use";
    effect: PolicyEffect;
    resource: string;
};

/**
 * The top-level OpenCode config keys Sandcastle sets itself, and the option
 * that sets each: the model, through `opencode(model)`, and the agent the run
 * uses, through `agent`.
 */
declare const OPENCODE_OWNED_KEYS: {
    readonly model: "`opencode(model)`";
    readonly default_agent: "the `agent` option";
};
type OpenCodeOwnedConfigKey = keyof typeof OPENCODE_OWNED_KEYS;
/**
 * OpenCode configuration: any key of OpenCode's `opencode.json`, as an object.
 *
 * @see {@link https://www.aihero.dev/sandcastle/agent-provider-api#opencodeconfig}
 */
type OpenCodeConfig = Omit<OpenCodeConfigJson, OpenCodeOwnedConfigKey>;

type ParsedStreamEvent = {
    type: "text";
    text: string;
}
/**
 * The input side of ONE model call (cache included), emitted once per call.
 * The Orchestrator keeps the last one per iteration; see ContextWindow.
 */
 | {
    type: "context_window";
    contextWindow: ContextWindow;
} | {
    type: "result";
    result: string;
} | {
    type: "tool_call";
    name: string;
    args: string;
} | {
    type: "session_id";
    sessionId: string;
}
/**
 * A session id that isn't a plain file name. Sandcastle won't name host
 * files after it, so a run that captures sessions fails on it.
 */
 | {
    type: "unusable_session_id";
    sessionId: string;
} | {
    type: "usage";
    usage: IterationUsage;
}
/**
 * The agent reported a failure in its own stream (an API rejection, a
 * failed turn). Some agents exit 0 after one, so the Orchestrator fails the
 * run on it whatever the exit code.
 */
 | {
    type: "error";
    message: string;
}
/**
 * The agent stopped at a limit it was given (Claude Code's `--max-turns`
 * or `--max-budget-usd`). It exits non-zero, but the Orchestrator ends the
 * iteration as one that output no completion signal, and the run goes on.
 */
 | {
    type: "limit_stop";
    reason: LimitStopReason;
    message: string;
}
/**
 * The agent's own words on a failure that is not authoritative on its own
 * (Claude Code prints one for a turn that is interrupted and carries on).
 * Used only to explain a non-zero exit.
 */
 | {
    type: "failure_detail";
    message: string;
};
/** A limit an agent stopped at, as reported in `IterationResult.stopReason`. */
type LimitStopReason = "max-turns" | "max-budget";
/**
 * What Sandcastle passes to an agent provider's `buildPrintCommand()` for one iteration.
 *
 * @see {@link https://www.aihero.dev/sandcastle/agent-provider-api#agentcommandoptions}
 */
interface AgentCommandOptions {
    readonly prompt: string;
    readonly dangerouslySkipPermissions: boolean;
    /** When set, the agent should resume the given session ID instead of starting fresh. */
    readonly resumeSession?: string;
    /** When true alongside `resumeSession`, the agent forks the session instead of continuing it. */
    readonly forkSession?: boolean;
    /**
     * The sandbox the command runs in, when Sandcastle has called the
     * provider's `prepareSandbox` for it: what a provider learned there applies.
     */
    readonly sandbox?: BindMountSandboxHandle;
}
/**
 * The shell command that runs the agent for one iteration, and the text piped to its stdin.
 *
 * @see {@link https://www.aihero.dev/sandcastle/agent-provider-api#printcommand}
 */
interface PrintCommand {
    readonly command: string;
    readonly stdin?: string;
}
/**
 * The token usage of an iteration's last model call, read from its agent session.
 *
 * @see {@link https://www.aihero.dev/sandcastle/run#iterationusage}
 */
interface IterationUsage {
    readonly inputTokens: number;
    readonly cacheCreationInputTokens: number;
    readonly cacheReadInputTokens: number;
    readonly outputTokens: number;
}
interface AgentSessionStorage {
    /** Transfer a session JSONL from the sandbox into the host store. */
    captureToHost(args: {
        hostCwd: string;
        sandboxCwd: string;
        sessionId: string;
        handle: BindMountSandboxHandle;
    }): Promise<void>;
    /** Transfer a session JSONL from the host store into the sandbox. */
    resumeIntoSandbox(args: {
        hostCwd: string;
        sandboxCwd: string;
        sessionId: string;
        handle: BindMountSandboxHandle;
    }): Promise<void>;
    /** Read a captured session JSONL from the host store. Returns undefined when absent. */
    readHostSession(cwd: string, sessionId: string): Promise<string | undefined>;
    /** Whether a session with the given id exists in the host store keyed on cwd. */
    existsOnHost(cwd: string, sessionId: string): Promise<boolean>;
    /** Absolute host path where a session would be stored (for not-found error messages). */
    hostSessionFilePath(cwd: string, sessionId: string): string | undefined;
    /**
     * Locate a session on the host by its unique id, independent of cwd encoding.
     * Used by the no-sandbox resume precheck, where the agent runs on the host and
     * writes the session in place under a cwd-derived directory Sandcastle cannot
     * reliably reconstruct. Returns the located path (or `undefined`) plus the
     * directory that was searched (for not-found errors).
     */
    findByIdOnHost(sessionId: string): Promise<HostSessionLookup>;
    /**
     * `false` when the agent's CLI can resume a session but has no native fork:
     * `.fork()` then throws `ForkNotSupportedError` before any sandbox starts.
     * Omitted means the agent forks.
     */
    readonly canFork?: boolean;
}
/**
 * What every agent provider factory returns, for the `agent` option of `run()`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/agent-provider-api#agentprovider}
 */
interface AgentProvider {
    readonly name: string;
    /** Environment variables injected by this agent provider. */
    readonly env: Record<string, string>;
    /** When true, session capture is enabled for this provider. */
    readonly captureSessions: boolean;
    /** Provider-owned storage and transfer behavior for resumable agent sessions. */
    readonly sessionStorage?: AgentSessionStorage;
    /**
     * Asks the sandbox's own agent CLI what the print command depends on,
     * before an iteration builds one. Sandcastle calls it with a sandbox's
     * handle before each iteration that runs there, and passes that handle to
     * `buildPrintCommand` as `sandbox`. A provider remembers what it found for
     * a sandbox, so its later calls resolve at once. It never rejects.
     */
    readonly prepareSandbox?: (handle: BindMountSandboxHandle) => Promise<void>;
    buildPrintCommand(options: AgentCommandOptions): PrintCommand;
    buildInteractiveArgs?(options: AgentCommandOptions): string[];
    parseStreamLine(line: string): ParsedStreamEvent[];
    /** Parse token usage from the captured session JSONL content. Only implemented by Claude Code. */
    parseSessionUsage?(content: string): IterationUsage | undefined;
    /** Parse the last model call's context window from the captured session JSONL. */
    parseSessionContextWindow?(content: string): ContextWindow | undefined;
}
/**
 * Options for `pi()`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/agent-provider-api#pioptions}
 */
interface PiOptions {
    /** Reasoning effort level, passed as Pi's `--thinking` flag. */
    readonly thinking?: "off" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max";
    /** More arguments for the print command, for flags Sandcastle has no option for. */
    readonly extraArgs?: readonly string[] | (() => readonly string[]);
    /** Environment variables injected by this agent provider. */
    readonly env?: Record<string, string>;
    /** When false, session capture is disabled. Default: true. */
    readonly captureSessions?: boolean;
    /** Override pi session directories for tests or non-standard installs. */
    readonly sessionStorage?: {
        readonly hostSessionsDir?: string;
        readonly sandboxSessionsDir?: string;
    };
}
/**
 * The agent provider for Pi, running the given model.
 *
 * @see {@link https://www.aihero.dev/sandcastle/agent-provider-api#pi}
 */
declare const pi: (model: string, options?: PiOptions) => AgentProvider & {
    readonly sessionStorage: AgentSessionStorage;
};
/**
 * Options for `codex()`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/agent-provider-api#codexoptions}
 */
interface CodexOptions {
    readonly effort?: "low" | "medium" | "high" | "xhigh" | "max";
    /** Environment variables injected by this agent provider. */
    readonly env?: Record<string, string>;
    /** When false, session capture is disabled. Default: true. */
    readonly captureSessions?: boolean;
    /** Override Codex session directories for tests or non-standard installs. */
    readonly sessionStorage?: {
        readonly hostSessionsDir?: string;
        readonly sandboxSessionsDir?: string;
    };
    /** Codex's `approvals_reviewer` config; `"auto_review"` has Codex's reviewer agent judge each approval request. */
    readonly approvalsReviewer?: "user" | "auto_review";
    /** Codex configuration, passed as `-c` overrides. */
    readonly config?: CodexConfig;
    /** More arguments for the print command, for flags Sandcastle has no option for. */
    readonly extraArgs?: readonly string[] | (() => readonly string[]);
}
/**
 * The agent provider for Codex, running the given model.
 *
 * @see {@link https://www.aihero.dev/sandcastle/agent-provider-api#codex}
 */
declare const codex: (model: string, options?: CodexOptions) => AgentProvider & {
    readonly sessionStorage: AgentSessionStorage;
};
/**
 * Options for `cursor()`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/agent-provider-api#cursoroptions}
 */
interface CursorOptions {
    /** More arguments for the print command, for flags Sandcastle has no option for. */
    readonly extraArgs?: readonly string[] | (() => readonly string[]);
    /** Environment variables injected by this agent provider. */
    readonly env?: Record<string, string>;
    /** When false, session capture is disabled. Default: true. */
    readonly captureSessions?: boolean;
    /** Override Cursor `chats` directories for tests or non-standard installs. */
    readonly sessionStorage?: {
        readonly hostChatsDir?: string;
        readonly sandboxChatsDir?: string;
    };
}
/**
 * The agent provider for Cursor, running the given model.
 *
 * @see {@link https://www.aihero.dev/sandcastle/agent-provider-api#cursor}
 */
declare const cursor: (model: string, options?: CursorOptions) => AgentProvider & {
    readonly sessionStorage: AgentSessionStorage;
};
/**
 * Options for `opencode()`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/agent-provider-api#opencodeoptions}
 */
interface OpenCodeOptions {
    /** More arguments for the print command, for flags Sandcastle has no option for. */
    readonly extraArgs?: readonly string[] | (() => readonly string[]);
    /** Provider-specific reasoning effort variant (e.g. "high", "max", "low", "minimal"). */
    readonly variant?: string;
    /** The mode OpenCode runs in (OpenCode calls it an agent), passed as OpenCode's `--agent` flag. */
    readonly agent?: string;
    /** OpenCode configuration, passed in the `OPENCODE_CONFIG_CONTENT` environment variable. */
    readonly config?: OpenCodeConfig;
    /** Environment variables injected by this agent provider. */
    readonly env?: Record<string, string>;
    /** When false, session capture is disabled. Default: true. */
    readonly captureSessions?: boolean;
    /** Override where session exports live, for tests or non-standard installs. */
    readonly sessionStorage?: {
        readonly hostSessionsDir?: string;
        readonly sandboxExportDir?: string;
    };
}
/**
 * The agent provider for OpenCode, running the given model.
 *
 * @see {@link https://www.aihero.dev/sandcastle/agent-provider-api#opencode}
 */
declare const opencode: (model: string, options?: OpenCodeOptions) => AgentProvider & {
    readonly sessionStorage: AgentSessionStorage;
};
/**
 * Options for `copilot()`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/agent-provider-api#copilotoptions}
 */
interface CopilotOptions {
    /** More arguments for the print command, for flags Sandcastle has no option for. */
    readonly extraArgs?: readonly string[] | (() => readonly string[]);
    /** Reasoning effort level, passed as Copilot's `--reasoning-effort` flag. */
    readonly effort?: "none" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max";
    /** Environment variables injected by this agent provider. */
    readonly env?: Record<string, string>;
    /** When false, session capture is disabled. Default: true. */
    readonly captureSessions?: boolean;
    /** Override Copilot `session-state` directories for tests or non-standard installs. */
    readonly sessionStorage?: {
        readonly hostSessionsDir?: string;
        readonly sandboxSessionsDir?: string;
    };
}
/**
 * The agent provider for the GitHub Copilot CLI, running the given model.
 *
 * @see {@link https://www.aihero.dev/sandcastle/agent-provider-api#copilot}
 */
declare const copilot: (model: string, options?: CopilotOptions) => AgentProvider & {
    readonly sessionStorage: AgentSessionStorage;
};
/**
 * Options for `vibe()`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/agent-provider-api#vibeoptions}
 */
interface VibeOptions {
    /** More arguments for the print command, for flags Sandcastle has no option for. */
    readonly extraArgs?: readonly string[] | (() => readonly string[]);
    /** Thinking level for a new session, passed as Vibe's `--thinking` flag. */
    readonly thinking?: "off" | "low" | "medium" | "high" | "xhigh" | "max";
    /** Environment variables injected by this agent provider. */
    readonly env?: Record<string, string>;
    /** When false, session capture is disabled. Default: true. */
    readonly captureSessions?: boolean;
    /** Override where sessions live, for tests or non-standard installs. */
    readonly sessionStorage?: {
        readonly hostSessionsDir?: string;
        readonly sandboxSessionsDir?: string;
    };
}
/**
 * The agent provider for Mistral Vibe, running the given model.
 *
 * @see {@link https://www.aihero.dev/sandcastle/agent-provider-api#vibe}
 */
declare const vibe: (model: string, options?: VibeOptions) => AgentProvider & {
    readonly sessionStorage: AgentSessionStorage;
};
/**
 * Options for `claudeCode()`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/agent-provider-api#claudecodeoptions}
 */
interface ClaudeCodeOptions {
    readonly effort?: "low" | "medium" | "high" | "xhigh" | "max";
    /** Environment variables injected by this agent provider. */
    readonly env?: Record<string, string>;
    /** When false, session capture is disabled. Default: true. */
    readonly captureSessions?: boolean;
    /** Override Claude session directories for tests or non-standard installs. */
    readonly sessionStorage?: {
        readonly hostProjectsDir?: string;
        readonly sandboxProjectsDir?: string;
    };
    /** Passed as Claude Code's `--permission-mode` flag, in place of `--dangerously-skip-permissions`. */
    readonly permissionMode?: "default" | "acceptEdits" | "plan" | "auto" | "dontAsk" | "bypassPermissions" | "manual";
    /** Passed as Claude Code's `--max-budget-usd`, a spend cap in US dollars for each print command. */
    readonly maxBudgetUsd?: number;
    /** Passed as Claude Code's `--max-turns`, a cap on agentic turns for each print command. */
    readonly maxTurns?: number;
    /** Claude Code configuration, passed as one `--settings` flag. */
    readonly config?: ClaudeCodeConfig;
    /** More arguments for the print command, for flags Sandcastle has no option for. */
    readonly extraArgs?: readonly string[] | (() => readonly string[]);
}
/**
 * The agent provider for Claude Code, running the given model.
 *
 * @see {@link https://www.aihero.dev/sandcastle/agent-provider-api#claudecode}
 */
declare const claudeCode: (model: string, options?: ClaudeCodeOptions) => AgentProvider & {
    readonly sessionStorage: AgentSessionStorage;
};

/**
 * One event in the agent's output stream: a text chunk, a tool call or a raw output line.
 *
 * @see {@link https://www.aihero.dev/sandcastle/option-types#agentstreamevent}
 */
type AgentStreamEvent = {
    readonly type: "text";
    readonly message: string;
    readonly iteration: number;
    readonly timestamp: Date;
} | {
    readonly type: "toolCall";
    readonly name: string;
    readonly formattedArgs: string;
    readonly iteration: number;
    readonly timestamp: Date;
} | {
    readonly type: "raw";
    readonly line: string;
    readonly iteration: number;
    readonly timestamp: Date;
};

/**
 * The host hooks and sandbox hooks of a run, each a shell command.
 *
 * @see {@link https://www.aihero.dev/sandcastle/option-types#sandboxhooks}
 */
interface SandboxHooks {
    readonly host?: {
        readonly onWorktreeReady?: readonly {
            readonly command: string;
            readonly timeoutMs?: number;
        }[];
        readonly onSandboxReady?: readonly {
            readonly command: string;
            readonly timeoutMs?: number;
        }[];
    };
    readonly sandbox?: {
        readonly onSandboxReady?: readonly {
            readonly command: string;
            readonly sudo?: boolean;
            readonly timeoutMs?: number;
        }[];
    };
}

/**
 * One iteration of a run: its agent session, token usage and context window.
 *
 * @see {@link https://www.aihero.dev/sandcastle/run#iterationresult}
 */
interface IterationResult {
    /** The id of the iteration's agent session, or undefined when the agent provider reports none. */
    readonly sessionId?: string;
    /** The host path of the captured session file, or undefined when capture is off. */
    readonly sessionFilePath?: string;
    /** The token counts of the session's last assistant message, or undefined when they can't be read. */
    readonly usage?: IterationUsage;
    /** How full the context window got, or undefined when the agent reports no per-call figure. */
    readonly contextWindow?: ContextWindow;
    /** Why the iteration ended: the completion signal, a limit the agent stopped at, or the agent exiting on its own. */
    readonly stopReason: "completion-signal" | "max-turns" | "max-budget" | "exited";
}

/**
 * The prompt arguments that replace a prompt template's `{{KEY}}` placeholders.
 *
 * @see {@link https://www.aihero.dev/sandcastle/option-types#promptargs}
 */
type PromptArgs = Record<string, string | number | boolean>;

/**
 * What `Output.object()` returns.
 *
 * @see {@link https://www.aihero.dev/sandcastle/structured-output-api#outputobjectdefinition}
 */
interface OutputObjectDefinition<T> {
    readonly _tag: "object";
    readonly tag: string;
    readonly schema: StandardSchemaV1<unknown, T>;
    /** How many times to retry a failed extraction after the first attempt, `0` by default. */
    readonly maxRetries?: number;
}
/**
 * What `Output.string()` returns.
 *
 * @see {@link https://www.aihero.dev/sandcastle/structured-output-api#outputstringdefinition}
 */
interface OutputStringDefinition {
    readonly _tag: "string";
    readonly tag: string;
    /** How many times to retry a failed extraction after the first attempt, `0` by default. */
    readonly maxRetries?: number;
}
/**
 * Either kind of output definition, as the `output` option of `run()` takes it.
 *
 * @see {@link https://www.aihero.dev/sandcastle/structured-output-api#outputdefinition}
 */
type OutputDefinition = OutputObjectDefinition<unknown> | OutputStringDefinition;
/**
 * Declares the structured output a run extracts from the agent's stdout.
 *
 * @see {@link https://www.aihero.dev/sandcastle/structured-output-api#output}
 */
declare const Output: {
    /** Declare structured output parsed as JSON from an XML tag in the agent's stdout and validated against a schema. */
    readonly object: <Schema extends StandardSchemaV1>(opts: {
        tag: string;
        schema: Schema;
        maxRetries?: number;
    }) => OutputObjectDefinition<StandardSchemaV1.InferOutput<Schema>>;
    /** Declare structured output read as trimmed text from an XML tag in the agent's stdout. */
    readonly string: (opts: {
        tag: string;
        maxRetries?: number;
    }) => OutputStringDefinition;
};
interface StructuredOutputErrorOptions {
    readonly tag: string;
    readonly rawMatched: string | undefined;
    readonly cause?: unknown;
    readonly commits: {
        sha: string;
    }[];
    readonly branch: string;
    readonly preservedWorktreePath?: string;
    readonly sessionId?: string;
    readonly sessionFilePath?: string;
}
/**
 * Thrown by `run()` when structured output extraction or validation fails.
 *
 * @see {@link https://www.aihero.dev/sandcastle/structured-output-api#structuredoutputerror}
 */
declare class StructuredOutputError extends Error {
    readonly tag: string;
    readonly rawMatched: string | undefined;
    readonly cause: unknown;
    readonly commits: {
        sha: string;
    }[];
    readonly branch: string;
    readonly preservedWorktreePath?: string;
    /** Session ID of the iteration that produced the bad output, when available. */
    readonly sessionId?: string;
    /** Host path to the captured session JSONL, when the session was captured. */
    readonly sessionFilePath?: string;
    constructor(message: string, options: StructuredOutputErrorOptions);
}

/**
 * Where a run's progress and the agent's output go: a run log file, or the terminal.
 *
 * @see {@link https://www.aihero.dev/sandcastle/run#loggingoption}
 */
type LoggingOption = 
/** Write progress and agent output to a log file at the given path (log-to-file mode). */
{
    readonly type: "file";
    readonly path: string;
    /** Receives each agent stream event as well as the run log. */
    readonly onAgentStreamEvent?: (event: AgentStreamEvent) => void;
    /** Also writes every raw output line of the agent to the run log, `false` by default. */
    readonly verbose?: boolean;
}
/** Render progress and agent output as an interactive UI in the terminal (terminal mode). */
 | {
    readonly type: "stdout";
    /** Also writes every raw output line of the agent to stdout, `false` by default. */
    readonly verbose?: boolean;
};
/**
 * Timeouts in milliseconds for the built-in steps of a run.
 *
 * @see {@link https://www.aihero.dev/sandcastle/run#timeouts}
 */
interface Timeouts {
    /** Timeout (ms) for creating the worktree, 30_000 by default. */
    readonly worktreeCreationMs?: number;
    /** Timeout (ms) for copying the `copyToWorktree` paths into the worktree, 60_000 by default. */
    readonly copyToWorktreeMs?: number;
    /** Timeout (ms) for each git setup command in the sandbox, 10_000 by default. */
    readonly gitSetupMs?: number;
    /** Timeout (ms) for collecting the commits the agent made, 30_000 by default. */
    readonly commitCollectionMs?: number;
    /** Timeout (ms) for merging under the merge-to-head branch strategy, 30_000 by default. */
    readonly mergeToHostMs?: number;
    /** Timeout (ms) for each shell expression of a prompt template, 30_000 by default. */
    readonly promptExpansionMs?: number;
}
/**
 * The options of `run()`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/run#runoptions}
 */
interface RunOptions<A extends AgentProvider = AgentProvider> {
    /** The agent provider, such as `claudeCode("opus")`. */
    readonly agent: A;
    /** The sandbox provider, such as `docker()`. */
    readonly sandbox: SandboxProvider;
    /** The host repo directory, `process.cwd()` by default. */
    readonly cwd?: string;
    /** An inline prompt; set this or `promptFile`. */
    readonly prompt?: string;
    /** The path of a prompt template, resolved against `process.cwd()`; set this or `prompt`. */
    readonly promptFile?: string;
    /** The most iterations the run takes, 1 by default. */
    readonly maxIterations?: number;
    /** Lifecycle hooks grouped by execution location (host or sandbox). */
    readonly hooks?: SandboxHooks;
    /** The prompt arguments that fill the prompt template's `{{KEY}}` placeholders. */
    readonly promptArgs?: PromptArgs;
    /** Where progress goes, log-to-file mode under `.sandcastle/logs/` by default. */
    readonly logging?: LoggingOption;
    /** The completion signal, or signals, that stop the loop, `"<promise>COMPLETE</promise>"` by default. */
    readonly completionSignal?: string | string[];
    /** How long, in seconds, the agent may produce no output before the run fails, 600 by default. */
    readonly idleTimeoutSeconds?: number;
    /** How long, in seconds, the agent may produce no output after the completion signal before the iteration ends, 60 by default. */
    readonly completionTimeoutSeconds?: number;
    /** A display name, shown as a prefix in the run log. */
    readonly name?: string;
    /** Host paths, relative to the repo, to copy into the worktree before the sandbox starts. */
    readonly copyToWorktree?: string[];
    /** The branch strategy, whose default depends on the sandbox provider's kind. */
    readonly branchStrategy?: BranchStrategy;
    /** The id of an agent session to resume in the first iteration. */
    readonly resumeSession?: string;
    /** An `AbortSignal` that cancels the run. */
    readonly signal?: AbortSignal;
    /** Timeouts for the built-in steps of the run. */
    readonly timeouts?: Timeouts;
    /** The structured output to read from the agent's output, `Output.object()` or `Output.string()`. */
    readonly output?: OutputDefinition;
}

type ResumeRunResultOptions = Omit<RunOptions, "agent" | "sandbox" | "prompt" | "promptFile" | "resumeSession" | "forkSession" | "maxIterations">;
/**
 * What `run()` resolves with.
 *
 * @see {@link https://www.aihero.dev/sandcastle/run#runresult}
 */
interface RunResult {
    /** Per-iteration results (use `iterations.length` for the count). */
    readonly iterations: IterationResult[];
    /** The matched completion signal string, or undefined if no signal fired before the iteration limit. */
    readonly completionSignal?: string;
    /** Combined stdout output from all agent iterations. */
    readonly stdout: string;
    /** List of commits made by the agent during the run, each identified by its SHA. */
    readonly commits: {
        sha: string;
    }[];
    /** The branch name the agent worked on inside the sandbox. */
    readonly branch: string;
    /** Path to the log file, if logging was drained to a file. */
    readonly logFilePath?: string;
    /** Host path to the preserved worktree, set when the run succeeded but the worktree had uncommitted changes, or git couldn't check it or remove it. */
    readonly preservedWorktreePath?: string;
    /** Runs one more iteration that resumes the last captured agent session. */
    readonly resume?: (prompt: string, options?: ResumeRunResultOptions) => Promise<RunResult>;
    /** Runs one more iteration on a session fork of the last captured agent session. */
    readonly fork?: (prompt: string, options?: ResumeRunResultOptions) => Promise<RunResult>;
}
/**
 * Runs an agent in a sandbox and resolves with its commits and the typed object from `Output.object()`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/run#run}
 */
declare function run<T, A extends AgentProvider>(options: RunOptions<A> & {
    output: OutputObjectDefinition<T>;
}): Promise<RunResult & {
    output: T;
}>;
/**
 * Runs an agent in a sandbox and resolves with its commits and the string from `Output.string()`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/run#run}
 */
declare function run<A extends AgentProvider>(options: RunOptions<A> & {
    output: OutputStringDefinition;
}): Promise<RunResult & {
    output: string;
}>;
/**
 * Runs an agent in a sandbox for up to `maxIterations` iterations and resolves with its commits.
 *
 * @see {@link https://www.aihero.dev/sandcastle/run#run}
 */
declare function run<A extends AgentProvider>(options: RunOptions<A>): Promise<RunResult>;

/**
 * Options for {@link interactive}.
 *
 * @deprecated `interactive()` is unsupported and will be removed in a future
 * minor release.
 */
interface InteractiveOptions {
    /** Agent provider to use (e.g. claudeCode("opus")) */
    readonly agent: AgentProvider;
    /** Sandbox provider (e.g. docker(), noSandbox()). */
    readonly sandbox?: SandboxProvider;
    /** Inline prompt string (mutually exclusive with promptFile). */
    readonly prompt?: string;
    /** Path to a prompt file (mutually exclusive with prompt). */
    readonly promptFile?: string;
    /** Optional name for the interactive session. */
    readonly name?: string;
    /** Branch strategy — controls how the agent's changes relate to branches.
     * Defaults to { type: "head" } for bind-mount providers and { type: "merge-to-head" } for isolated providers. */
    readonly branchStrategy?: BranchStrategy;
    /** Hooks to run during sandbox lifecycle */
    readonly hooks?: SandboxHooks;
    /** Paths relative to the host repo root to copy into the worktree before sandbox start. */
    readonly copyToWorktree?: string[];
    /** Key-value map for {{KEY}} placeholder substitution in prompts */
    readonly promptArgs?: PromptArgs;
    /** Environment variables to inject into the sandbox. */
    readonly env?: Record<string, string>;
    /**
     * Host repo directory to use instead of `process.cwd()`.
     *
     * Relative paths resolve against `process.cwd()`; absolute paths pass
     * through as-is. A {@link CwdError} is thrown if the path does not exist
     * or is not a directory.
     */
    readonly cwd?: string;
    /**
     * An `AbortSignal` that cancels the interactive session when aborted.
     *
     * - If `signal.aborted` is already `true` at entry, `interactive()` rejects
     *   immediately without doing any setup work.
     * - Aborting during an active session kills the agent subprocess.
     * - The rejected promise surfaces `signal.reason` via
     *   `signal.throwIfAborted()` — no Sandcastle-specific wrapping.
     * - The worktree is preserved on disk after abort (error-path behavior).
     */
    readonly signal?: AbortSignal;
    /** Override default timeouts for built-in lifecycle steps. Unset keys keep their defaults. */
    readonly timeouts?: Timeouts;
}
/**
 * Result of {@link interactive} and `wt.interactive()`.
 *
 * @deprecated `interactive()` and `wt.interactive()` are unsupported and will
 * be removed in a future minor release.
 */
interface InteractiveResult {
    /** List of commits made during the interactive session. */
    readonly commits: {
        sha: string;
    }[];
    /** The branch name the agent worked on. */
    readonly branch: string;
    /** Host path to the preserved worktree, if worktree had uncommitted changes. */
    readonly preservedWorktreePath?: string;
    /** Exit code of the interactive process. */
    readonly exitCode: number;
}
/**
 * Launch an interactive agent session inside a sandbox.
 *
 * The user sees the agent's TUI directly. When the session ends,
 * Sandcastle collects commits and handles branch merging, just like run().
 *
 * Full prompt preprocessing pipeline: PromptResolver -> PromptArgumentSubstitution
 * -> PromptPreprocessor (shell expressions inside sandbox).
 *
 * All three branch strategies are supported: head, merge-to-head, branch.
 *
 * @deprecated `interactive()` is unsupported and will be removed in a future
 * minor release.
 */
declare const interactive: (options: InteractiveOptions) => Promise<InteractiveResult>;

/**
 * The options of `createSandbox()` on a worktree of its own.
 *
 * @see {@link https://www.aihero.dev/sandcastle/create-sandbox#createsandboxoptions}
 */
interface CreateSandboxOptions {
    /** The branch the worktree is on. */
    readonly branch: string;
    /** The git ref a new `branch` starts from, `HEAD` by default. */
    readonly baseBranch?: string;
    /** Not set here: `{ type: "head" }` takes `CreateHeadSandboxOptions`. */
    readonly branchStrategy?: undefined;
    /** The sandbox provider, such as `docker()`. */
    readonly sandbox: SandboxProvider;
    /** The host repo directory, `process.cwd()` by default. */
    readonly cwd?: string;
    /** Lifecycle hooks grouped by execution location (host or sandbox). */
    readonly hooks?: SandboxHooks;
    /** Paths relative to the host repo root to copy into the worktree at creation time. */
    readonly copyToWorktree?: string[];
    /** Timeouts for the built-in steps of creating the sandbox. */
    readonly timeouts?: Timeouts;
}
/**
 * The options of `createSandbox()` under the head branch strategy.
 *
 * @see {@link https://www.aihero.dev/sandcastle/create-sandbox#createheadsandboxoptions}
 */
interface CreateHeadSandboxOptions<P extends SandboxProvider = SandboxProvider> {
    /** The head branch strategy: the sandbox works directly in `cwd`. */
    readonly branchStrategy: HeadBranchStrategy;
    /** The sandbox provider, bind-mount or no-sandbox. */
    readonly sandbox: [P] extends [IsolatedSandboxProvider] ? never : P;
    /** The host repo directory the sandbox works in, `process.cwd()` by default. */
    readonly cwd?: string;
    /** Lifecycle hooks grouped by execution location (host or sandbox). */
    readonly hooks?: SandboxHooks;
    /** Timeouts for the built-in steps of creating the sandbox. */
    readonly timeouts?: Timeouts;
    /** Not allowed: the commits land on the branch `cwd` has checked out. */
    readonly branch?: undefined;
    /** Not allowed: no branch is created. */
    readonly baseBranch?: undefined;
    /** Not allowed: there is no worktree to copy into. */
    readonly copyToWorktree?: undefined;
}
/**
 * The options of `SandboxRunResult.resume()` and `.fork()`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/create-sandbox#resumesandboxrunresultoptions}
 */
interface ResumeSandboxRunResultOptions {
    /** Key-value map for {{KEY}} placeholder substitution in prompts. */
    readonly promptArgs?: PromptArgs;
    /** Substring(s) the agent emits to stop the iteration loop early. */
    readonly completionSignal?: string | string[];
    /** Idle timeout in seconds. Default: 600. */
    readonly idleTimeoutSeconds?: number;
    /** How long, in seconds, the agent may produce no output after the completion signal before the iteration ends, 60 by default. */
    readonly completionTimeoutSeconds?: number;
    /** Display name for this run. */
    readonly name?: string;
    /** Logging mode. */
    readonly logging?: LoggingOption;
    /** An `AbortSignal` that cancels the run, leaving the sandbox usable. */
    readonly signal?: AbortSignal;
}
/**
 * The options of `Sandbox.run()`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/create-sandbox#sandboxrunoptions}
 */
interface SandboxRunOptions extends ResumeSandboxRunResultOptions {
    /** Agent provider to use (e.g. claudeCode("opus")). */
    readonly agent: AgentProvider;
    /** Inline prompt string (mutually exclusive with promptFile). */
    readonly prompt?: string;
    /** Path to a prompt file (mutually exclusive with prompt). */
    readonly promptFile?: string;
    /** Maximum iterations to run (default: 1). */
    readonly maxIterations?: number;
    /** The id of an agent session to resume in the first iteration. */
    readonly resumeSession?: string;
}
/**
 * What `Sandbox.run()` resolves with.
 *
 * @see {@link https://www.aihero.dev/sandcastle/create-sandbox#sandboxrunresult}
 */
interface SandboxRunResult {
    /** Per-iteration results (use `iterations.length` for the count). */
    readonly iterations: IterationResult[];
    /** The matched completion signal string, or undefined if none fired. */
    readonly completionSignal?: string;
    /** Combined stdout output from all agent iterations. */
    readonly stdout: string;
    /** List of commits made by the agent during the run. */
    readonly commits: {
        sha: string;
    }[];
    /** Path to the log file, if logging was drained to a file. */
    readonly logFilePath?: string;
    /** Runs one more iteration in this sandbox that resumes the last captured agent session. */
    readonly resume?: (prompt: string, options?: ResumeSandboxRunResultOptions) => Promise<SandboxRunResult>;
    /** Runs one more iteration in this sandbox on a session fork of the last captured agent session. */
    readonly fork?: (prompt: string, options?: ResumeSandboxRunResultOptions) => Promise<SandboxRunResult>;
}
/**
 * Options for {@link Sandbox.interactive}.
 *
 * @deprecated `sandbox.interactive()` is unsupported and will be removed in a
 * future minor release.
 */
interface SandboxInteractiveOptions {
    /** Agent provider to use (e.g. claudeCode("opus")). */
    readonly agent: AgentProvider;
    /** Inline prompt string (mutually exclusive with promptFile). */
    readonly prompt?: string;
    /** Path to a prompt file (mutually exclusive with prompt). */
    readonly promptFile?: string;
    /** Key-value map for {{KEY}} placeholder substitution in prompts. */
    readonly promptArgs?: PromptArgs;
    /** Display name for this interactive session. */
    readonly name?: string;
    /**
     * An `AbortSignal` that cancels the interactive session when aborted.
     *
     * - Pre-aborted signal rejects immediately without setup.
     * - The rejected promise surfaces `signal.reason` verbatim.
     * - The `Sandbox` handle remains usable after abort.
     */
    readonly signal?: AbortSignal;
}
/**
 * Result of {@link Sandbox.interactive}.
 *
 * @deprecated `sandbox.interactive()` is unsupported and will be removed in a
 * future minor release.
 */
interface SandboxInteractiveResult {
    /** List of commits made during the interactive session. */
    readonly commits: {
        sha: string;
    }[];
    /** Exit code of the interactive process. */
    readonly exitCode: number;
}
/**
 * What closing a sandbox or worktree resolves with.
 *
 * @see {@link https://www.aihero.dev/sandcastle/create-sandbox#closeresult}
 */
interface CloseResult {
    /** Host path to the preserved worktree, set when the worktree had uncommitted changes. */
    readonly preservedWorktreePath?: string;
}
/**
 * A reusable sandbox, for several runs.
 *
 * @see {@link https://www.aihero.dev/sandcastle/create-sandbox#sandbox}
 */
interface Sandbox {
    /** The branch the worktree is on; under head, the branch `cwd` had checked out when the sandbox was created. */
    readonly branch: string;
    /** Host path to the worktree; under head, to `cwd`. */
    readonly worktreePath: string;
    /**
     * The provider's id for this sandbox, for a supervisor outside this process
     * (a run registry, a kill step for stuck runs) to address it with the
     * provider's own tools:
     *
     * - `docker()`: the container name: `docker inspect <sandboxId>`,
     *   `docker rm -f <sandboxId>`.
     * - `podman()`: the container name: `podman inspect <sandboxId>`,
     *   `podman rm -f <sandboxId>`.
     * - `vercel()`: the Vercel sandbox's id (its `name` from
     *   `@vercel/sandbox`): pass it to the SDK's `Sandbox.get()`, then call
     *   `stop()`.
     * - `daytona()`: the Daytona sandbox id: `daytona.get(<sandboxId>)`, then
     *   `delete()`, from `@daytona/sdk`.
     * - `modal()`: the Modal sandbox id: `modal.sandboxes.fromId(<sandboxId>)`,
     *   then `terminate()`, from `modal`.
     * - `cloudflare()`: the bridge's sandbox id: `DELETE
     *   /v1/sandboxes/<sandboxId>` on the bridge Worker destroys it.
     * - `sprites()`: the Sprite's name: `client.getSprite(<sandboxId>)`, then
     *   `delete()`, from `@fly/sprites`.
     * - A custom provider: whatever its handle's `sandboxId` is.
     *
     * `undefined` for `noSandbox()` and the native `bwrap()` and `seatbelt()`
     * sandboxes: their sandbox is a child process of this one, with nothing
     * outside it to address.
     */
    readonly sandboxId?: string;
    /** Invoke an agent inside the existing sandbox. */
    run(options: SandboxRunOptions): Promise<SandboxRunResult>;
    /**
     * Launch an interactive agent session inside the existing sandbox.
     *
     * @deprecated `sandbox.interactive()` is unsupported and will be removed in
     * a future minor release.
     */
    interactive(options: SandboxInteractiveOptions): Promise<SandboxInteractiveResult>;
    /** Runs a shell command in the sandbox and resolves with its result, even on a non-zero exit code. */
    exec(command: string, options?: SandboxExecOptions): Promise<ExecResult>;
    /** Tears down the sandbox, and the worktree `createSandbox()` made for it. Never removes `cwd`. */
    close(): Promise<CloseResult>;
    /** Auto teardown via `await using`. */
    [Symbol.asyncDispose](): Promise<void>;
}
/**
 * The options of `Sandbox.exec()`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/create-sandbox#sandboxexecoptions}
 */
interface SandboxExecOptions {
    /** Per-line stdout callback for streaming output. */
    readonly onLine?: (line: string) => void;
    /** Working directory for the command. Defaults to the sandbox repo path. */
    readonly cwd?: string;
    /** Run the whole command as root, when the provider supports it. */
    readonly sudo?: boolean;
    /** Text piped to the command's stdin, which avoids the Linux 128 KB per-argument limit. */
    readonly stdin?: string;
    /** Cancels the command: aborting kills it and everything it started, and rejects with the signal's reason. */
    readonly signal?: AbortSignal;
}
/**
 * Starts a sandbox that several runs can reuse, on a worktree it creates or, under head, on `cwd` itself.
 *
 * @see {@link https://www.aihero.dev/sandcastle/create-sandbox#createsandbox}
 */
declare const createSandbox: <P extends SandboxProvider>(options: CreateSandboxOptions | CreateHeadSandboxOptions<P>) => Promise<Sandbox>;

/**
 * The branch strategies `createWorktree()` accepts: every one but head.
 *
 * @see {@link https://www.aihero.dev/sandcastle/create-worktree#worktreebranchstrategy}
 */
type WorktreeBranchStrategy = MergeToHeadBranchStrategy | NamedBranchStrategy;
/**
 * The options of `createWorktree()`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/create-worktree#createworktreeoptions}
 */
interface CreateWorktreeOptions {
    /** The branch strategy, merge-to-head or a named branch. */
    readonly branchStrategy: WorktreeBranchStrategy;
    /** The host repo directory, `process.cwd()` by default. */
    readonly cwd?: string;
    /** Paths relative to the host repo root to copy into the worktree at creation time. */
    readonly copyToWorktree?: string[];
    /** Lifecycle hooks, of which only `host.onWorktreeReady` runs here. */
    readonly hooks?: SandboxHooks;
    /** Timeouts for the built-in steps of creating the worktree. */
    readonly timeouts?: Timeouts;
}
/**
 * Options for {@link Worktree.interactive}.
 *
 * @deprecated `wt.interactive()` is unsupported and will be removed in a
 * future minor release.
 */
interface WorktreeInteractiveOptions {
    /** Agent provider to use (e.g. claudeCode("opus")) */
    readonly agent: AgentProvider;
    /** Sandbox provider (e.g. docker(), noSandbox()). Defaults to noSandbox(). */
    readonly sandbox?: SandboxProvider;
    /** Inline prompt string (mutually exclusive with promptFile). */
    readonly prompt?: string;
    /** Path to a prompt file (mutually exclusive with prompt). */
    readonly promptFile?: string;
    /** Optional name for the interactive session. */
    readonly name?: string;
    /** Hooks to run during sandbox lifecycle */
    readonly hooks?: SandboxHooks;
    /** Key-value map for {{KEY}} placeholder substitution in prompts */
    readonly promptArgs?: PromptArgs;
    /** Environment variables to inject into the sandbox. */
    readonly env?: Record<string, string>;
    /**
     * An `AbortSignal` that cancels the interactive session when aborted.
     *
     * - If `signal.aborted` is already `true` at entry, rejects immediately.
     * - Aborting during an active session kills the agent subprocess.
     * - The worktree is preserved on disk after abort.
     * - The `Worktree` handle remains usable for subsequent operations.
     * - The rejected promise surfaces `signal.reason` via
     *   `signal.throwIfAborted()` — no Sandcastle-specific wrapping.
     */
    readonly signal?: AbortSignal;
}
/**
 * The options of `Worktree.run()`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/create-worktree#worktreerunoptions}
 */
interface WorktreeRunOptions {
    /** The agent provider, such as `claudeCode("opus")`. */
    readonly agent: AgentProvider;
    /** The sandbox provider, such as `docker()`. */
    readonly sandbox: SandboxProvider;
    /** Inline prompt string (mutually exclusive with promptFile). */
    readonly prompt?: string;
    /** Path to a prompt file (mutually exclusive with prompt). */
    readonly promptFile?: string;
    /** Key-value map for {{KEY}} placeholder substitution in prompts */
    readonly promptArgs?: PromptArgs;
    /** Maximum iterations to run (default: 1). */
    readonly maxIterations?: number;
    /** Substring(s) the agent emits to stop the iteration loop early. */
    readonly completionSignal?: string | string[];
    /** Idle timeout in seconds. Default: 600. */
    readonly idleTimeoutSeconds?: number;
    /** How long, in seconds, the agent may produce no output after the completion signal before the iteration ends, 60 by default. */
    readonly completionTimeoutSeconds?: number;
    /** Optional name for the run. */
    readonly name?: string;
    /** Logging mode. */
    readonly logging?: LoggingOption;
    /** Hooks to run during sandbox lifecycle */
    readonly hooks?: SandboxHooks;
    /** Environment variables to inject into the sandbox. */
    readonly env?: Record<string, string>;
    /** The id of an agent session to resume in the first iteration. */
    readonly resumeSession?: string;
    /** An `AbortSignal` that cancels the run, leaving the worktree on disk and usable. */
    readonly signal?: AbortSignal;
}
/**
 * What `Worktree.run()` resolves with.
 *
 * @see {@link https://www.aihero.dev/sandcastle/create-worktree#worktreerunresult}
 */
interface WorktreeRunResult {
    /** Per-iteration results (use `iterations.length` for the count). */
    readonly iterations: IterationResult[];
    /** The matched completion signal string, or undefined if none fired. */
    readonly completionSignal?: string;
    /** Combined stdout output from all agent iterations. */
    readonly stdout: string;
    /** List of commits made by the agent during the run. */
    readonly commits: {
        sha: string;
    }[];
    /** The branch name the agent worked on. */
    readonly branch: string;
    /** Path to the log file, if logging was drained to a file. */
    readonly logFilePath?: string;
}
/**
 * The options of `Worktree.createSandbox()`.
 *
 * @see {@link https://www.aihero.dev/sandcastle/create-worktree#worktreecreatesandboxoptions}
 */
interface WorktreeCreateSandboxOptions {
    /** The sandbox provider, such as `docker()`. */
    readonly sandbox: SandboxProvider;
    /** Lifecycle hooks grouped by execution location (host or sandbox). */
    readonly hooks?: SandboxHooks;
    /** Paths relative to the host repo root to copy into the worktree at creation time. */
    readonly copyToWorktree?: string[];
    /** Timeouts for the built-in steps of creating the sandbox. */
    readonly timeouts?: Timeouts;
}
/**
 * A worktree on the host that runs and sandboxes can share.
 *
 * @see {@link https://www.aihero.dev/sandcastle/create-worktree#worktree}
 */
interface Worktree {
    /** The branch the worktree is on. */
    readonly branch: string;
    /** The host path of the worktree. */
    readonly worktreePath: string;
    /** Run an AFK agent in this worktree with a required sandbox. */
    run(options: WorktreeRunOptions): Promise<WorktreeRunResult>;
    /**
     * Run an interactive agent session in this worktree.
     *
     * @deprecated `wt.interactive()` is unsupported and will be removed in a
     * future minor release.
     */
    interactive(options: WorktreeInteractiveOptions): Promise<InteractiveResult>;
    /** Creates a reusable sandbox on this worktree. */
    createSandbox(options: WorktreeCreateSandboxOptions): Promise<Sandbox>;
    /** Removes the worktree, unless it has uncommitted changes. */
    close(): Promise<CloseResult>;
    /** Auto cleanup via `await using`. */
    [Symbol.asyncDispose](): Promise<void>;
}
/**
 * Creates a worktree on the host that several runs and sandboxes can share.
 *
 * @see {@link https://www.aihero.dev/sandcastle/create-worktree#createworktree}
 */
declare const createWorktree: (options: CreateWorktreeOptions) => Promise<Worktree>;

interface AgentErrorConstructor {
    new (args: {
        readonly message: string;
        readonly preservedWorktreePath?: string;
        readonly commits?: RunResult["commits"];
        readonly sessionId?: string;
        readonly sessionFilePath?: string;
    }): AgentError;
    readonly prototype: AgentError;
}
/**
 * The agent failed: it exited non-zero, or its stream reported an error.
 *
 * @see {@link https://www.aihero.dev/sandcastle/errors#agenterror}
 */
interface AgentError extends Error {
    readonly _tag: "AgentError";
    readonly message: string;
    /** Host path to the worktree, when Sandcastle kept it after the failure. */
    readonly preservedWorktreePath?: string;
    /** The commits the run made before the agent failed; absent when Sandcastle couldn't read them. */
    readonly commits?: RunResult["commits"];
    /** The id of the failed iteration's agent session, set when Sandcastle captured it to the host. Pass it to `run()` as `resumeSession`. */
    readonly sessionId?: string;
    /** The host path of that captured session file, set with `sessionId`. */
    readonly sessionFilePath?: string;
}
/**
 * The agent failed: it exited non-zero, or its stream reported an error.
 *
 * @see {@link https://www.aihero.dev/sandcastle/errors#agenterror}
 */
declare const AgentError: AgentErrorConstructor;

interface CwdErrorConstructor {
    new (args: {
        readonly message: string;
        readonly cwd: string;
    }): CwdError;
    readonly prototype: CwdError;
}
/**
 * The `cwd` option names a path that doesn't exist, or isn't a directory.
 *
 * @see {@link https://www.aihero.dev/sandcastle/errors#cwderror}
 */
interface CwdError extends Error {
    readonly _tag: "CwdError";
    readonly message: string;
    readonly cwd: string;
}
/**
 * The `cwd` option names a path that doesn't exist, or isn't a directory.
 *
 * @see {@link https://www.aihero.dev/sandcastle/errors#cwderror}
 */
declare const CwdError: CwdErrorConstructor;

/**
 * Thrown when a session fork is asked of an agent provider that can resume a session but not fork one.
 *
 * @see {@link https://www.aihero.dev/sandcastle/errors#forknotsupportederror}
 */
interface ForkNotSupportedError extends Error {
    readonly _tag: "ForkNotSupportedError";
    readonly name: "ForkNotSupportedError";
    /** The agent provider's name, e.g. `"copilot"`. */
    readonly agentProvider: string;
}

interface SyncOutPathErrorConstructor {
    new (args: {
        readonly message: string;
        readonly path: string;
    }): SyncOutPathError;
    readonly prototype: SyncOutPathError;
}
/**
 * Sandcastle refused to bring a file back from an isolated sandbox, because its path would land outside the host worktree.
 *
 * @see {@link https://www.aihero.dev/sandcastle/errors#syncoutpatherror}
 */
interface SyncOutPathError extends Error {
    readonly _tag: "SyncOutPathError";
    readonly message: string;
    /** The offending path, as the sandbox reported it. */
    readonly path: string;
}
/**
 * Sandcastle refused to bring a file back from an isolated sandbox, because its path would land outside the host worktree.
 *
 * @see {@link https://www.aihero.dev/sandcastle/errors#syncoutpatherror}
 */
declare const SyncOutPathError: SyncOutPathErrorConstructor;

/**
 * Native sandbox providers: bind-mount sandbox providers that contain the
 * agent with the host OS's own process sandbox (Bubblewrap, Seatbelt) instead
 * of a container. They share the "bind-mount" tag, so core knows them by a
 * mark set when the provider is constructed.
 */

interface NativeInteractiveNotSupportedErrorConstructor {
    new (args: {
        readonly message: string;
        readonly provider: string;
    }): NativeInteractiveNotSupportedError;
    readonly prototype: NativeInteractiveNotSupportedError;
}
/** `interactive()` was called with a native sandbox provider, which runs no interactive sessions. */
interface NativeInteractiveNotSupportedError extends Error {
    readonly _tag: "NativeInteractiveNotSupportedError";
    readonly message: string;
    /** The native sandbox provider `interactive()` was called with. */
    readonly provider: string;
}
/**
 * `interactive()` was called with a native sandbox provider, which runs no interactive sessions.
 *
 * @see {@link https://www.aihero.dev/sandcastle/errors#nativeinteractivenotsupportederror}
 */
declare const NativeInteractiveNotSupportedError: NativeInteractiveNotSupportedErrorConstructor;

interface NativeSandboxUnavailableErrorConstructor {
    new (args: {
        readonly message: string;
        readonly fixCommand?: string;
    }): NativeSandboxUnavailableError;
    readonly prototype: NativeSandboxUnavailableError;
}
/**
 * A native sandbox provider can't run on this host.
 *
 * @see {@link https://www.aihero.dev/sandcastle/errors#nativesandboxunavailableerror}
 */
interface NativeSandboxUnavailableError extends Error {
    readonly _tag: "NativeSandboxUnavailableError";
    readonly message: string;
    /** A shell command that fixes the host, when there is one (e.g. an install command). */
    readonly fixCommand?: string;
}
/**
 * A native sandbox provider can't run on this host.
 *
 * @see {@link https://www.aihero.dev/sandcastle/errors#nativesandboxunavailableerror}
 */
declare const NativeSandboxUnavailableError: NativeSandboxUnavailableErrorConstructor;

export { type AgentCommandOptions, AgentError, type AgentProvider, type AgentStreamEvent, type BindMountBranchStrategy, BindMountSandboxHandle, BindMountSandboxProvider, BindMountSandboxProviderConfig, type BranchStrategy, type ClaudeCodeConfig, type ClaudeCodeOptions, type CloseResult, type CodexConfig, type CodexOptions, type ContextWindow, type CopilotOptions, type CreateHeadSandboxOptions, type CreateSandboxOptions, type CreateWorktreeOptions, type CursorOptions, CwdError, ExecResult, type ForkNotSupportedError, type HeadBranchStrategy, type HostSessionLookup, type InteractiveOptions, type InteractiveResult, type IsolatedBranchStrategy, IsolatedSandboxProvider, IsolatedSandboxProviderConfig, type IterationResult, type IterationUsage, type LoggingOption, type MergeToHeadBranchStrategy, type NamedBranchStrategy, NativeInteractiveNotSupportedError, NativeSandboxUnavailableError, type NoSandboxBranchStrategy, type OpenCodeConfig, type OpenCodeOptions, Output, type OutputDefinition, type OutputObjectDefinition, type OutputStringDefinition, type PiOptions, type PrintCommand, type PromptArgs, type ResumeSandboxRunResultOptions, type RunOptions, type RunResult, type Sandbox, type SandboxExecOptions, type SandboxHooks, type SandboxInteractiveOptions, type SandboxInteractiveResult, SandboxProvider, type SandboxRunOptions, type SandboxRunResult, StructuredOutputError, SyncOutPathError, type Timeouts, type VibeOptions, type Worktree, type WorktreeBranchStrategy, type WorktreeCreateSandboxOptions, type WorktreeInteractiveOptions, type WorktreeRunOptions, type WorktreeRunResult, claudeCode, claudeHostSessionPath, claudeSandboxSessionPath, codex, copilot, createBindMountSandboxProvider, createIsolatedSandboxProvider, createSandbox, createWorktree, cursor, encodeProjectPath, findClaudeSessionOnHost, findCodexSessionOnHost, interactive, opencode, pi, run, transferClaudeSession, transferCodexSession, vibe };
