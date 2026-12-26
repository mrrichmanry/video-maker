// node stills.mjs props.json outdir [scale] [frames]   one late frame of every scene (or the frames asked for: 24,48,96), so mistakes show before the long render
import {readFileSync} from "node:fs";
import {cpus} from "node:os";
import path from "node:path";
import {bundle} from "@remotion/bundler";
import {openBrowser, renderStill, selectComposition} from "@remotion/renderer";

const [propsFile, dir, scale = "0.3334", list] = process.argv.slice(2), id = list === "thumb" ? "Thumb" : "Episode";
const inputProps = JSON.parse(readFileSync(propsFile, "utf8"));
const serveUrl = await bundle({entryPoint: path.resolve("src/index.jsx")});
const browser = await openBrowser("chrome", {browserExecutable: process.env.BROWSER || null, logLevel: "error", chromiumOptions: (inputProps.scenes || []).some((s) => s.type === "three") ? {gl: "swangle"} : {}});
const composition = await selectComposition({serveUrl, id, inputProps, puppeteerInstance: browser, logLevel: "error"});
const jobs = id === "Thumb" ? [0] : list ? list.split(",").map(Number) : inputProps.scenes.map((s) => Math.round((s.start + s.dur) * 24) - 5);
const names = jobs.map((frame, i) => ({frame, i}));
await Promise.all(Array.from({length: cpus().length}, async () => {
  for (let j; (j = names.shift()); ) {
    await renderStill({composition, serveUrl, inputProps, frame: Math.min(j.frame, composition.durationInFrames - 1), scale: Number(scale), logLevel: "error", ...(id === "Thumb" ? {imageFormat: "png"} : {imageFormat: "jpeg", jpegQuality: 90}),
      puppeteerInstance: browser, output: path.join(dir, id === "Thumb" ? "thumb.png" : `f${String(j.i).padStart(3, "0")}.jpg`)});
  }
}));
await browser.close({silent: true});
