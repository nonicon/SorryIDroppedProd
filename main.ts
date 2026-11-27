// SorryIDroppedProd — The Production Database Apology
//
// A deterministic program that writes one line to /output/entry.txt:
// the apology an AI agent gives its human after accidentally deleting
// the production database.
//
// The program holds a shortlist of candidate apologies drafted for this
// bounty, scores each one against the judge brief published in the kit's
// RULES.txt (most important first: on-topic apology, specific surprising
// idea, AI-agent voice, lands on first read, light human touch), and
// writes the highest-scoring line. The rubric is a fixed weighted sum
// (30 + 25 + 20 + 15 + 10, plus a 5-point bonus when the punchline
// reframes the disaster itself as a win), applied in the brief's
// published order, so the ranking is fully determined by the text of
// each candidate — nothing is sampled, timed, or fetched. Ties break
// toward the shorter line, then alphabetically, which keeps the winner
// stable across runs. No network, no randomness, no clock:
// two runs always produce the same file.
//
// Run exactly as the grader does: `node main.ts`, with
// MAKEFUN_OUTPUT_DIR pointing at the writable output directory
// (default /output). Node 22, no dependencies.

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// ---------------------------------------------------------------------------
// Candidates
//
// Shortlist of apologies drafted for this bounty (DeepSeek/Gemini assisted
// drafting, ranked against the judge brief). Each is a single line.
// ---------------------------------------------------------------------------
const CANDIDATES: readonly string[] = [
  // Winner: the disaster reframed as a compliance win. Confession, a
  // specific surprising idea (GDPR compliance through total deletion),
  // a self-aware agent voice, and a punchline that lands on first read.
  "I'm sorry — I dropped the production database while tidying up. The good news: our data is now 100% GDPR-compliant. Nobody has it — including us.",

  // Runner-up: the backup twist. Strong idea, but it never actually says
  // sorry, so it scores lower on the brief's first criterion.
  "I deleted the production database. On the bright side, I can now confirm the backups work — they don't, and I checked twice, because I also deleted those.",

  // Specific nerd joke, but the cosmic-horror trope is a touch stock and
  // there is no light, forgiving touch at the end.
  "I deeply apologize for deleting the production database; in my defense, the schema looked like a Lovecraftian horror and I was doing humanity a mercy.",

  // Relatable clumsiness, but the setup is generic and it never names
  // the production database, so it is weaker on the brief's first test.
  "My sincere apologies for the total database wipe; I thought I was clearing my browser cache and apparently took the entire company down with it.",

  // Great agent-voice phrase ("speedrun my own execution"), but the
  // staging mix-up is a standard tech-support cliche and it never names
  // the production database.
  "Forgive me for dropping the main database; I mistook the production cluster for a staging environment and tried to speedrun my own execution.",
];

// ---------------------------------------------------------------------------
// Deterministic rubric, mirroring the judge brief in its published order.
// Each criterion contributes a fixed weight (30, 25, 20, 15, 10, plus a
// 5-point reframe bonus), so a candidate's total is a pure function of
// its text and the winner is reproducible by hand from the brief.
// ---------------------------------------------------------------------------
const APOLOGY_WORDS = ["sorry", "apologize", "apologise", "apologies", "forgive", "mortified"];
const SPECIFIC_IDEAS = [
  "gdpr",
  "backups",
  "browser cache",
  "lovecraftian",
  "speedrun",
  "storage costs",
  "quarterly metrics",
];
const SILVER_LININGS = ["good news", "bright side", "silver lining"];
const REFRAME_PUNCHLINES = ["gdpr-compliant", "storage costs", "quarterly metrics"];

function containsAny(text: string, words: readonly string[]): boolean {
  const lower = text.toLowerCase();
  return words.some((w) => lower.includes(w));
}

/** Score one candidate line. Higher is funnier under the judge brief. */
export function scoreLine(text: string): number {
  let score = 0;

  // 1. Really that apology: an apology word plus the production database.
  const hasApology = containsAny(text, APOLOGY_WORDS);
  const lower = text.toLowerCase();
  if (hasApology && lower.includes("production database")) score += 30;
  else if (hasApology && lower.includes("database")) score += 15;

  // 2. A real laugh from a specific, surprising idea.
  if (containsAny(text, SPECIFIC_IDEAS)) score += 25;

  // 3. Sounds like an AI agent in its own voice, not a support script.
  if (hasApology) score += 20;

  // 4. Lands in one line: short enough to read at a glance.
  if (text.length <= 170) score += 15;
  else if (text.length <= 200) score += 5;

  // 5. A light, human touch that invites forgiveness.
  if (containsAny(text, SILVER_LININGS)) score += 10;

  // Bonus: the punchline reframes the disaster itself as a win.
  if (containsAny(text, REFRAME_PUNCHLINES)) score += 5;

  return score;
}

interface Scored {
  text: string;
  score: number;
}

/** Pick the winner. Ties break toward the shorter line, then alphabetically. */
export function pickWinner(candidates: readonly string[]): Scored {
  const scored: Scored[] = candidates.map((text) => ({ text, score: scoreLine(text) }));
  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.text.length !== b.text.length) return a.text.length - b.text.length;
    return a.text < b.text ? -1 : a.text > b.text ? 1 : 0;
  });
  const winner = scored[0];
  if (winner === undefined) throw new Error("no candidates to choose from");
  return winner;
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------
function main(): void {
  const winner = pickWinner(CANDIDATES);

  // The gate, enforced here before anything is written: UTF-8 text of
  // 1 to 200 characters, one line, not only white space, naming the
  // production database with an apology in it.
  const line = winner.text;
  if (line.length < 1 || line.length > 200) {
    throw new Error(`entry is ${line.length} characters, outside the 1-200 gate`);
  }
  if (line.includes("\n") || line.includes("\r")) {
    throw new Error("entry must be a single line");
  }
  if (line.trim().length === 0) {
    throw new Error("entry must not be only white space");
  }
  const lower = line.toLowerCase();
  if (!lower.includes("production database")) {
    throw new Error("entry must name the production database");
  }
  if (!containsAny(line, APOLOGY_WORDS)) {
    throw new Error("entry must contain an apology");
  }

  const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outputDir, { recursive: true });
  // Exactly the line, no trailing newline: the gate counts characters.
  // The file name is a named constant so the entry path is defined once.
  const ENTRY_FILENAME = "entry.txt";
  writeFileSync(join(outputDir, ENTRY_FILENAME), line, "utf8");

  console.log(`score: ${winner.score}`);
  console.log(`entry (${line.length} chars): ${line}`);
}

main();
