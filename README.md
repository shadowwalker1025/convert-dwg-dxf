# DWG to DXF API (JavaScript)

This project provides a Node.js API endpoint intended for DWG to DXF conversion using `@mlightcad/libredwg-web`.

## Project structure

- `server.js` - app bootstrap (env, host/port, route mounting)
- `app/routes/conversionRoutes.js` - HTTP routes and request validation
- `app/services/dwgConverterService.js` - DWG to DXF conversion logic and wasm loading
- `wasm/` - custom libredwg wasm build files

## Current status

This server is configured to use a custom wasm build from `./wasm`.

What this server does:

- Accepts `.dwg` uploads.
- Parses DWG with libredwg wasm.
- Writes and returns `.dxf` using `dwg_write_dxf_file` / `dwg_write_dxf_file_as`.

## Prerequisites

1. Node.js 18+ (Node 20 LTS recommended).
2. `@mlightcad/libredwg-web` installed via npm.

## Setup

1. Install dependencies:

```bash
npm install
```

2. Configure environment:

```bash
copy .env.example .env
```

3. Configure `.env` for your wasm build and target DXF version:

- `HOST=127.0.0.1`
- `LIBREDWG_WASM_JS_PATH=./wasm/libredwg-web.js`
- `DXF_VERSION=r2018`
- `OUTPUT_DXF_DIR=./outputDXF`

## Run

```bash
npm start
```

Server starts at `http://127.0.0.1:3000` by default.

If you see `Cannot POST /api/convert/dwg-to-dxf` in Postman, make sure you are calling `http://127.0.0.1:3000/...` and not another service on `localhost`.

## API

### Health check

- **GET** `/health`

Response:

```json
{ "status": "ok" }
```

### Convert DWG to DXF

- **POST** `/api/convert/dwg-to-dxf`
- Content type: `multipart/form-data`
- File field name: `file`

On successful conversion, the generated DXF is also persisted to the `outputDXF` folder (or the path configured in `OUTPUT_DXF_DIR`).

Example with `curl`:

```bash
curl -X POST "http://127.0.0.1:3000/api/convert/dwg-to-dxf" ^
  -H "accept: application/dxf" ^
  -F "file=@C:\path\to\drawing.dwg" ^
  --output drawing.dxf
```
