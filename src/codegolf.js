#!/usr/bin/env node
/**
 * CodeGolf Arena — host and solve code golf challenges in the terminal.
 *
 * Challenges are plain JSON files: a prompt, test cases (input/expected
 * output pairs), and an optional byte-limit. Solutions are JavaScript
 * snippets read from a file or stdin and run in a sandboxed vm context
 * with a time limit. The tool scores solutions by byte count among
 * passing solutions and can list/leaderboard results for a challenge.
 *
 * Usage:
 *   node src/codegolf.js list                          List bundled challenges
 *   node src/codegolf.js show <challenge>               Show a challenge's prompt + examples
 *   node src/codegolf.js submit <challenge> <solution.js> [--name YOU]
 *   node src/codegolf.js leaderboard <challenge>        Show local leaderboard for a challenge
 *   node src/codegolf.js new <name>                      Scaffold a new challenge file
 *   node src/codegolf.js --help
 */

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const CHALLENGES_DIR = path.join(__dirname, "..", "challenges");
const LEADERBOARD_FILE = path.join(process.cwd(), ".codegolf-leaderboard.json");
const TIMEOUT_MS = 1000;

function listChallengeFiles() {
  if (!fs.existsSync(CHALLENGES_DIR)) return [];
  return fs.readdirSync(CHALLENGES_DIR).filter((f) => f.endsWith(".json"));
}

function loadChallenge(name) {
  const file = name.endsWith(".json") ? name : path.join(CHALLENGES_DIR, `${name}.json`);
  if (!fs.existsSync(file)) {
    throw new Error(`Challenge not found: ${name}`);
  }
  const challenge = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!challenge.name || !challenge.prompt || !Array.isArray(challenge.tests)) {
    throw new Error("Malformed challenge: needs name, prompt, and tests[]");
  }
  return challenge;
}

/**
 * Runs a solution against a challenge's test cases.
 * The solution source must define a function called `solve`.
 */
function runSolution(source, challenge) {
  const sandbox = { module: { exports: {} }, console: { log: () => {} } };
  vm.createContext(sandbox);

  let solveFn;
  try {
    vm.runInContext(
      `${source}\nmodule.exports = typeof solve === "function" ? solve : null;`,
      sandbox,
      { timeout: TIMEOUT_MS }
    );
    solveFn = sandbox.module.exports;
  } catch (err) {
    return { passed: false, error: `Compile/parse error: ${err.message}`, results: [] };
  }

  if (typeof solveFn !== "function") {
    return { passed: false, error: "Solution must define a function named 'solve'.", results: [] };
  }

  const results = [];
  for (const t of challenge.tests) {
    try {
      const args = Array.isArray(t.input) ? t.input : [t.input];
      const context = vm.createContext({});
      const wrapped = new vm.Script(
        `(${solveFn.toString()})(${args.map((a) => JSON.stringify(a)).join(",")})`
      );
      const actual = wrapped.runInContext(context, { timeout: TIMEOUT_MS });
      const ok = JSON.stringify(actual) === JSON.stringify(t.expected);
      results.push({ input: t.input, expected: t.expected, actual, ok });
    } catch (err) {
      results.push({ input: t.input, expected: t.expected, actual: null, ok: false, error: err.message });
    }
  }

  const passed = results.every((r) => r.ok);
  return { passed, results, error: null };
}

function byteLength(str) {
  return Buffer.byteLength(str, "utf8");
}

function loadLeaderboard() {
  if (!fs.existsSync(LEADERBOARD_FILE)) return {};
  return JSON.parse(fs.readFileSync(LEADERBOARD_FILE, "utf8"));
}

function saveLeaderboard(board) {
  fs.writeFileSync(LEADERBOARD_FILE, JSON.stringify(board, null, 2) + "\n");
}

function recordSubmission(challengeName, entry) {
  const board = loadLeaderboard();
  board[challengeName] = board[challengeName] || [];
  board[challengeName].push(entry);
  board[challengeName].sort((a, b) => a.bytes - b.bytes);
  saveLeaderboard(board);
  return board[challengeName];
}

function printHelp() {
  console.log(`CodeGolf Arena — host and solve code golf challenges in the terminal

Usage:
  node src/codegolf.js list                          List bundled challenges
  node src/codegolf.js show <challenge>               Show a challenge's prompt + examples
  node src/codegolf.js submit <challenge> <file.js> [--name YOU]
  node src/codegolf.js leaderboard <challenge>        Show local leaderboard for a challenge
  node src/codegolf.js new <name>                      Scaffold a new challenge file
  node src/codegolf.js --help

Solutions must define a function called 'solve', e.g.:
  const solve = (n) => n * 2;

Scoring: only solutions that pass every test case are ranked, by byte count
of the submitted file (smallest wins).
`);
}

