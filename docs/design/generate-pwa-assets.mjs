#!/usr/bin/env node
// Sinh lại toàn bộ PNG biểu tượng, màn chờ và favicon.ico của Kinetiq từ SVG nguồn.
//
// Chạy từ gốc repo trên macOS:  node docs/design/generate-pwa-assets.mjs
//
// Không cần phụ thuộc npm: `sips` (có sẵn trên macOS) vẽ SVG thành PNG, còn Node (chỉ dùng
// node:zlib, node:fs, node:child_process) bỏ kênh alpha, kiểm nền đặc và đóng gói favicon.ico.
// iOS không hỗ trợ nền trong suốt cho apple-touch-icon, nên mọi PNG ra là RGB 8 bit không alpha;
// script dừng với lỗi nếu gặp điểm ảnh nào không đục hoàn toàn.

import { Buffer } from "node:buffer";
import { execFileSync } from "node:child_process";
import console from "node:console";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { deflateSync, inflateSync } from "node:zlib";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const PUBLIC = join(ROOT, "apps/web/public");
const ICON_SVG = join(PUBLIC, "icons/icon.svg");
const MASKABLE_SVG = join(PUBLIC, "icons/icon-maskable.svg");
const BG = [0x0a, 0x0c, 0x0f]; // --color-bg

const ICONS = [
  { out: "icons/apple-touch-icon-180.png", src: ICON_SVG, size: 180 },
  { out: "icons/apple-touch-icon-167.png", src: ICON_SVG, size: 167 },
  { out: "icons/apple-touch-icon-152.png", src: ICON_SVG, size: 152 },
  { out: "icons/apple-touch-icon-120.png", src: ICON_SVG, size: 120 },
  { out: "icons/icon-192.png", src: ICON_SVG, size: 192 },
  { out: "icons/icon-512.png", src: ICON_SVG, size: 512 },
  { out: "icons/icon-maskable-192.png", src: MASKABLE_SVG, size: 192 },
  { out: "icons/icon-maskable-512.png", src: MASKABLE_SVG, size: 512 },
  { out: "icons/favicon-32.png", src: ICON_SVG, size: 32 },
  { out: "icons/favicon-16.png", src: ICON_SVG, size: 16 },
];

// Màn chờ chiều dọc @3x. Biểu tượng rộng 32% chiều ngang màn, đặt chính giữa.
const SPLASHES = [
  { out: "splash/splash-1206x2622.png", width: 1206, height: 2622 }, // iPhone 16 Pro, 402×874 pt
  { out: "splash/splash-1290x2796.png", width: 1290, height: 2796 }, // iPhone 15 Pro Max, 430×932 pt
];
const SPLASH_ICON_RATIO = 0.32;

// ---------- PNG: đọc RGBA/RGB 8 bit, ghi RGB 8 bit ----------

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

function decodePng(buf, file) {
  if (!buf.subarray(0, 8).equals(PNG_SIGNATURE)) throw new Error(`${file}: không phải PNG`);
  let offset = 8;
  let header;
  const idat = [];
  while (offset < buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.toString("ascii", offset + 4, offset + 8);
    const data = buf.subarray(offset + 8, offset + 8 + length);
    if (type === "IHDR") {
      header = {
        width: data.readUInt32BE(0),
        height: data.readUInt32BE(4),
        bitDepth: data[8],
        colorType: data[9],
        interlace: data[12],
      };
    } else if (type === "IDAT") idat.push(data);
    else if (type === "IEND") break;
    offset += 12 + length;
  }
  const { width, height, bitDepth, colorType, interlace } = header;
  const channels = { 2: 3, 6: 4 }[colorType];
  if (bitDepth !== 8 || !channels || interlace !== 0) {
    throw new Error(`${file}: chỉ hỗ trợ PNG 8 bit RGB/RGBA không xen kẽ`);
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? pixels[y * stride + x - channels] : 0;
      const b = y > 0 ? pixels[(y - 1) * stride + x] : 0;
      const c = x >= channels && y > 0 ? pixels[(y - 1) * stride + x - channels] : 0;
      const predictor = [0, a, b, (a + b) >> 1, paeth(a, b, c)][filter];
      if (predictor === undefined) throw new Error(`${file}: bộ lọc PNG lạ ${filter}`);
      pixels[y * stride + x] = (line[x] + predictor) & 0xff;
    }
  }
  return { width, height, channels, pixels };
}

