// node compress.mjs in out : meshopt-compresses every GLB (geometry and animation), textures untouched
import fs from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { resample, dedup, prune, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const [from, to] = process.argv.slice(2);
for (const f of fs.readdirSync(from).filter(f => f.endsWith('.glb'))) {
  const doc = await io.read(`${from}/${f}`);
  await doc.transform(resample(), dedup(), prune({ keepLeaves: true, keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(`${to}/${f}`, doc);
  console.log(f, (fs.statSync(`${from}/${f}`).size / 1024).toFixed(0), '->', (fs.statSync(`${to}/${f}`).size / 1024).toFixed(0), 'KB');
}
