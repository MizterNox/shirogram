// Reproducible, synthetic near-limit fixture. Local measurements are not Edge limits.
import { Image } from "imagescript";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import {
  dimensions,
  sanitizeImage,
} from "../supabase/functions/media/image.ts";

if (process.argv[2] === "--measure") {
  const bytes = await readFile(process.argv[3]);
  assert(bytes.length <= 8 * 1024 * 1024);
  const start = performance.now();
  const before = process.cpuUsage();
  const output = await sanitizeImage(bytes, "image/jpeg", Image);
  const elapsedMs = performance.now() - start;
  const cpu = process.cpuUsage(before);
  assert.deepEqual(dimensions(output, "image/jpeg"), [2048, 1536]);
  await writeFile(process.argv[4], output);
  console.log(
    JSON.stringify({
      inputBytes: bytes.length,
      outputBytes: output.length,
      inputDimensions: dimensions(bytes, "image/jpeg"),
      outputDimensions: dimensions(output, "image/jpeg"),
      elapsedMs: Math.round(elapsedMs),
      cpuMs: Math.round((cpu.user + cpu.system) / 1000),
      processPeakRssMiB: Math.round(process.resourceUsage().maxRSS / 1024),
    }),
  );
} else {
  const directory = resolve(process.argv[2] || "../../work/phase2-images");
  await mkdir(directory, { recursive: true });
  const image = new Image(4000, 3000);
  const bitmap = image.bitmap;
  let seed = 20261128;
  for (let i = 0; i < bitmap.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    bitmap[i] = seed >>> 24;
    bitmap[i + 1] = (seed >>> 16) & 255;
    bitmap[i + 2] = (seed >>> 8) & 255;
    bitmap[i + 3] = 255;
  }
  let bytes, quality;
  for (quality of [85, 80, 75, 70]) {
    bytes = await image.encodeJPEG({
      quality,
      gainMap: false,
      background: 0xffffffff,
    });
    if (bytes.length <= 8 * 1024 * 1024) break;
  }
  assert(
    bytes && bytes.length > 4 * 1024 * 1024 && bytes.length <= 8 * 1024 * 1024,
    "Fixture must exercise a large input within the upload limit",
  );
  const fixture = join(directory, "complex-12mp.jpg");
  await writeFile(fixture, bytes);
  const run = spawnSync(
    process.execPath,
    [
      "--experimental-strip-types",
      fileURLToPath(import.meta.url),
      "--measure",
      fixture,
      join(directory, "complex-12mp-clean.jpg"),
    ],
    { encoding: "utf8", timeout: 60000 },
  );
  if (run.status !== 0) throw new Error(run.stderr || "Image benchmark failed");
  const metrics = {
    environment: "local-node-isolated-process",
    synthetic: true,
    seed: 20261128,
    jpegQuality: quality,
    ...JSON.parse(run.stdout),
  };
  await writeFile(
    join(directory, "metrics.json"),
    JSON.stringify(metrics, null, 2) + "\n",
  );
  console.log(JSON.stringify(metrics));
}