function cmdList() {
  const files = listChallengeFiles();
  if (!files.length) {
    console.log("No bundled challenges found.");
    return;
  }
  console.log("Available challenges:\n");
  for (const f of files) {
    const c = loadChallenge(path.join(CHALLENGES_DIR, f));
    console.log(`  ${c.name.padEnd(20)} ${c.difficulty ? `[${c.difficulty}]` : ""}  ${c.tagline || ""}`);
  }
}

function cmdShow(args) {
  const [name] = args;
  if (!name) { console.error("Usage: show <challenge>"); process.exit(1); }
  const c = loadChallenge(name);
  console.log(`\n=== ${c.name} ===`);
  if (c.difficulty) console.log(`Difficulty: ${c.difficulty}`);
  console.log(`\n${c.prompt}\n`);
  console.log("Examples:");
  for (const t of c.tests.slice(0, 3)) {
    console.log(`  solve(${JSON.stringify(t.input)}) => ${JSON.stringify(t.expected)}`);
  }
}

function cmdSubmit(args) {
  const [name, file, ...rest] = args;
  if (!name || !file) { console.error("Usage: submit <challenge> <file.js> [--name YOU]"); process.exit(1); }
  let author = "anonymous";
  const nameIdx = rest.indexOf("--name");
  if (nameIdx !== -1 && rest[nameIdx + 1]) author = rest[nameIdx + 1];

  const c = loadChallenge(name);
  const source = fs.readFileSync(path.resolve(file), "utf8");
  const bytes = byteLength(source);

  if (c.byteLimit && bytes > c.byteLimit) {
    console.error(`✘ Solution is ${bytes} bytes, over the ${c.byteLimit}-byte limit for this challenge.`);
    process.exit(1);
  }

  const { passed, results, error } = runSolution(source, c);

  if (error) {
    console.error(`✘ ${error}`);
    process.exit(1);
  }

  const failedCases = results.filter((r) => !r.ok);
  if (!passed) {
    console.error(`✘ Failed ${failedCases.length}/${results.length} test case(s):`);
    for (const r of failedCases.slice(0, 3)) {
      console.error(`   input=${JSON.stringify(r.input)} expected=${JSON.stringify(r.expected)} got=${JSON.stringify(r.actual)}${r.error ? " error=" + r.error : ""}`);
    }
    process.exit(1);
  }

  console.log(`✔ All ${results.length} test case(s) passed! Solution is ${bytes} bytes.`);
  const board = recordSubmission(c.name, { author, bytes, date: new Date().toISOString() });
  const rank = board.findIndex((e) => e.author === author && e.bytes === bytes) + 1;
  console.log(`Recorded to local leaderboard (.codegolf-leaderboard.json). Rank: #${rank} of ${board.length}.`);
}

function cmdLeaderboard(args) {
  const [name] = args;
  if (!name) { console.error("Usage: leaderboard <challenge>"); process.exit(1); }
  const board = loadLeaderboard()[name] || [];
  if (!board.length) {
    console.log(`No submissions yet for "${name}". Be the first: submit <challenge> <file.js>`);
    return;
  }
  console.log(`Leaderboard for "${name}" (fewest bytes wins):\n`);
  board.forEach((e, i) => {
    console.log(`  ${String(i + 1).padStart(2)}. ${e.author.padEnd(16)} ${e.bytes} bytes  (${e.date.slice(0, 10)})`);
  });
}

function cmdNew(args) {
  const [name] = args;
  if (!name) { console.error("Usage: new <name>"); process.exit(1); }
  fs.mkdirSync(CHALLENGES_DIR, { recursive: true });
  const file = path.join(CHALLENGES_DIR, `${name}.json`);
  if (fs.existsSync(file)) { console.error(`Refusing to overwrite existing file: ${file}`); process.exit(1); }
  const template = {
    name,
    tagline: "One-line description of the challenge",
    difficulty: "easy",
    prompt: "Write a function `solve(x)` that ... ",
    byteLimit: 200,
    tests: [
      { input: 1, expected: 1 },
      { input: 2, expected: 2 },
    ],
  };
  fs.writeFileSync(file, JSON.stringify(template, null, 2) + "\n");
  console.log(`Created new challenge: ${file}`);
}

function main() {
  const [, , cmd, ...args] = process.argv;
  if (!cmd || cmd === "--help" || cmd === "-h") return printHelp();
  switch (cmd) {
    case "list": return cmdList();
    case "show": return cmdShow(args);
    case "submit": return cmdSubmit(args);
    case "leaderboard": return cmdLeaderboard(args);
    case "new": return cmdNew(args);
    default:
      console.error(`Unknown command: ${cmd}`);
      printHelp();
      process.exit(1);
  }
}

if (require.main === module) main();

module.exports = { loadChallenge, runSolution, byteLength, recordSubmission, loadLeaderboard };
