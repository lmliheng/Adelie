/**
 * Tools a call may use: the Agent's own built-in tools, executed by this server.
 *
 * A call is speech in and speech out, but the person on the other end is talking to an assistant
 * sitting on a machine — "how much memory is free", "what does the log say" — and the realtime
 * model has no way to answer that from the voice alone. So the same built-in tools the text
 * conversation offers are declared on the realtime session, and when the model asks for one, THIS
 * module runs it here, in the same Workspace family the text conversation uses, and hands the
 * output back as a `function_call_output`.
 *
 * What is declared is the Agent's own list (`system_config.yaml` → `tools.builtin`), not a
 * hand-picked subset: a tool the person removed from the Agent is not offered in a call either.
 * Two tools are left out on purpose — `run_subagent` / `input_subagent` need a full Session
 * runtime to spawn into, which a call does not have; the model is told nothing about them, so it
 * cannot ask for one.
 *
 * Approval: a call has no place to put a consent dialog — the person is listening, not reading,
 * and a spoken "may I run this?" would turn every question into an interrogation. Tools therefore
 * run as soon as the model asks. That is the same trust a phone assistant is given, and the reason
 * the tool list is the Agent's own: the person already decided what this Agent may do.
 */
import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import {
  BUILTIN_TOOL_FACTORIES,
  CommandSessionManager,
  DEFAULT_AGENT_ID,
  DEFAULT_PROJECT_ID,
  INPUT_SUBAGENT_NAME,
  SUBAGENT_NAME,
  defaultSystemConfig,
  loadAgentState,
  workspacesDir,
} from "@adelie/core";
import type { BuiltinTool, ToolDefinitionConfig } from "@adelie/core";

/** One tool as the provider wants it declared: the OpenAI-realtime flat shape. */
export interface RealtimeToolDefinition {
  type: "function";
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

/** What one tool call produced, as the text handed back to the model. */
export interface RealtimeToolResult {
  /** False when the tool failed, was unknown, or timed out — the output says why either way. */
  ok: boolean;
  /** The tool's streamed text plus its closing note, cut to {@link MAX_OUTPUT_CHARS}. */
  output: string;
}

/** How much of a tool's output a spoken answer can use before it stops being speech. */
const MAX_OUTPUT_CHARS = 4000;

/** The longest a single call may run before the answer is abandoned and the model told so. */
const MAX_TOOL_MS = 120_000;

/** Tools that cannot run without a whole Session runtime, and so are not offered in a call. */
const NOT_OFFERED = new Set<string>([SUBAGENT_NAME, INPUT_SUBAGENT_NAME]);

export interface RealtimeTools {
  /** The Agent these came from, for the log line. */
  agentId: string;
  definitions: RealtimeToolDefinition[];
  /** Runs one call by name; never throws. */
  run(name: string, argsJson: string): Promise<RealtimeToolResult>;
}

/**
 * Reads the Agent's built-in tools and prepares a Workspace for this call.
 *
 * A call gets its own Workspace under the Agent's, the way a Session does: relative paths the
 * model passes then land somewhere predictable rather than wherever the server happened to run,
 * and two calls in a row do not see each other's half-written files.
 */
export async function loadRealtimeTools(opts: {
  root: string;
  projectId?: string;
  agentId?: string;
  signal?: AbortSignal;
}): Promise<RealtimeTools> {
  const projectId = opts.projectId ?? DEFAULT_PROJECT_ID;
  const agentId = opts.agentId ?? DEFAULT_AGENT_ID;
  const state = await loadAgentState({ root: opts.root, projectId, agentId });
  const configured: ToolDefinitionConfig[] =
    state.systemConfig.tools?.builtin ?? defaultSystemConfig().tools?.builtin ?? [];

  const workspace = path.join(
    workspacesDir(opts.root, projectId, agentId),
    `call-${randomUUID().slice(0, 8)}`,
  );
  await mkdir(workspace, { recursive: true });
  // One registry per call, the way one Session has one: a command the model starts in the
  // background stays reachable by `input_command` for as long as the call lasts.
  const services = { commandSessions: new CommandSessionManager({ workspaceDir: workspace }) };

  const tools: BuiltinTool[] = [];
  for (const definition of configured) {
    const factory = BUILTIN_TOOL_FACTORIES[definition.name];
    if (factory === undefined || NOT_OFFERED.has(definition.name)) continue;
    tools.push(factory(definition, services));
  }
  const byName = new Map(tools.map((tool) => [tool.name, tool]));

  return {
    agentId,
    definitions: tools.map((tool) => ({
      type: "function",
      name: tool.name,
      description: tool.definition.description,
      parameters: (tool.definition.parameters ?? { type: "object", properties: {} }) as Record<
        string,
        unknown
      >,
    })),
    async run(name, argsJson) {
      const tool = byName.get(name);
      if (tool === undefined) return { ok: false, output: `No such tool: ${name}.` };
      let args: Record<string, unknown>;
      try {
        const parsed: unknown = argsJson.trim() === "" ? {} : JSON.parse(argsJson);
        if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
          return { ok: false, output: `Arguments for ${name} must be a JSON object.` };
        }
        args = parsed as Record<string, unknown>;
      } catch (err) {
        return {
          ok: false,
          output: `Arguments for ${name} are not JSON: ${err instanceof Error ? err.message : String(err)}`,
        };
      }

      const abort = new AbortController();
      const onCallerAbort = () => abort.abort();
      opts.signal?.addEventListener("abort", onCallerAbort, { once: true });
      const timer = setTimeout(
        () => abort.abort(),
        Math.min(tool.definition.timeoutMs ?? MAX_TOOL_MS, MAX_TOOL_MS),
      );
      let text = "";
      let ok = true;
      try {
        const stream = tool.execute(args, {
          workspaceDir: workspace,
          toolCallId: `call_${randomUUID()}`,
          signal: abort.signal,
        });
        for (;;) {
          const step = await stream.next();
          if (step.done === true) {
            const result = step.value;
            if (result?.note !== undefined && result.note !== "") text += `\n${result.note}`;
            if (result?.stopReason === "aborted" || result?.stopReason === "fatal") ok = false;
            break;
          }
          const message = step.value;
          const payload = message.payload as { type?: string; output?: string };
          if (payload.type === "partial_tool_call_output") text += payload.output ?? "";
        }
      } catch (err) {
        ok = false;
        text += `\n[${name} failed: ${err instanceof Error ? err.message : String(err)}]`;
      } finally {
        clearTimeout(timer);
        opts.signal?.removeEventListener("abort", onCallerAbort);
      }
      if (abort.signal.aborted && text === "") text = `[${name} did not answer in time]`;
      if (text.length > MAX_OUTPUT_CHARS) {
        text = `${text.slice(0, MAX_OUTPUT_CHARS)}\n[output truncated]`;
      }
      return { ok, output: text.trim() === "" ? "(no output)" : text };
    },
  };
}