function encodeOpaqueRgbPng({ width, height, channels, pixels }, file) {
  const rows = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    rows[y * (width * 3 + 1)] = 0; // bộ lọc None
    for (let x = 0; x < width; x++) {
      const src = (y * width + x) * channels;
      if (channels === 4 && pixels[src + 3] !== 255) {
        throw new Error(`${file}: điểm ảnh (${x}, ${y}) không đục; nguồn SVG phải có nền đặc`);
      }
      pixels.copy(rows, y * (width * 3 + 1) + 1 + x * 3, src, src + 3);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // truecolor, không alpha
  return Buffer.concat([
    PNG_SIGNATURE,
    chunk("IHDR", ihdr),
    chunk("sRGB", Buffer.from([0])),
    chunk("IDAT", deflateSync(rows, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function assertBackgroundCorner(image, file) {
  const { pixels, channels } = image;
  const diff = Math.max(...BG.map((v, i) => Math.abs(pixels[i] - v)));
  if (diff > 2) {
    const got = [...pixels.subarray(0, channels)].join(",");
    throw new Error(`${file}: góc trên trái là ${got}, cần nền #0a0c0f`);
  }
}

// ---------- Vẽ ----------

function rasterize(svgPath, width, height, outPath) {
  const tmp = `${outPath}.sips.png`;
  execFileSync("sips", ["-s", "format", "png", "-z", String(height), String(width), svgPath, "--out", tmp], {
    stdio: "ignore",
  });
  const image = decodePng(readFileSync(tmp), relative(ROOT, outPath));
  rmSync(tmp);
  if (image.width !== width || image.height !== height) {
    throw new Error(`${outPath}: sips trả ${image.width}×${image.height}, cần ${width}×${height}`);
  }
  assertBackgroundCorner(image, relative(ROOT, outPath));
  writeFileSync(outPath, encodeOpaqueRgbPng(image, relative(ROOT, outPath)));
}

function splashSvg(width, height) {
  const mark = readFileSync(ICON_SVG, "utf8").match(/<g id="mark">[\s\S]*?\n {2}<\/g>/)?.[0];
  if (!mark) throw new Error('icon.svg thiếu nhóm <g id="mark">');
  const size = Math.round(width * SPLASH_ICON_RATIO);
  const x = Math.round((width - size) / 2);
  const y = Math.round((height - size) / 2);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="#0a0c0f"/>
  <svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 1024 1024">${mark}</svg>
</svg>
`;
}

function buildIco(pngPaths) {
  const images = pngPaths.map((p) => readFileSync(p));
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // loại: icon
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach((img, i) => {
    const size = img.readUInt32BE(16);
    const entry = 6 + 16 * i;
    header[entry] = size >= 256 ? 0 : size;
    header[entry + 1] = size >= 256 ? 0 : size;
    header.writeUInt16LE(1, entry + 4); // mặt phẳng màu
    header.writeUInt16LE(24, entry + 6); // bit mỗi điểm ảnh
    header.writeUInt32LE(img.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += img.length;
  });
  return Buffer.concat([header, ...images]);
}

function sipsSize(file) {
  const out = execFileSync("sips", ["-g", "pixelWidth", "-g", "pixelHeight", "-g", "hasAlpha", file], {
    encoding: "utf8",
  });
  const get = (key) => out.match(new RegExp(`${key}: (\\S+)`))?.[1];
  return { width: get("pixelWidth"), height: get("pixelHeight"), alpha: get("hasAlpha") };
}

// ---------- Chạy ----------

if (process.platform !== "darwin") {
  console.error("Script cần `sips` của macOS.");
  process.exit(1);
}

const outputs = [];
for (const { out, src, size } of ICONS) {
  rasterize(src, size, size, join(PUBLIC, out));
  outputs.push(out);
}

const work = mkdtempSync(join(tmpdir(), "kinetiq-splash-"));
try {
  for (const { out, width, height } of SPLASHES) {
    const svg = join(work, `splash-${width}x${height}.svg`);
    writeFileSync(svg, splashSvg(width, height));
    rasterize(svg, width, height, join(PUBLIC, out));
    outputs.push(out);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

writeFileSync(
  join(PUBLIC, "icons/favicon.ico"),
  buildIco([join(PUBLIC, "icons/favicon-16.png"), join(PUBLIC, "icons/favicon-32.png")]),
);

console.log("| Tệp | Rộng | Cao | Alpha |");
console.log("|---|---|---|---|");
for (const out of outputs) {
  const { width, height, alpha } = sipsSize(join(PUBLIC, out));
  console.log(`| \`apps/web/public/${out}\` | ${width} | ${height} | ${alpha} |`);
}
console.log("| `apps/web/public/icons/favicon.ico` | 16 + 32 | 16 + 32 | không |");
