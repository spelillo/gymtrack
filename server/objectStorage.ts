import fs from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { pipeline } from "stream/promises";
import type { Request, Response } from "express";

const OBJECT_ROUTE_PREFIX = "/objects/uploads/";
const DEFAULT_UPLOADS_DIR = path.resolve(process.cwd(), "data", "uploads");
const UPLOAD_URL_TTL_MS = 15 * 60 * 1000;

type PendingUpload = {
  objectId: string;
  objectPath: string;
  filePath: string;
  expiresAt: number;
};

const pendingUploads = new Map<string, PendingUpload>();

export class ObjectNotFoundError extends Error {
  constructor() {
    super("Object not found");
    this.name = "ObjectNotFoundError";
    Object.setPrototypeOf(this, ObjectNotFoundError.prototype);
  }
}

export class InvalidUploadTokenError extends Error {
  constructor() {
    super("Invalid or expired upload token");
    this.name = "InvalidUploadTokenError";
    Object.setPrototypeOf(this, InvalidUploadTokenError.prototype);
  }
}

export class ObjectStorageService {
  private getUploadsDir(): string {
    return path.resolve(process.env.UPLOADS_DIR || DEFAULT_UPLOADS_DIR);
  }

  private getMetadataPath(filePath: string): string {
    return `${filePath}.json`;
  }

  private pruneExpiredUploads() {
    const now = Date.now();
    for (const [token, pendingUpload] of pendingUploads.entries()) {
      if (pendingUpload.expiresAt <= now) {
        pendingUploads.delete(token);
      }
    }
  }

  private async ensureUploadsDir() {
    await fs.promises.mkdir(this.getUploadsDir(), { recursive: true });
  }

  private getFilePathForObjectPath(objectPath: string): string {
    if (!objectPath.startsWith(OBJECT_ROUTE_PREFIX)) {
      throw new ObjectNotFoundError();
    }

    const objectId = objectPath.slice(OBJECT_ROUTE_PREFIX.length);
    if (!/^[a-zA-Z0-9-]+$/.test(objectId)) {
      throw new ObjectNotFoundError();
    }

    return path.join(this.getUploadsDir(), objectId);
  }

  async createUploadTarget(): Promise<{ uploadURL: string; objectPath: string }> {
    await this.ensureUploadsDir();
    this.pruneExpiredUploads();

    const objectId = randomUUID();
    const uploadToken = randomUUID();
    const objectPath = `${OBJECT_ROUTE_PREFIX}${objectId}`;
    const filePath = this.getFilePathForObjectPath(objectPath);

    pendingUploads.set(uploadToken, {
      objectId,
      objectPath,
      filePath,
      expiresAt: Date.now() + UPLOAD_URL_TTL_MS,
    });

    const params = new URLSearchParams({ objectPath });
    return {
      uploadURL: `/api/objects/upload/${uploadToken}?${params.toString()}`,
      objectPath,
    };
  }

  async saveUploadedObject(uploadToken: string, req: Request): Promise<{ objectPath: string }> {
    await this.ensureUploadsDir();
    this.pruneExpiredUploads();

    const pendingUpload = pendingUploads.get(uploadToken);
    if (!pendingUpload || pendingUpload.expiresAt <= Date.now()) {
      pendingUploads.delete(uploadToken);
      throw new InvalidUploadTokenError();
    }

    await pipeline(req, fs.createWriteStream(pendingUpload.filePath));

    const metadata = {
      contentType: req.headers["content-type"] || "application/octet-stream",
      contentLength: req.headers["content-length"] || null,
      uploadedAt: new Date().toISOString(),
    };

    await fs.promises.writeFile(
      this.getMetadataPath(pendingUpload.filePath),
      JSON.stringify(metadata, null, 2),
      "utf8",
    );

    pendingUploads.delete(uploadToken);
    return { objectPath: pendingUpload.objectPath };
  }

  async downloadObject(objectPath: string, res: Response, cacheTtlSec: number = 3600) {
    const filePath = this.getFilePathForObjectPath(objectPath);

    try {
      await fs.promises.access(filePath, fs.constants.R_OK);
    } catch {
      throw new ObjectNotFoundError();
    }

    let contentType = "application/octet-stream";
    try {
      const metadataRaw = await fs.promises.readFile(this.getMetadataPath(filePath), "utf8");
      const metadata = JSON.parse(metadataRaw) as { contentType?: string };
      contentType = metadata.contentType || contentType;
    } catch {
      // Metadata is optional; fall back to a generic content type.
    }

    const stats = await fs.promises.stat(filePath);
    res.set({
      "Content-Type": contentType,
      "Content-Length": stats.size.toString(),
      "Cache-Control": `public, max-age=${cacheTtlSec}`,
    });

    fs.createReadStream(filePath).pipe(res);
  }

  normalizeObjectEntityPath(rawPath: string): string {
    if (!rawPath) {
      return rawPath;
    }

    if (rawPath.startsWith(OBJECT_ROUTE_PREFIX)) {
      return rawPath;
    }

    try {
      const parsedUrl = new URL(rawPath, "http://localhost");
      const objectPath = parsedUrl.searchParams.get("objectPath");
      if (objectPath?.startsWith(OBJECT_ROUTE_PREFIX)) {
        return objectPath;
      }

      if (parsedUrl.pathname.startsWith(OBJECT_ROUTE_PREFIX)) {
        return parsedUrl.pathname;
      }
    } catch {
      // If URL parsing fails, fall through and return the raw path.
    }

    return rawPath;
  }
}
