// node thumbs.mjs jobs.json outdir   renders many thumbnails (1280x720 PNG) with one bundle and one browser
import {readFileSync} from "node:fs";
import {cpus} from "node:os";
import path from "node:path";
import {bundle} from "@remotion/bundler";
import {openBrowser, renderStill, selectComposition} from "@remotion/renderer";

const [jobsFile, dir] = process.argv.slice(2);
const jobs = JSON.parse(readFileSync(jobsFile, "utf8"));
const serveUrl = await bundle({entryPoint: path.resolve("src/index.jsx")});
const browser = await openBrowser("chrome", {browserExecutable: process.env.BROWSER || null, logLevel: "error"});
const composition = await selectComposition({serveUrl, id: "Thumb", inputProps: jobs[0].props, puppeteerInstance: browser, logLevel: "error"});
const queue = [...jobs];
await Promise.all(Array.from({length: Math.max(1, cpus().length)}, async () => {
  for (let j; (j = queue.shift()); ) {
    await renderStill({composition: {...composition, props: j.props}, serveUrl, inputProps: j.props, frame: 0, scale: 2 / 3, imageFormat: "png", logLevel: "error",
      puppeteerInstance: browser, output: path.join(dir, j.out)});
    console.log("made", j.out);
  }
}));
await browser.close({silent: true});
