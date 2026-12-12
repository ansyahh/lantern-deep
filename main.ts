// Handing Lantern Deep in: copy the playable game and its screenshots to
// /output, then let the kit's own library write the dossier the judge reads.
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, type DossierCaps } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The caps this bounty grades under, named once so a local run refuses
// exactly what the scorer would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function requireTree(name: string): string {
  const path = join(repoRoot, name);
  if (!existsSync(path)) throw new Error(`Lantern Deep hand-in: ${name}/ is missing from the repository`);
  return path;
}

const gameDir = requireTree("game");
const shotsDir = requireTree("screenshots");
const shotNames = readdirSync(shotsDir).filter((name) => !name.startsWith(".")).sort();
if (shotNames.length < 3 || shotNames.length > 4) {
  throw new Error(`Lantern Deep hand-in: expected 3 or 4 screenshots, found ${shotNames.length}`);
}
if (!existsSync(join(gameDir, "index.html"))) {
  throw new Error("Lantern Deep hand-in: game/index.html is missing");
}

mkdirSync(outputDir, { recursive: true });
cpSync(gameDir, join(outputDir, "game"), { recursive: true });
cpSync(shotsDir, join(outputDir, "screenshots"), { recursive: true });

const dossier = buildDossier(outputDir, caps);
writeFileSync(join(outputDir, "dossier.json"), dossier);
console.log(
  `Lantern Deep handed in: game/ + ${shotNames.length} screenshots (${shotNames.join(", ")}), ` +
  `dossier.json ${dossier.length} bytes`,
);
