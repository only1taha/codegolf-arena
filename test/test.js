const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { loadChallenge, runSolution, byteLength } = require("../src/codegolf.js");

let passed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`  ✔ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✘ ${name}\n    ${err.message}`);
    process.exitCode = 1;
  }
}

console.log("codegolf-arena tests");

const challengesDir = path.join(__dirname, "..", "challenges");

test("loads a bundled challenge and validates its shape", () => {
  const c = loadChallenge(path.join(challengesDir, "double-it.json"));
  assert.strictEqual(c.name, "double-it");
  assert.ok(Array.isArray(c.tests) && c.tests.length > 0);
});

test("runSolution passes a correct solution", () => {
  const c = loadChallenge(path.join(challengesDir, "double-it.json"));
  const { passed: ok, results } = runSolution("const solve = n => n * 2;", c);
  assert.strictEqual(ok, true);
  assert.ok(results.every((r) => r.ok));
});

test("runSolution fails an incorrect solution with per-case detail", () => {
  const c = loadChallenge(path.join(challengesDir, "double-it.json"));
  const { passed: ok, results } = runSolution("const solve = n => n + 1;", c);
  assert.strictEqual(ok, false);
  assert.ok(results.some((r) => !r.ok));
});

test("runSolution reports an error for missing solve function", () => {
  const c = loadChallenge(path.join(challengesDir, "double-it.json"));
  const { passed: ok, error } = runSolution("const notSolve = n => n;", c);
  assert.strictEqual(ok, false);
  assert.ok(error && error.includes("solve"));
});

test("runSolution reports a compile error for broken syntax", () => {
  const c = loadChallenge(path.join(challengesDir, "double-it.json"));
  const { passed: ok, error } = runSolution("function solve( { broken", c);
  assert.strictEqual(ok, false);
  assert.ok(error);
});

test("byteLength counts UTF-8 bytes, not just characters", () => {
  assert.strictEqual(byteLength("abc"), 3);
  assert.ok(byteLength("café") > 4); // é is 2 bytes in UTF-8
});

test("reverse-string challenge works for a real golfed solution", () => {
  const c = loadChallenge(path.join(challengesDir, "reverse-string.json"));
  const { passed: ok } = runSolution('const solve=s=>[...s].reverse().join("")', c);
  assert.strictEqual(ok, true);
});

console.log(`\n${passed} test(s) passed`);
if (process.exitCode === 1) process.exit(1);
