#!/usr/bin/env node
// Takes pictures of one screen in every state, with made-up data, and measures what a picture hides.
// Needs Node 22, Chrome and a running frontend (`pnpm dev`). It never reaches a backend: every /api
// request is answered from fixtures.mjs, and every write is refused.
//
//   node shoot.mjs --out <folder> --section orders
//     --states ready,worst,empty,error,loading   (default: all)
//     --widths 1440,800,390                        (default)
//     --dark            also take the ready state in dark
//     --click "New order"   press this button first (its text or accessible name; repeat for more steps)
//     --role VIEWER     role of the signed-in member (default OWNER)
//     --path /login     any other page, instead of --section
//     --base http://localhost:3000
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import { answer } from "./fixtures.mjs";
import { measure } from "./measure.mjs";

const { values: options } = parseArgs({
  options: {
    out: { type: "string" },
    section: { type: "string" },
    path: { type: "string" },
    states: { type: "string", default: "ready,worst,empty,error,loading" },
    widths: { type: "string", default: "1440,800,390" },
    base: { type: "string", default: "http://localhost:3000" },
    role: { type: "string", default: "OWNER" },
    click: { type: "string", multiple: true, default: [] },
    dark: { type: "boolean", default: false },
  },
});
if (!options.out || (!options.section && !options.path)) {
  console.error(
    "Usage: node shoot.mjs --out <folder> --section <slug> | --path </route>",
  );
  process.exit(2);
}
const route = options.path ?? `/workspaces/w1/${options.section}`;
const name =
  options.section ?? (route.replaceAll("/", "-").replace(/^-/, "") || "home");
fs.mkdirSync(options.out, { recursive: true });
await fetch(options.base).catch(() => {
  console.error(
    `Nothing answers at ${options.base}. Start the frontend first.`,
  );
  process.exit(2);
});

// Loaded last: importing it starts Chrome.
const { closeChrome, listeners, send, sleep } = await import("./chrome.mjs");

const CORS = [
  { name: "Access-Control-Allow-Origin", value: new URL(options.base).origin },
  {
    name: "Access-Control-Allow-Headers",
    value: "authorization, content-type",
  },
  {
    name: "Access-Control-Allow-Methods",
    value: "GET, POST, PUT, PATCH, DELETE",
  },
  { name: "Content-Type", value: "application/json" },
];

/** Sections whose data has another name in the API. */
const RESOURCE = { settings: "api-keys" };

