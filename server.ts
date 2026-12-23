import dotenv from "dotenv";
import express, { type Request as ExpressRequest, type Response as ExpressResponse } from "express";
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";
import { POST as chatPost } from "./src/server/api/chat.ts";
import { GET as modelsGet } from "./src/server/api/models.ts";
import { POST as fetchPost } from "./src/server/api/fetch.ts";

dotenv.config({ path: ".env.local" });
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === "production";

function toWebHeaders(req: ExpressRequest): Headers {
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const v of value) headers.append(key, v);
    } else {
      headers.set(key, value);
    }
  }
  return headers;
}

function toWebRequest(req: ExpressRequest, controller: AbortController): Request {
  const proto = (req.headers["x-forwarded-proto"] as string | undefined) || req.protocol || "http";
  const host = req.headers.host || `127.0.0.1:${PORT}`;
  const url = `${proto}://${host}${req.originalUrl}`;
  const headers = toWebHeaders(req);

  const init: RequestInit & { duplex?: "half" } = {
    method: req.method,
    headers,
    signal: controller.signal,
  };

  if (req.method !== "GET" && req.method !== "HEAD") {
    if (req.body !== undefined && typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
      const bodyStr = JSON.stringify(req.body);
      headers.set("content-type", "application/json");
      headers.delete("content-length");
      init.body = bodyStr;
    } else if (typeof req.body === "string" || Buffer.isBuffer(req.body)) {
      init.body = req.body as BodyInit;
    }
  }

  return new Request(url, init);
}

async function sendWebResponse(webRes: Response, res: ExpressResponse): Promise<void> {
  res.status(webRes.status);
  webRes.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (lower === "transfer-encoding" || lower === "content-encoding") return;
    res.setHeader(key, value);
  });

  if (!webRes.body) {
    res.end();
    return;
  }

  res.flushHeaders?.();
  const nodeStream = Readable.fromWeb(webRes.body as unknown as import("node:stream/web").ReadableStream);
  nodeStream.on("error", () => {
    if (!res.writableEnded) res.end();
  });
  nodeStream.pipe(res);
}

function wrapHandler(handler: (req: Request) => Promise<Response>) {
  return async (req: ExpressRequest, res: ExpressResponse) => {
    const controller = new AbortController();
    res.on("close", () => {
      if (!res.writableEnded) controller.abort();
    });
    try {
      const webReq = toWebRequest(req, controller);
      const webRes = await handler(webReq);
      await sendWebResponse(webRes, res);
    } catch (error) {
      if (!res.headersSent) {
        res.status(500).json({
          error: error instanceof Error ? error.message : "Internal server error",
        });
      } else if (!res.writableEnded) {
        res.end();
      }
    }
  };
}

async function startServer() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "15mb" }));

  app.get("/api/models", wrapHandler(modelsGet));
  app.post("/api/chat", wrapHandler(chatPost));
  app.post("/api/tools/fetch", wrapHandler(fetchPost));

  app.get("/aurora-source.zip", (_req, res) => {
    const zipPath = path.resolve(__dirname, "public", "aurora-source.zip");
    if (!fs.existsSync(zipPath)) {
      res.status(404).json({ error: "Archive not found." });
      return;
    }
    res.download(zipPath, "aurora-source.zip");
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((req, res, next) => {
        if (req.path.startsWith("/api/")) return next();
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Aurora running on http://localhost:${PORT} (${isProd ? "production" : "development"})`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
