import { spawn, spawnSync } from "node:child_process";
import { existsSync, unlinkSync } from "node:fs";
import { platform } from "node:os";
import { resolve } from "node:path";

const argv = process.argv.slice(2);
const skipSeed = argv.includes("--skip-seed") || process.env.E2E_SKIP_SEED?.trim() === "1";
const externalDev = argv.includes("--external-dev") || process.env.E2E_EXTERNAL_DEV?.trim() === "1";
const playwrightArgs = argv.filter((arg) => arg !== "--skip-seed" && arg !== "--external-dev");
const headed = playwrightArgs.includes("--headed");

const env = { ...process.env };
if (skipSeed) {
  env.E2E_SKIP_SEED = "1";
}
if (externalDev) {
  env.E2E_EXTERNAL_DEV = "1";
}

const completeFile = resolve(process.cwd(), "tests/e2e/.test-complete");
const isWindows = platform() === "win32";
const useTeardownWorkaround = isWindows && (externalDev || headed);

function clearCompleteMarker() {
  if (existsSync(completeFile)) {
    unlinkSync(completeFile);
  }
}

function logRunnerHints() {
  if (skipSeed) {
    console.log("E2e: skip-seed enabled.");
  }
  if (externalDev) {
    console.log("E2e: using external dev server — ensure `npm run dev` is running on http://localhost:4321");
  }
  if (useTeardownWorkaround) {
    console.log("E2e: Windows teardown workaround enabled (headed/external-dev).");
  }
}

function runPlaywrightSync() {
  return spawnSync("npx", ["playwright", "test", ...playwrightArgs], {
    cwd: process.cwd(),
    stdio: "inherit",
    env,
    shell: true,
  });
}

function runPlaywrightWithTeardownWorkaround() {
  clearCompleteMarker();

  const child = spawn("npx", ["playwright", "test", ...playwrightArgs], {
    cwd: process.cwd(),
    stdio: ["inherit", "pipe", "pipe"],
    env,
    shell: true,
  });

  let sawFailure = false;
  let forcedExit = false;
  let killTimer = null;

  const forward = (chunk, stream) => {
    const text = chunk.toString();
    stream.write(text);
    if (/\d+ failed/.test(text) || text.includes("Test timeout")) {
      sawFailure = true;
    }
  };

  child.stdout?.on("data", (chunk) => {
    forward(chunk, process.stdout);
  });
  child.stderr?.on("data", (chunk) => {
    forward(chunk, process.stderr);
  });

  const scheduleForcedExit = () => {
    if (forcedExit || sawFailure || killTimer) {
      return;
    }

    killTimer = setTimeout(() => {
      if (!existsSync(completeFile)) {
        return;
      }

      forcedExit = true;
      console.log("E2e: test assertions finished — forcing exit (Windows Playwright teardown hang).");
      spawnSync("taskkill", ["/F", "/T", "/PID", String(child.pid)], {
        shell: true,
        stdio: "ignore",
      });
      clearCompleteMarker();
      process.exit(0);
    }, 2000);
  };

  const watch = setInterval(() => {
    if (existsSync(completeFile)) {
      scheduleForcedExit();
    }
  }, 250);

  child.on("exit", (code) => {
    clearInterval(watch);
    if (killTimer) {
      clearTimeout(killTimer);
    }
    clearCompleteMarker();

    if (forcedExit) {
      return;
    }

    process.exit(code ?? 1);
  });
}

logRunnerHints();

if (useTeardownWorkaround) {
  runPlaywrightWithTeardownWorkaround();
} else {
  clearCompleteMarker();
  const result = runPlaywrightSync();
  process.exit(result.status ?? 1);
}
