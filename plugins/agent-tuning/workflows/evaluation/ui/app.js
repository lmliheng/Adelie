/**
 * The evaluation tab: the Project's Benchmarks, read from the app's own API.
 *
 * The page is served from `/api/projects/<project>/agents/<agent>/workflows/<id>/ui/`, inside
 * the Web App's origin, so the Project id is in its own URL and the user's session cookie comes
 * along with a plain `fetch` — no handler round trip and no credential in this file.
 */
(function () {
  "use strict";

  var lang = "zh";
  try {
    if (localStorage.getItem("penguin.lang") === "en") lang = "en";
  } catch (e) {
    // No storage access: keep the default.
  }

  var TEXT = {
    zh: {
      heading: "评测",
      refresh: "刷新",
      count: function (n) {
        return n + " 个 Benchmark";
      },
      empty: "这个 Project 还没有 Benchmark。在评测中心新建一个，或让 AI 设计一个。",
      loadFailed: "读不到 Benchmark 列表：",
      cases: function (n) {
        return n + " 道题";
      },
      runs: function (n) {
        return n > 1 ? "每题 " + n + " 次" : "";
      },
      origin: {
        builtin: "内置",
        manual: "手动创建",
        agent: "AI 设计",
        git: "从 git 导入",
        zip: "从 zip 导入",
      },
      status: { published: "已发布", draft: "构建中", failed: "创建失败" },
      noScore: "还没有评估记录",
      latest: function (score) {
        return "最新一次评估 " + score + " 分";
      },
      at: function (when, model) {
        return when + " · " + model;
      },
    },
    en: {
      heading: "Evaluation",
      refresh: "Refresh",
      count: function (n) {
        return n === 1 ? "1 Benchmark" : n + " Benchmarks";
      },
      empty:
        "This Project has no Benchmarks yet. Create one in the Evaluation Center, or have AI design one.",
      loadFailed: "Could not read the Benchmark list: ",
      cases: function (n) {
        return n === 1 ? "1 case" : n + " cases";
      },
      runs: function (n) {
        return n > 1 ? n + " runs each" : "";
      },
      origin: {
        builtin: "built in",
        manual: "made by hand",
        agent: "designed by AI",
        git: "imported from git",
        zip: "imported from zip",
      },
      status: { published: "Published", draft: "Being built", failed: "Creation failed" },
      noScore: "Not evaluated yet",
      latest: function (score) {
        return "Latest evaluation " + score;
      },
      at: function (when, model) {
        return when + " · " + model;
      },
    },
  };
  var t = TEXT[lang];
  document.documentElement.lang = lang;
  document.getElementById("heading").textContent = t.heading;
  document.getElementById("refresh").textContent = t.refresh;

  /** The Project whose Benchmarks this page reads, from the URL it was served at. */
  function projectId() {
    var m = /^\/api\/projects\/([^/]+)\//.exec(window.location.pathname);
    return m === null ? null : decodeURIComponent(m[1]);
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function formatTime(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    var pad = function (n) {
      return n < 10 ? "0" + n : String(n);
    };
    return (
      d.getFullYear() +
      "-" +
      pad(d.getMonth() + 1) +
      "-" +
      pad(d.getDate()) +
      " " +
      pad(d.getHours()) +
      ":" +
      pad(d.getMinutes())
    );
  }

  function renderCard(benchmark) {
    var card = el("div", "card");
    var row = el("div", "row");
    row.appendChild(el("span", "title", benchmark.title || benchmark.id));
    var status =
      benchmark.status === "draft" || benchmark.status === "failed"
        ? benchmark.status
        : "published";
    row.appendChild(el("span", "badge " + status, t.status[status]));
    card.appendChild(row);
    card.appendChild(el("div", "id", benchmark.id));

    var facts = [t.cases(benchmark.caseCount)];
    var runs = t.runs(benchmark.runs || 1);
    if (runs) facts.push(runs);
    if (benchmark.version) facts.push("v" + benchmark.version);
    if (benchmark.origin && t.origin[benchmark.origin.kind])
      facts.push(t.origin[benchmark.origin.kind]);
    card.appendChild(el("div", "meta", facts.join(" · ")));

    var evaluations = Array.isArray(benchmark.evaluations) ? benchmark.evaluations : [];
    var latest = evaluations.length > 0 ? evaluations[evaluations.length - 1] : null;
    if (latest === null) {
      card.appendChild(el("div", "meta", t.noScore));
    } else {
      var score = el("div", "score", String(latest.score));
      score.appendChild(el("small", null, "/ 100"));
      card.appendChild(score);
      var by =
        latest.provider && latest.modelId
          ? latest.provider + "/" + latest.modelId
          : latest.modelId || "";
      var who = latest.agentId ? latest.agentId + " · " : "";
      card.appendChild(el("div", "last", who + t.at(formatTime(latest.time), by)));
    }
    if (benchmark.description) card.appendChild(el("div", "meta", benchmark.description));
    return card;
  }

  function load() {
    var content = document.getElementById("content");
    var count = document.getElementById("count");
    var project = projectId();
    if (project === null) {
      content.className = "error";
      content.textContent = t.loadFailed + "no Project in this page's URL";
      return;
    }
    fetch("/api/projects/" + encodeURIComponent(project) + "/benchmarks", {
      credentials: "same-origin",
      headers: { accept: "application/json" },
    })
      .then(function (response) {
        if (!response.ok) throw new Error("HTTP " + response.status);
        return response.json();
      })
      .then(function (data) {
        var benchmarks = Array.isArray(data.benchmarks) ? data.benchmarks : [];
        count.textContent = t.count(benchmarks.length);
        content.className = "grid";
        content.textContent = "";
        if (benchmarks.length === 0) {
          content.className = "empty";
          content.textContent = t.empty;
          return;
        }
        benchmarks.forEach(function (benchmark) {
          content.appendChild(renderCard(benchmark));
        });
      })
      .catch(function (error) {
        count.textContent = "";
        content.className = "error";
        content.textContent =
          t.loadFailed + (error && error.message ? error.message : String(error));
      });
  }

  document.getElementById("refresh").addEventListener("click", load);
  load();
})();
