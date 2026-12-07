import { releaseSource } from './release-manifest.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

// Read-only metadata preparation. Never deploys, mutates env or trusts an
// inherited RELEASE_* value in place of the selected source checkout.
export function prepareRelease(cwd = process.cwd()) {
  const source = releaseSource({}, {cwd});
  if (!source.commit || !source.tree || source.dirty !== false) throw Error('Release inputs require an actual clean Git checkout');
  return {...source, buildArguments:{RELEASE_COMMIT:source.commit,RELEASE_TREE:source.tree,RELEASE_DIRTY:'false'}};
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try { console.log(JSON.stringify(prepareRelease(),null,2)); }
  catch(error) { console.error(error.message);process.exitCode=1; }
}
