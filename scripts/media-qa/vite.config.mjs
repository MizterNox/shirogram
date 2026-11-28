import { fileURLToPath } from "node:url";
export default {
  root: fileURLToPath(new URL("./", import.meta.url)),
  publicDir: false,
  build: {
    outDir: fileURLToPath(
      new URL("../../../../work/media-qa-build/", import.meta.url),
    ),
    emptyOutDir: false,
  },
};
