import { readFile, writeFile } from "node:fs/promises";

const encoded = await readFile(new URL("./og-image.png.base64", import.meta.url), "utf8");
const png = Buffer.from(encoded.trim(), "base64");
if (png.length < 1000 || png.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") {
  throw new Error("Social preview source is not a valid PNG");
}
await writeFile(new URL("../dist/og-image.png", import.meta.url), png);
console.log(`Generated dist/og-image.png (${png.length} bytes)`);
