import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { analyzePlayerOnOff, rankCareerOnOff, CAREER_IMPACT_DESCRIPTION } from '../src/utils/playerOnOff.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const directory = path.join(root, 'public/data');
const years = fs.readdirSync(directory).filter(year => /^\d{4}$/.test(year) && fs.existsSync(path.join(directory, year, 'basketball_files_config.json'))).sort();
const games = [];
const sources = [];
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
for (const year of years) {
  const manifestPath = path.join(directory, year, 'basketball_files_config.json');
  const manifestBytes = fs.readFileSync(manifestPath);
  sources.push({ path: path.relative(root, manifestPath), sha256: hash(manifestBytes) });
  for (const [date, file] of Object.entries(JSON.parse(manifestBytes))) {
    const filename = path.join(directory, year, file);
    const bytes = fs.readFileSync(filename);
    games.push({ date, analysis: analyzePlayerOnOff(JSON.parse(bytes)) });
    sources.push({ path: path.relative(root, filename), sha256: hash(bytes) });
  }
}
games.sort((a, b) => a.date.localeCompare(b.date));
const rows = rankCareerOnOff(games.map(g => g.analysis));
const result = { asOf: games.at(-1)?.date, from: games[0]?.date, years, games: games.length, players: rows.length, unit: 'points per minute', description: CAREER_IMPACT_DESCRIPTION, sources, rows };
const outIndex = process.argv.indexOf('--out');
if (outIndex >= 0) {
  const output = path.resolve(root, process.argv[outIndex + 1]);
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify({ asOf: result.asOf, games: result.games, players: result.players, output }, null, 2));
} else console.log(JSON.stringify(result, null, 2));
