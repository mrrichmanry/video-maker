// node frames.mjs props.json outdir   finds out which frames of the film differ, takes one picture of each, and writes film.json: picture per frame, sounds, camera
import {readFileSync, writeFileSync} from "node:fs";
import {cpus} from "node:os";
import path from "node:path";
import {bundle} from "@remotion/bundler";
import {openBrowser, renderFrames, renderStill, selectComposition} from "@remotion/renderer";

const [propsFile, dir] = process.argv.slice(2), {scenes} = JSON.parse(readFileSync(propsFile, "utf8")), t0 = Date.now(), since = () => `${Math.round((Date.now() - t0) / 1000)}s`;
const cores = cpus().length, serveUrl = await bundle({entryPoint: path.resolve("src/index.jsx")});
const base = {serveUrl, logLevel: "error", puppeteerInstance: await openBrowser("chrome", {browserExecutable: process.env.BROWSER || null, logLevel: "error", chromiumOptions: scenes.some((s) => s.type === "three") ? {gl: "swangle"} : {}})};
const total = (await selectComposition({...base, id: "Episode", inputProps: {scenes}})).durationInFrames, step = 2 * Math.ceil(total / cores / 2);
const parts = await Promise.all(Array.from({length: cores}, async (_, i) => {
  const inputProps = {scenes, from: i * step, to: Math.min(total, (i + 1) * step)}, composition = await selectComposition({...base, id: "Compare", inputProps});
  let found;
  for (let tries = 1; !found && tries <= 3; tries++) {  // a part now and then comes back with no looks.json; try it again rather than lose the run
    try { await renderStill({...base, composition, inputProps, frame: 0, output: null, timeoutInMilliseconds: 300000, onArtifact: (a) => { found = JSON.parse(a.content); }}); }
    catch (e) { console.log(`part ${i} try ${tries} failed: ${e.message}`); }
    if (!found) console.log(`part ${i} gave no frame list on try ${tries}`);
  }
  if (!found) throw new Error(`part ${i} gave no frame list after 3 tries`);
  return found;
}));
const stepOf = scenes[0]?.clean ? 1 : 2, seen = new Map(), pick = [], show = parts.flatMap((p) => p.looks).map((h, i) => { if (!seen.has(h)) { seen.set(h, pick.length); pick.push(i * stepOf); } return seen.get(h); });
console.log(`${total} frames, ${pick.length} different pictures (${since()})`);
const inputProps = {scenes, pick}, composition = await selectComposition({...base, id: "Episode", inputProps});
let last = 0;
await renderFrames({...base, composition, inputProps, frameRange: [0, pick.length - 1], outputDir: dir, imageFormat: "jpeg", jpegQuality: 93, concurrency: cores, muted: true, imageSequencePattern: "[frame].[ext]", onStart: () => {}, onFrameUpdate: (n) => { if (n - last >= 500) { last = n; console.log(`${n} pictures (${since()})`); } }});
const notes = new Map(parts.flatMap((p) => p.notes).map((x) => [JSON.stringify(x), x]));
writeFileSync(path.join(dir, "film.json"), JSON.stringify({total, step: stepOf, show, notes: [...notes.values()]}));
console.log(`pictures done (${since()})`);
await new Promise((ok) => setTimeout(ok, 300)); await base.puppeteerInstance.close({silent: true}).catch(() => {}); process.exit(0);
