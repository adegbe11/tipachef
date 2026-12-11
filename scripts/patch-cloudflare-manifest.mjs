import fs from 'node:fs';
import path from 'node:path';

// OpenNext 1.15.1 inlines loadManifest, but misses Next's direct require here.
// Route this reader through the same loader used by the other manifests.
// https://github.com/opennextjs/opennextjs-cloudflare/issues/1232
const original = 'getMiddlewareManifest(){return this.minimalMode?null:require(this.middlewareManifestPath)}';
const patched = 'getMiddlewareManifest(){return this.minimalMode?null:(0,_loadmanifestexternal.loadManifest)(this.middlewareManifestPath)}';
// Some builds already compile the reader to a constant (the site has no middleware): nothing to patch.
const noMiddleware = 'getMiddlewareManifest(){return null}';
const root = '.open-next/server-functions/default';
const handlers = fs.readdirSync(root, { recursive: true })
  .filter((file) => file.endsWith('handler.mjs'))
  .map((file) => path.join(root, file));
let matches = 0;
for (const file of handlers) {
  const code = fs.readFileSync(file, 'utf8');
  const count = code.split(original).length - 1;
  if (count > 1) throw new Error(`Unexpected manifest reader count in ${file}`);
  if (count === 1) {
    fs.writeFileSync(file, code.replace(original, patched));
    matches++;
  } else if (code.includes(patched) || code.includes(noMiddleware)) {
    matches++;
  }
}
if (matches !== 1) throw new Error('Cloudflare manifest patch needs review for this adapter version');
console.log('Cloudflare middleware manifest uses the inlined loader.');