async function shoot({ state, width, dark }) {
  const { browserContextId } = await send("Target.createBrowserContext");
  const { targetId } = await send("Target.createTarget", {
    url: "about:blank",
    browserContextId,
  });
  const { sessionId } = await send("Target.attachToTarget", {
    targetId,
    flatten: true,
  });
  const page = (method, params) => send(method, params, sessionId);
  const run = async (expression) => {
    const { result, exceptionDetails } = await page("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (exceptionDetails)
      throw new Error(
        exceptionDetails.exception?.description ?? exceptionDetails.text,
      );
    return result.value;
  };
  const problems = new Set();
  /** Waits until late answers are drawn and entrances are over. Loops, such as a skeleton, never end. */
  const still = async () => {
    await sleep(400);
    for (let i = 0; i < 40; i += 1) {
      const moving = await run(
        `document.getAnimations().some((a) => a.playState === "running" && a.effect.getComputedTiming().endTime !== Infinity)`,
      );
      if (!moving) return;
      await sleep(100);
    }
    problems.add("something was still moving after four seconds");
  };

  // The page's own request is the one that fails or never ends; the workspace around it always loads.
  const own = `/api/workspaces/w1/${RESOURCE[options.section] ?? options.section}`;
  listeners.set(sessionId, ({ method, params }) => {
    if (method === "Runtime.exceptionThrown")
      problems.add(
        `error in the page: ${params.exceptionDetails.exception?.description?.split("\n")[0]}`,
      );
    if (method !== "Fetch.requestPaused") return;
    const { pathname, searchParams } = new URL(params.request.url);
    const fulfil = (responseCode, body) =>
      page("Fetch.fulfillRequest", {
        requestId: params.requestId,
        responseCode,
        responseHeaders: CORS,
        body:
          body === undefined
            ? undefined
            : Buffer.from(JSON.stringify(body)).toString("base64"),
      }).catch(() => {}); // The page may be gone already.
    if (params.request.method === "OPTIONS") return fulfil(204);
    if (params.request.method !== "GET")
      return fulfil(500, {
        error: "stub",
        message: "Changes are refused in pictures.",
      });
    if (pathname.startsWith(own) && state === "loading") return;
    if (pathname.startsWith(own) && state === "error")
      return fulfil(500, {
        error: "stub",
        message: "Something went wrong. Please try again.",
      });
    const body = answer(pathname, state, options.role, searchParams);
    if (body === undefined)
      problems.add(`no fixture for GET ${pathname}: add it to fixtures.mjs`);
    return fulfil(
      body === undefined ? 404 : 200,
      body ?? { error: "not_found", message: "No fixture" },
    );
  });

  try {
    await page("Page.enable");
    await page("Runtime.enable");
    await page("Emulation.setFocusEmulationEnabled", { enabled: true });
    await page("Emulation.setDeviceMetricsOverride", {
      width,
      height: width < 768 ? 844 : 900,
      deviceScaleFactor: 1,
      mobile: width < 768,
    });
    await page("Fetch.enable", { patterns: [{ urlPattern: "*://*/api/*" }] });
    const session = JSON.stringify({
      accessToken: "stub",
      refreshToken: "stub",
    });
    await page("Page.addScriptToEvaluateOnNewDocument", {
      source: options.section
        ? `localStorage.setItem("crm.session", ${JSON.stringify(session)})`
        : "",
    });
    await page("Page.navigate", { url: options.base + route });
    const settled = state === "loading" ? "[data-slot=skeleton]" : "h1, h2";
    for (let i = 0; i < 80; i += 1) {
      await sleep(150);
      if (
        await run(
          `!!document.querySelector("${settled}") && (${state === "loading"} || !document.querySelector("[data-slot=skeleton]"))`,
        )
      )
        break;
      if (i === 79)
        problems.add(
          state === "loading"
            ? "no skeleton while the data loads"
            : "the page never settled",
        );
    }
    if (dark) await run(`document.documentElement.classList.add("dark")`);
    await still();
    for (const label of state === "ready" || state === "worst"
      ? options.click
      : []) {
      const pressed = await run(`(() => {
        const wanted = ${JSON.stringify(label)};
        const hit = [...document.querySelectorAll("button, a, [role=button]")].filter((e) => e.checkVisibility())
          .find((e) => (e.getAttribute("aria-label") ?? e.textContent).trim().startsWith(wanted));
        hit?.focus(); hit?.click(); return !!hit;
      })()`);
      if (!pressed) problems.add(`nothing to press named "${label}"`);
      await still();
    }
    for (const problem of await run(`(${measure})()`)) problems.add(problem);
    await run(`document.querySelector("nextjs-portal")?.remove()`);
    const file = path.join(
      options.out,
      `${name}-${state}${dark ? "-dark" : ""}-${width}.png`,
    );
    const { data } = await page("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(file, Buffer.from(data, "base64"));
    return { file, problems: [...problems] };
  } finally {
    listeners.delete(sessionId);
    await send("Target.disposeBrowserContext", { browserContextId });
  }
}

const widths = options.widths.split(",").map(Number);
const states = options.section ? options.states.split(",") : ["ready"];
const jobs = states.flatMap((state) =>
  widths.map((width) => ({ state, width })),
);
if (options.dark)
  jobs.push(...widths.map((width) => ({ state: "ready", width, dark: true })));

let failed = false;
try {
  // Three pages at a time: quick, without choking the dev server.
  const queue = [...jobs];
  await Promise.all(
    [0, 1, 2].map(async () => {
      for (let job = queue.shift(); job; job = queue.shift()) {
        const { file, problems } = await shoot(job);
        failed ||= problems.length > 0;
        console.log(
          [
            file,
            ...(problems.length
              ? problems.map((p) => `  - ${p}`)
              : ["  measured: nothing wrong"]),
          ].join("\n"),
        );
      }
    }),
  );
} finally {
  await closeChrome();
}
process.exit(failed ? 1 : 0); // Leftover handles of Chrome must not keep it waiting.
