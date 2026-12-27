// Builds the launcher and every game in games/ into dist/.
const fs = require('fs'), esbuild = require('esbuild');
fs.rmSync('dist', { recursive: true, force: true });
fs.cpSync('launcher', 'dist', { recursive: true });
for (const id of fs.readdirSync('games')) {
  fs.mkdirSync(`dist/${id}`, { recursive: true });
  fs.copyFileSync(`games/${id}/index.html`, `dist/${id}/index.html`);
  fs.copyFileSync(`games/${id}/icon.png`, `dist/${id}/icon.png`);
  esbuild.buildSync({ entryPoints: [`games/${id}/src/game.ts`], bundle: true, minify: true, loader: { '.mp3': 'dataurl', '.png': 'dataurl', '.glb': 'binary' }, outfile: `dist/${id}/game.js` });
}
