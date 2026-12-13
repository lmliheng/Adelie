/**
 * Reads a file that must be a plain file where its name puts it, never a link. A Benchmark's
 * folder is Agent-writable, so a manifest or a scoreboard there may have been replaced by a link
 * to anything the server can read; reading through it would show that file's bytes as the
 * Benchmark's. The name is `lstat`ed first, and on POSIX the open itself refuses a link
 * (`O_NOFOLLOW`), so one swapped in between the two is refused too; what is opened is checked to
 * be a regular file before a byte is read.
 */
import { constants } from "node:fs";
import fs from "node:fs/promises";

/** `path` is there, but is a link or something else that is neither a plain file nor a folder. */
export class NotPlainFileError extends Error {
  readonly code = "ENOTPLAIN";
  constructor(readonly path: string) {
    super(`Not a plain file: ${path}`);
    this.name = "NotPlainFileError";
  }
}

/**
 * The bytes of the plain file at `path`. A missing one throws ENOENT and a folder EISDIR, as
 * `readFile` does: those are filesystem errors, not a verdict on what the file holds.
 */
export async function readPlainFile(path: string): Promise<Buffer> {
  const kind = await fs.lstat(path);
  if (kind.isDirectory()) {
    throw Object.assign(new Error(`EISDIR: illegal operation on a directory, read '${path}'`), {
      code: "EISDIR",
    });
  }
  if (!kind.isFile()) throw new NotPlainFileError(path);
  // Not every platform has O_NOFOLLOW (Windows does not); the lstat above stands alone there.
  const handle = await fs
    .open(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0))
    .catch((error: NodeJS.ErrnoException) => {
      throw error.code === "ELOOP" ? new NotPlainFileError(path) : error;
    });
  try {
    if (!(await handle.stat()).isFile()) throw new NotPlainFileError(path);
    return await handle.readFile();
  } finally {
    await handle.close();
  }
}

/** The text of the plain file at `path`, as UTF-8. */
export async function readPlainText(path: string): Promise<string> {
  return (await readPlainFile(path)).toString("utf8");
}
