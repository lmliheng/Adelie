/**
 * SSH Terminal page: a connect form, then an xterm.js terminal attached to one workflow
 * session. Output arrives on an EventSource (base64 chunks in JSON `data` events); every
 * keystroke or paste is POSTed back; closing the page hangs up the session.
 */
(function () {
  "use strict";

  var STORAGE_KEY = "penguin.sshTerminal.form.v1";
  var SESSION_KEY = "penguin.sshTerminal.session.v1";

  var lang = "zh";
  try {
    if (localStorage.getItem("penguin.lang") === "en") lang = "en";
  } catch (e) {
    // Storage blocked: keep the default.
  }

  var TEXT = {
    zh: {
      title: "SSH 终端",
      statusIdle: "未连接",
      statusConnecting: "连接中…",
      statusConnected: "已连接",
      statusReconnecting: "连接中断，重试中…",
      statusErrored: "连接已关闭",
      statusExited: "已断开",
      statusUserClosed: "已断开",
      connect: "连接",
      connecting: "连接中…",
      showPassword: "显示",
      hidePassword: "隐藏",
      disconnect: "断开",
      newConnection: "新建连接",
      formTitle: "连接到主机",
      labels: {
        host: "主机",
        port: "端口",
        user: "用户",
        auth: "认证方式",
        keyPath: "私钥路径",
        password: "密码",
      },
      authOptions: {
        default: "本机密钥 / SSH Agent",
        key: "私钥文件",
        password: "密码",
      },
      placeholders: {
        host: "10.0.0.5 或 ~/.ssh/config 的别名",
        user: "（默认当前系统用户）",
      },
      note: "连接由服务器上的 OpenSSH 发起：默认使用服务器上的密钥或 ssh-agent，也可以指定私钥文件或密码。表单只记住主机、端口、用户和私钥路径，不保存密码。切换标签后再回来会自动重新连上仍在运行的会话。",
      termHint: "按键会直接发送到远程主机；终端固定为 80 × 24。",
      errHost: "请填写主机名",
      errPort: "端口必须是 1–65535 的整数",
      errKey: "请填写私钥文件路径",
      errPassword: "请填写密码",
      errConnect: "连接失败：",
      disconnectedByUser: "已断开连接。",
      streamClosed: "输出流已关闭，会话可能已结束。",
      exitedWith: function (code) {
        return code === null || code === undefined
          ? "会话已结束。"
          : "会话已结束（退出码 " + code + "）。";
      },
    },
    en: {
      title: "SSH Terminal",
      statusIdle: "Not connected",
      statusConnecting: "Connecting…",
      statusConnected: "Connected",
      statusReconnecting: "Connection lost, retrying…",
      statusErrored: "Connection closed",
      statusExited: "Disconnected",
      statusUserClosed: "Disconnected",
      connect: "Connect",
      connecting: "Connecting…",
      showPassword: "Show",
      hidePassword: "Hide",
      disconnect: "Disconnect",
      newConnection: "New connection",
      formTitle: "Connect to a host",
      labels: {
        host: "Host",
        port: "Port",
        user: "User",
        auth: "Authentication",
        keyPath: "Private key path",
        password: "Password",
      },
      authOptions: {
        default: "Server key / SSH agent",
        key: "Private key file",
        password: "Password",
      },
      placeholders: {
        host: "10.0.0.5 or an ~/.ssh/config alias",
        user: "(defaults to the server's user)",
      },
      note: "The server's OpenSSH makes the connection: by default with its own keys or ssh-agent, or with a given private key file or password. The form remembers host, port, user and key path — never the password. Coming back to this tab reattaches to the session if it is still running.",
      termHint: "Keys go straight to the remote host; the terminal is fixed at 80 × 24.",
      errHost: "Enter a host",
      errPort: "Port must be an integer from 1 to 65535",
      errKey: "Enter the private key file path",
      errPassword: "Enter a password",
      errConnect: "Connection failed: ",
      disconnectedByUser: "Disconnected.",
      streamClosed: "The output stream closed; the session may have ended.",
      exitedWith: function (code) {
        return code === null || code === undefined
          ? "Session ended."
          : "Session ended (exit code " + code + ").";
      },
    },
  };
  var T = TEXT[lang];
  document.documentElement.lang = lang === "en" ? "en" : "zh";
  document.title = lang === "en" ? "SSH Terminal" : "SSH 终端 · SSH Terminal";

  function $(id) {
    return document.getElementById(id);
  }

  var hostEl = $("host");
  var portEl = $("port");
  var userEl = $("user");
  var authEl = $("auth");
  var keyPathEl = $("keyPath");
  var passwordEl = $("password");
  var togglePasswordBtn = $("toggle-password");
  var keyRow = $("key-row");
  var passwordRow = $("password-row");
  var formEl = $("connect-form");
  var connectCard = $("connect-card");
  var connectBtn = $("connect-btn");
  var formError = $("form-error");
  var terminalPanel = $("terminal-panel");
  var termEl = $("term");
  var targetEl = $("target");
  var statusEl = $("status");
  var disconnectBtn = $("disconnect");
  var newConnectionBtn = $("new-connection");

  // Static text from the language table.
  $("title").textContent = T.title;
  $("form-title").textContent = T.formTitle;
  $("l-host").textContent = T.labels.host;
  $("l-port").textContent = T.labels.port;
  $("l-user").textContent = T.labels.user;
  $("l-auth").textContent = T.labels.auth;
  $("l-key").textContent = T.labels.keyPath;
  $("l-password").textContent = T.labels.password;
  $("opt-default").textContent = T.authOptions.default;
  $("opt-key").textContent = T.authOptions.key;
  $("opt-password").textContent = T.authOptions.password;
  hostEl.placeholder = T.placeholders.host;
  userEl.placeholder = T.placeholders.user;
  $("form-note").textContent = T.note;
  $("term-hint").textContent = T.termHint;
  connectBtn.textContent = T.connect;
  disconnectBtn.textContent = T.disconnect;
  newConnectionBtn.textContent = T.newConnection;
  statusEl.textContent = T.statusIdle;
  togglePasswordBtn.textContent = T.showPassword;
  togglePasswordBtn.setAttribute("aria-label", T.showPassword);

  function setPasswordVisible(visible) {
    passwordEl.type = visible ? "text" : "password";
    togglePasswordBtn.textContent = visible ? T.hidePassword : T.showPassword;
    togglePasswordBtn.setAttribute("aria-label", visible ? T.hidePassword : T.showPassword);
    togglePasswordBtn.setAttribute("aria-pressed", visible ? "true" : "false");
  }

  togglePasswordBtn.addEventListener("click", function (ev) {
    ev.preventDefault();
    ev.stopPropagation();
    setPasswordVisible(passwordEl.type === "password");
  });

  // ---- form persistence (never the password) --------------------------------

  function loadForm() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var saved = JSON.parse(raw);
      if (!saved || typeof saved !== "object") return;
      if (typeof saved.host === "string") hostEl.value = saved.host;
      if (saved.port !== undefined && saved.port !== null) portEl.value = String(saved.port);
      if (typeof saved.user === "string") userEl.value = saved.user;
      if (saved.auth === "key" || saved.auth === "password" || saved.auth === "default") {
        authEl.value = saved.auth;
      }
      if (typeof saved.keyPath === "string") keyPathEl.value = saved.keyPath;
    } catch (e) {
      // Corrupt or blocked storage: start clean.
    }
  }

  function saveForm() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          host: hostEl.value.trim(),
          port: portEl.value.trim(),
          user: userEl.value.trim(),
          auth: authEl.value,
          keyPath: keyPathEl.value.trim(),
        }),
      );
    } catch (e) {
      // Storage blocked: nothing to save.
    }
  }

  // ---- session persistence (so a recreated iframe reattaches) ------------------

  function saveSession(id, label) {
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ id: id, label: label || "" }));
    } catch (e) {
      // Storage blocked: no reattach after a tab switch.
    }
  }

  function clearSavedSession() {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch (e) {
      // Storage blocked: nothing to clear.
    }
  }

  function loadSavedSession() {
    try {
      var raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      var saved = JSON.parse(raw);
      if (
        !saved ||
        typeof saved !== "object" ||
        typeof saved.id !== "string" ||
        !/^[A-Za-z0-9_-]+$/.test(saved.id)
      ) {
        return null;
      }
      return saved;
    } catch (e) {
      return null;
    }
  }

  function syncAuthRows() {
    var auth = authEl.value;
    keyRow.hidden = auth !== "key";
    passwordRow.hidden = auth !== "password";
  }

  loadForm();
  syncAuthRows();
  authEl.addEventListener("change", function () {
    syncAuthRows();
    formError.textContent = "";
  });

  // ---- API helper ------------------------------------------------------------

  function apiUrl(path) {
    return new URL("../api/" + path, window.location.href).toString();
  }

  function postJson(path, body, method) {
    return fetch(apiUrl(path), {
      method: method || "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }).then(function (res) {
      return res
        .json()
        .catch(function () {
          return null;
        })
        .then(function (json) {
          if (!res.ok) {
            throw new Error((json && json.error) || "HTTP " + res.status);
          }
          return json;
        });
    });
  }

  // ---- terminal + session state ----------------------------------------------

  var term = null;
  var session = {
    id: null,
    es: null,
    exited: false,
    busy: false,
    label: "",
    inputChain: Promise.resolve(),
  };

  function setStatus(kind, text) {
    statusEl.className = "status" + (kind ? " " + kind : "");
    statusEl.textContent = text;
  }

  function b64ToBytes(b64) {
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function ensureTerminal() {
    if (term) return term;
    term = new window.Terminal({
      cols: 80,
      rows: 24,
      cursorBlink: true,
      fontSize: 13,
      fontFamily:
        'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", "DejaVu Sans Mono", monospace',
      scrollback: 5000,
      allowTransparency: false,
      theme: {
        background: "#0d1117",
        foreground: "#e6edf3",
        cursor: "#58a6ff",
        cursorAccent: "#0d1117",
        selectionBackground: "#264f78",
        black: "#484f58",
        red: "#ff7b72",
        green: "#3fb950",
        yellow: "#d29922",
        blue: "#58a6ff",
        magenta: "#bc8cff",
        cyan: "#39c5cf",
        white: "#b1bac4",
        brightBlack: "#6e7681",
        brightRed: "#ffa198",
        brightGreen: "#56d364",
        brightYellow: "#e3b341",
        brightBlue: "#79c0ff",
        brightMagenta: "#d2a8ff",
        brightCyan: "#56d4dd",
        brightWhite: "#f0f6fc",
      },
    });
    term.open(termEl);
    term.onData(function (data) {
      sendInput(data);
    });
    return term;
  }

  function sendInput(data) {
    var id = session.id;
    if (!id || session.exited) return;
    session.inputChain = session.inputChain.then(function () {
      if (session.id !== id || session.exited) return;
      return fetch(apiUrl("sessions/" + encodeURIComponent(id) + "/input"), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ data: data }),
      }).catch(function () {
        // A failed keystroke is not worth interrupting the terminal for.
      });
    });
  }

  function closeStream() {
    if (session.es) {
      var es = session.es;
      session.es = null;
      try {
        es.close();
      } catch (e) {
        // Already closed.
      }
    }
  }

  function resetToForm() {
    closeStream();
    clearSavedSession();
    if (session.id && !session.exited) {
      fetch(apiUrl("sessions/" + encodeURIComponent(session.id)), {
        method: "DELETE",
        keepalive: true,
      }).catch(function () {
        // Best effort; the server reaps idle sessions too.
      });
    }
    session.id = null;
    session.exited = false;
    session.label = "";
    if (term) {
      term.dispose();
      term = null;
    }
    termEl.innerHTML = "";
    terminalPanel.hidden = true;
    connectCard.hidden = false;
    targetEl.hidden = true;
    disconnectBtn.hidden = true;
    newConnectionBtn.hidden = true;
    setStatus("", T.statusIdle);
    formError.textContent = "";
    connectBtn.disabled = false;
    connectBtn.textContent = T.connect;
    passwordEl.value = "";
    setPasswordVisible(false);
    hostEl.focus();
  }

  function attachStream(id) {
    var es = new EventSource(apiUrl("sessions/" + encodeURIComponent(id) + "/stream"));
    session.es = es;
    es.onopen = function () {
      if (session.es === es && !session.exited) setStatus("ok", T.statusConnected);
    };
    es.onmessage = function (ev) {
      if (session.es !== es) return;
      var msg;
      try {
        msg = JSON.parse(ev.data);
      } catch (e) {
        return;
      }
      if (!msg || typeof msg !== "object") return;
      if (msg.type === "data" && typeof msg.b64 === "string") {
        try {
          ensureTerminal().write(b64ToBytes(msg.b64));
        } catch (e) {
          // Ignore a malformed chunk.
        }
      } else if (msg.type === "error" && typeof msg.message === "string") {
        ensureTerminal().write("\r\n" + msg.message + "\r\n");
      } else if (msg.type === "exit") {
        session.exited = true;
        clearSavedSession();
        closeStream();
        setStatus("bad", T.statusExited);
        var text = msg.message ? String(msg.message) : T.exitedWith(msg.code);
        ensureTerminal().write("\r\n" + text + "\r\n");
        disconnectBtn.hidden = true;
        newConnectionBtn.hidden = false;
      }
    };
    es.onerror = function () {
      if (session.es !== es) return;
      if (session.exited) return;
      if (es.readyState === 2) {
        closeStream();
        session.exited = true;
        setStatus("bad", T.statusErrored);
        if (term) term.write("\r\n" + T.streamClosed + "\r\n");
        disconnectBtn.hidden = true;
        newConnectionBtn.hidden = false;
      } else {
        setStatus("warn", T.statusReconnecting);
      }
    };
  }

  function openTerminal(id, label) {
    session.id = id;
    session.label = label;
    session.exited = false;
    saveSession(id, label);
    connectCard.hidden = true;
    terminalPanel.hidden = false;
    targetEl.hidden = false;
    targetEl.textContent = label;
    disconnectBtn.hidden = false;
    newConnectionBtn.hidden = true;
    connectBtn.disabled = false;
    connectBtn.textContent = T.connect;
    setStatus("warn", T.statusConnecting);
    ensureTerminal();
    term.clear();
    term.focus();
    attachStream(id);
  }

  // ---- connect / disconnect --------------------------------------------------

  function readAndValidate() {
    var host = hostEl.value.trim();
    if (!host) return { error: T.errHost };
    var portText = portEl.value.trim() || "22";
    var port = Number(portText);
    if (!/^[0-9]+$/.test(portText) || !Number.isInteger(port) || port < 1 || port > 65535) {
      return { error: T.errPort };
    }
    var auth = authEl.value;
    var keyPath = keyPathEl.value.trim();
    var password = passwordEl.value;
    if (auth === "key" && !keyPath) return { error: T.errKey };
    if (auth === "password" && !password) return { error: T.errPassword };
    return {
      payload: {
        host: host,
        port: port,
        user: userEl.value.trim(),
        auth: auth,
        keyPath: auth === "key" ? keyPath : "",
        password: auth === "password" ? password : "",
      },
    };
  }

  function connect() {
    if (session.busy) return;
    formError.textContent = "";
    var checked = readAndValidate();
    if (checked.error) {
      formError.textContent = checked.error;
      return;
    }
    session.busy = true;
    connectBtn.disabled = true;
    connectBtn.textContent = T.connecting;
    setStatus("warn", T.statusConnecting);
    saveForm();
    postJson("connect", checked.payload)
      .then(function (res) {
        session.busy = false;
        passwordEl.value = "";
        setPasswordVisible(false);
        openTerminal(res.id, res.label || checked.payload.host);
      })
      .catch(function (err) {
        session.busy = false;
        connectBtn.disabled = false;
        connectBtn.textContent = T.connect;
        setStatus("", T.statusIdle);
        formError.textContent = T.errConnect + (err && err.message ? err.message : String(err));
      });
  }

  function disconnect() {
    var id = session.id;
    if (!id) return;
    session.exited = true;
    clearSavedSession();
    closeStream();
    fetch(apiUrl("sessions/" + encodeURIComponent(id)), {
      method: "DELETE",
      keepalive: true,
    }).catch(function () {
      // Best effort.
    });
    setStatus("bad", T.statusUserClosed);
    if (term) term.write("\r\n" + T.disconnectedByUser + "\r\n");
    disconnectBtn.hidden = true;
    newConnectionBtn.hidden = false;
  }

  formEl.addEventListener("submit", function (ev) {
    ev.preventDefault();
    connect();
  });
  disconnectBtn.addEventListener("click", disconnect);
  newConnectionBtn.addEventListener("click", resetToForm);

  // Leaving the document (a tab switch destroys this iframe, a reload replaces it) only
  // closes the stream: the ssh session stays alive on the server and the recreated page
  // reattaches to it below. Only the explicit Disconnect / New connection hangs up.
  window.addEventListener("pagehide", function () {
    closeStream();
  });

  // ---- reattach on load --------------------------------------------------------

  function tryReattach() {
    var saved = loadSavedSession();
    if (!saved) {
      hostEl.focus();
      return;
    }
    fetch(apiUrl("sessions/" + encodeURIComponent(saved.id)))
      .then(function (res) {
        if (!res.ok) throw new Error("gone");
        return res.json();
      })
      .then(function (info) {
        if (!info || info.id !== saved.id) throw new Error("gone");
        openTerminal(info.id, typeof info.label === "string" ? info.label : saved.label || "");
      })
      .catch(function () {
        clearSavedSession();
        hostEl.focus();
      });
  }

  tryReattach();
})();
