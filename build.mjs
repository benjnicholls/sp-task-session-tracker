import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { Script } from 'node:vm';

const read = path => readFileSync(path, 'utf8');
const manifest = JSON.parse(read('manifest.json'));
if (manifest.version !== JSON.parse(read('package.json')).version ||
    (process.env.GITHUB_REF_TYPE === 'tag' && process.env.GITHUB_REF_NAME !== `v${manifest.version}`)) {
  throw Error('Version mismatch between manifest, package or release tag');
}
function bundle(...files) {
  const code = `(() => {\n'use strict';\n${files.map(f => read(`src/${f}.js`)).join('\n')}\n})();`;
  new Script(code);
  return code;
}

mkdirSync('dist', { recursive: true });
writeFileSync('dist/manifest.json', read('manifest.json'));
writeFileSync('dist/plugin.js', bundle('tracker', 'plugin'));
writeFileSync('dist/index.html', read('src/index.html')
  .replace('/* styles */', () => read('src/style.css'))
  .replace('/* application */', () => bundle('tracker', 'csv', 'index')));
execFileSync('pwsh', ['-NoProfile', '-Command',
  "$ErrorActionPreference='Stop'; Compress-Archive -Path dist/manifest.json,dist/plugin.js,dist/index.html -DestinationPath sp-task-session-tracker.zip -Force"]);
