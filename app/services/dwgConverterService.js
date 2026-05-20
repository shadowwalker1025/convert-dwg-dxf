const path = require("path");
const fs = require("fs/promises");
const crypto = require("crypto");
const os = require("os");
const { pathToFileURL } = require("url");

const LIBREDWG_WASM_JS_PATH =
  process.env.LIBREDWG_WASM_JS_PATH ||
  path.resolve(process.cwd(), "wasm/libredwg-web.js");
const DXF_VERSION = process.env.DXF_VERSION || "r2018";
const OUTPUT_DXF_DIR =
  process.env.OUTPUT_DXF_DIR ||
  path.resolve(process.cwd(), "outputDXF");

let libredwgPromise;

async function convertDwgBufferToDxf(inputBuffer, originalName) {
  const fileId = crypto.randomUUID();
  const inputPath = `/tmp/${fileId}.dwg`;
  const outputPath = `/tmp/${fileId}.dxf`;

  let libredwg;
  let readResult;

  try {
    libredwg = await getLibredwgModule();
    libredwg.FS.writeFile(inputPath, new Uint8Array(inputBuffer));

    readResult = libredwg.dwg_read_file(inputPath);
    if (!readResult || readResult.error !== 0) {
      throw createHttpError(
        400,
        "Invalid or unsupported DWG file.",
        `libredwg error code: ${readResult ? readResult.error : "unknown"}`
      );
    }

    const dxfWriteFunction = getDxfWriteFunction(libredwg);
    if (!dxfWriteFunction) {
      throw createHttpError(
        501,
        "DXF conversion is not available in the current @mlightcad/libredwg-web build.",
        "Build libredwg-web with DXF write support and point LIBREDWG_WASM_JS_PATH to it."
      );
    }

    const writeError = writeDxfFile(libredwg, dxfWriteFunction, readResult.data, outputPath);
    if (writeError !== 0) {
      throw createHttpError(500, "DWG to DXF conversion failed.", `libredwg write error code: ${writeError}`);
    }

    const dxfData = libredwg.FS.readFile(outputPath, { encoding: "binary" });
    const baseName = path.parse(originalName).name;
    const uniqueName = `${baseName}-${Date.now()}-${fileId.slice(0, 8)}.dxf`;
    const persistedOutputPath = path.join(OUTPUT_DXF_DIR, uniqueName);

    await fs.mkdir(OUTPUT_DXF_DIR, { recursive: true });
    await fs.writeFile(persistedOutputPath, Buffer.from(dxfData));

    return {
      fileName: `${baseName}.dxf`,
      data: Buffer.from(dxfData),
      savedPath: persistedOutputPath
    };
  } finally {
    if (libredwg && readResult && readResult.data) {
      try {
        libredwg.dwg_free(readResult.data);
      } catch (_err) {
        // Ignore cleanup errors.
      }
    }

    if (libredwg) {
      try {
        libredwg.FS.unlink(inputPath);
      } catch (_err) {
        // Ignore cleanup errors.
      }

      try {
        libredwg.FS.unlink(outputPath);
      } catch (_err) {
        // Ignore cleanup errors.
      }
    }
  }
}

function writeDxfFile(libredwg, functionName, dwgDataPointer, outputPath) {
  if (functionName === "dwg_write_dxf_file_as") {
    return libredwg.dwg_write_dxf_file_as(outputPath, dwgDataPointer, DXF_VERSION, false, false);
  }

  return libredwg.dwg_write_dxf_file(outputPath, dwgDataPointer, false, false);
}

function getDxfWriteFunction(libredwg) {
  const candidates = [
    "dwg_write_dxf_file_as",
    "dwg_write_dxf_file",
    "dwg_write_dxf",
    "dxf_write_file",
    "dxf_write_data",
    "dwg_write_file"
  ];

  for (const functionName of candidates) {
    if (typeof libredwg[functionName] === "function") {
      return functionName;
    }
  }

  return null;
}

async function getLibredwgModule() {
  if (!libredwgPromise) {
    libredwgPromise = createLibredwgModule();
  }

  return libredwgPromise;
}

async function createLibredwgModule() {
  const originalModulePath = path.resolve(LIBREDWG_WASM_JS_PATH);
  const modulePath = await getImportableWasmModulePath(originalModulePath);
  const moduleUrl = pathToFileURL(modulePath).href;
  const importedModule = await import(moduleUrl);
  const createModule = importedModule.default || importedModule.createModule;

  if (typeof createModule !== "function") {
    throw new Error("Failed to load libredwg createModule function.");
  }

  const wasmDirectory = path.dirname(originalModulePath);
  return createModule({
    locateFile: (fileName) => path.join(wasmDirectory, fileName)
  });
}

async function getImportableWasmModulePath(modulePath) {
  if (path.extname(modulePath).toLowerCase() === ".mjs") {
    return modulePath;
  }

  const cacheKey = crypto
    .createHash("sha1")
    .update(modulePath)
    .digest("hex")
    .slice(0, 12);
  const tempModulePath = path.join(os.tmpdir(), `libredwg-web-${cacheKey}.mjs`);

  const [sourceStat, targetStat] = await Promise.all([
    fs.stat(modulePath),
    fs.stat(tempModulePath).catch(() => null)
  ]);

  if (!targetStat || sourceStat.mtimeMs > targetStat.mtimeMs) {
    await fs.copyFile(modulePath, tempModulePath);
  }

  return tempModulePath;
}

function createHttpError(statusCode, error, details) {
  const err = new Error(details || error);
  err.statusCode = statusCode;
  err.payload = { error, details };
  return err;
}

module.exports = {
  convertDwgBufferToDxf
};
