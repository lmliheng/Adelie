/**
 * The built-in browser's place in the platform tree: one group, two nodes.
 *
 * - `ProcessShellPort` answers which port reaches the desktop shell — Electron's
 *   `process.parentPort`, absent under a plain `penguin server|web` — and is the node a test
 *   replaces with a fake shell.
 * - `BuiltinBrowserRoutes` builds the generation's BuiltinBrowser over it and mounts the routes.
 *   The browser (and with it the port listener) is disposed with the App, so a hot swap hands
 *   the port to the next generation's link rather than leaving two listening.
 *
 * UI events go to every admin who has the event stream open; the browser is the admin's tool
 * (see routes.ts), and a channel nobody listens on is not opened for it.
 */
import { Bind, Component, Interface, Module, Use } from "@adelie/core/kernel";
import type { ClassCtx, Opaque } from "@adelie/core/kernel";
import type { Hono } from "hono";
import type { AppEnv } from "../auth/middleware.js";
import type { Channels, Desktop, Log, Paths } from "../hmr/capabilities.js";
import { userChannelKey } from "../http/routes/events.js";
import type { Machines } from "../machines/service.js";
import type { Users } from "../mechanisms/identity.js";
import { shellPortOf } from "../services/desktop-update-port.js";
import { HubLink } from "./hub-link.js";
import { MachineBrowserRelays } from "./machine-relay.js";
import { machineBrowserApp } from "./relay.js";
import { builtinBrowserRoutes } from "./routes.js";
import { BuiltinBrowser } from "./service.js";
import type { BrowserShellPort } from "./shell-link.js";

/** The desktop shell's message port as the built-in browser reaches it; null outside the shell. */
@Interface()
export abstract class BuiltinBrowserPort {
  abstract current(): Opaque<"BrowserShellPort", BrowserShellPort> | null;
}

/** The real port: the one Electron gives a utilityProcess. */
@Component()
export class ProcessShellPort implements BuiltinBrowserPort {
  current(): Opaque<"BrowserShellPort", BrowserShellPort> | null {
    return shellPortOf(process) as BrowserShellPort | null;
  }
}

@Component({
  contributes: {
    "HttpModule.routes": [
      {
        id: "BuiltinBrowserRoutes.routes",
        prefix: "/api/builtin-browser",
        auth: "user",
        order: 205,
      },
    ],
  },
})
export class BuiltinBrowserRoutes {
  @Use() private readonly port!: BuiltinBrowserPort;
  @Use() private readonly desktop!: Desktop;
  @Use() private readonly channels!: Channels;
  @Use() private readonly users!: Users;
  @Use() private readonly paths!: Paths;
  @Use() private readonly log!: Log;
  @Use() private readonly machines!: Machines;
  @Bind("BuiltinBrowserRoutes.routes") routes!: Hono<AppEnv>;

  setup({ effect }: ClassCtx) {
    const users = this.users;
    const channels = this.channels;
    const log = this.log;
    // Only a server the shell spawned hosts the browser: a desktop window attached to a
    // separately running server has no port into that server.
    const port = this.desktop.current() !== null ? this.port.current() : null;
    const browser = new BuiltinBrowser({
      port,
      root: this.paths.root,
      // Runs in the browser's timers and shell events as well as in requests, so it never throws:
      // an exception there would be uncaught, and an uncaught exception ends the server.
      publish: (event) => {
        try {
          for (const user of users.list()) {
            if (user.isAdmin)
              channels.peek(userChannelKey(user.userId))?.publish(event, "server_event");
          }
        } catch (err) {
          log.line(`builtin browser: a '${event.type}' event could not be sent: ${String(err)}`);
        }
      },
      log: (line) => log.line(line),
    });
    // A machine's conversations queue their browser requests here (hub-link.ts) for THIS
    // server to execute, when this server is the one with the person's browser.
    const hub = new HubLink();
    this.routes = builtinBrowserRoutes(browser, hub);
    const relays = browser.hasShell()
      ? new MachineBrowserRelays({
          browser,
          machines: this.machines,
          log: (line) => log.line(line),
          app: machineBrowserApp(browser),
        })
      : null;
    relays?.start();
    effect(() => {
      relays?.stop();
      hub.detach();
      browser.dispose();
    });
  }
}

/** The built-in browser (desktop only): the shell link, the tabs, the agent's actions, import and history. */
@Module({
  children: [ProcessShellPort, BuiltinBrowserRoutes],
  exports: [],
})
export class BuiltinBrowserModule {}
