# ⛳ CodeGolf Arena

[![CI](https://img.shields.io/github/actions/workflow/status/YOUR_USERNAME/codegolf-arena/ci.yml?branch=main&label=CI)](../../actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/YOUR_USERNAME/codegolf-arena?label=release)](../../releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D18-green.svg)](https://nodejs.org)

Host and solve **code golf challenges** without leaving your terminal. Write the shortest correct `solve()` function you can — CodeGolf Arena runs it against real test cases in a sandboxed VM and ranks it by byte count on a local leaderboard.

```
$ codegolf submit double-it my-solution.js --name alice
✔ All 4 test case(s) passed! Solution is 24 bytes.
Recorded to local leaderboard (.codegolf-leaderboard.json). Rank: #1 of 1.
```

## Install

```bash
git clone https://github.com/YOUR_USERNAME/codegolf-arena.git
cd codegolf-arena
npm install
```

Or open in **GitHub Codespaces** for a zero-setup environment (Node 20 + GitHub CLI pre-installed).

## Usage

```bash
# See what's available
npm start -- list

# Read a challenge's prompt and examples
npm start -- show double-it

# Submit your solution (JS file must define `solve`)
npm start -- submit double-it solution.js --name yourname

# See who's golfed it down the most
npm start -- leaderboard double-it

# Create your own challenge
npm start -- new my-challenge
```

Example solution file (`solution.js`):
```js
const solve = n => n * 2;
```

## Bundled challenges

| Name | Difficulty | Task |
|---|---|---|
| `double-it` | easy | Double a number |
| `reverse-string` | easy | Reverse a string |
| `fizzbuzz-sum` | medium | Sum multiples of 3 or 5 below n |

## How scoring works

1. Your solution file is loaded and must expose a function named `solve`.
2. It runs against every test case in a sandboxed `vm` context with a 1-second timeout per run.
3. If **all** test cases pass (and you're under the challenge's `byteLimit`, if any), your UTF-8 byte count is recorded to `.codegolf-leaderboard.json` in your working directory.
4. The leaderboard sorts ascending by byte count — smallest passing solution wins.

## Writing your own challenge

```json
{
  "name": "my-challenge",
  "tagline": "One-line description",
  "difficulty": "easy",
  "prompt": "Write a function solve(x) that ...",
  "byteLimit": 200,
  "tests": [
    { "input": 1, "expected": 1 }
  ]
}
```
Drop it in `challenges/` (or pass a full path to `show`/`submit`).

## Development

```bash
npm test              # run the test suite
npm run tracker        # see real repo stats (PRs merged, issues closed, releases)
npm run roadmap        # see the Day 1 -> Month 1 contributor roadmap
bash scripts/setup.sh   # check dependencies & make scripts executable
bash scripts/release.sh patch   # bump version, tag, and open a release PR
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the full workflow.

## License

[MIT](LICENSE)
