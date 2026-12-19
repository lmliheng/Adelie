// Minimal Node declarations for this workflow. A workflow folder has no node_modules, so
// `@types/node` is not visible to the server's compiler; these are the parts of
// node:child_process and `process` this workflow uses, declared ambiently.
declare const process: {
  env: Record<string, string | undefined>;
  platform: string;
  execPath: string;
  pid: number;
};

declare module "node:fs" {
  export function existsSync(path: string): boolean;
  export function writeFileSync(path: string, data: string, options?: { mode?: number }): void;
  export function unlinkSync(path: string): void;
}

declare module "node:os" {
  export function tmpdir(): string;
}

declare module "node:child_process" {
  export interface SpawnReadable {
    on(event: "data", listener: (chunk: Uint8Array) => void): this;
    on(event: "end", listener: () => void): this;
    on(event: "error", listener: (err: Error) => void): this;
  }
  export interface SpawnWritable {
    write(chunk: string | Uint8Array): boolean;
    end(): void;
    on(event: "error", listener: (err: Error) => void): this;
  }
  export interface SpawnedProcess {
    readonly pid?: number;
    readonly stdin: SpawnWritable | null;
    readonly stdout: SpawnReadable | null;
    readonly stderr: SpawnReadable | null;
    on(event: "exit", listener: (code: number | null, signal: string | null) => void): this;
    on(event: "error", listener: (err: Error) => void): this;
    kill(signal?: string): boolean;
  }
  export interface SpawnOptions {
    cwd?: string;
    env?: Record<string, string>;
    stdio?: Array<"pipe" | "ignore" | "inherit">;
  }
  export function spawn(
    command: string,
    args: readonly string[],
    options?: SpawnOptions,
  ): SpawnedProcess;
}
