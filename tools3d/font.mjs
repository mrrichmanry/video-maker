// node tools3d/font.mjs in.woff out.json   turns a font into three.js typeface JSON (for extruded 3D titles)
import {readFileSync, writeFileSync} from "node:fs";
import opentype from "opentype.js";
const [src, out] = process.argv.slice(2);
const buf = readFileSync(src), font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const glyphs = {}, r = (v) => Math.round(v);
for (let i = 0; i < font.glyphs.length; i++) {
  const g = font.glyphs.get(i);
  for (const u of g.unicodes || []) {
    const o = [];
    for (const c of g.path.commands) {
      if (c.type === "M") o.push("m", r(c.x), r(c.y));
      else if (c.type === "L") o.push("l", r(c.x), r(c.y));
      else if (c.type === "Q") o.push("q", r(c.x), r(c.y), r(c.x1), r(c.y1));
      else if (c.type === "C") o.push("b", r(c.x), r(c.y), r(c.x1), r(c.y1), r(c.x2), r(c.y2));
    }
    const bb = g.getBoundingBox();
    glyphs[String.fromCodePoint(u)] = {ha: r(g.advanceWidth || 0), x_min: r(bb.x1), x_max: r(bb.x2), o: o.join(" ")};
  }
}
const h = font.tables.head;
writeFileSync(out, JSON.stringify({glyphs, familyName: font.names.fontFamily?.en || "font", ascender: font.ascender, descender: font.descender,
  underlinePosition: font.tables.post.underlinePosition, underlineThickness: font.tables.post.underlineThickness,
  boundingBox: {xMin: h.xMin, yMin: h.yMin, xMax: h.xMax, yMax: h.yMax}, resolution: font.unitsPerEm, original_font_information: {}}));
console.log(out, Object.keys(glyphs).length, "glyphs");
