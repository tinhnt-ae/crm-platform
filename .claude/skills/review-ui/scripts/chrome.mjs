// Starts a headless Chrome with a throwaway profile and talks to it over the DevTools protocol.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const CHROME =
  process.env.CHROME ??
  [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].find((file) => fs.existsSync(file));
if (!CHROME) {
  console.error("Chrome not found. Set CHROME to its path.");
  process.exit(2);
}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "crm-shoot-"));
const chrome = spawn(
  CHROME,
  [
    "--headless=new",
    "--hide-scrollbars",
    "--no-first-run",
    // Several pages work at once; without these Chrome slows down all but one.
    "--disable-background-timer-throttling",
    "--disable-backgrounding-occluded-windows",
    "--disable-renderer-backgrounding",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
  ],
  { stdio: ["ignore", "ignore", "pipe"] },
);
const endpoint = await new Promise((resolve, reject) => {
  let log = "";
  chrome.stderr.on("data", (chunk) => {
    log += chunk;
    const found = log.match(/ws:\/\/\S+/);
    if (found) resolve(found[0]);
  });
  chrome.on("exit", () => reject(new Error(`Chrome stopped: ${log}`)));
});
const socket = new WebSocket(endpoint);
await new Promise((resolve) => (socket.onopen = resolve));

let nextId = 0;
const waiting = new Map();
/** What to do with the events of a page, by session id. */
export const listeners = new Map();
socket.onmessage = ({ data }) => {
  const message = JSON.parse(data);
  if (message.id) {
    waiting.get(message.id)?.(message);
    waiting.delete(message.id);
  } else listeners.get(message.sessionId)?.(message);
};
/** Sends one DevTools command, to one page when `sessionId` is given. */
export const send = (method, params = {}, sessionId) =>
  new Promise((resolve, reject) => {
    const id = ++nextId;
    waiting.set(id, ({ result, error }) =>
      error
        ? reject(new Error(`${method}: ${error.message}`))
        : resolve(result),
    );
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });

// Also when the script fails halfway.
process.on("exit", () => chrome.kill());

/** Stops Chrome and removes its profile. */
export async function closeChrome() {
  const gone = new Promise((resolve) => chrome.once("exit", resolve));
  // Asking it to close also ends its helpers, which still write to the profile.
  void send("Browser.close").catch(() => {});
  await Promise.race([gone, sleep(3000)]);
  chrome.kill();
  socket.close();
  fs.rmSync(profile, {
    recursive: true,
    force: true,
    maxRetries: 5,
    retryDelay: 200,
  });
}
