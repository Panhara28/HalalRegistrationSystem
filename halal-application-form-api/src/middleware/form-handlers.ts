import { Request, Response, NextFunction } from "express";
import { IncomingForm } from "formidable";
import qs from "qs";
import { HTTP400Error } from "../utils/http-errors";

// Hard ceiling for any single uploaded file; formidable's own default is
// 200 MB. Individual endpoints may enforce something smaller.
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

// A formidable file, under the property names its major versions have used.
type RawFile = {
  size?: number;
  path?: string;
  filepath?: string;
  name?: string;
  originalFilename?: string;
  originalname?: string;
  newFilename?: string;
  type?: string;
  mimetype?: string;
  hash?: unknown;
  hashAlgorithm?: unknown;
  lastModifiedDate?: unknown;
};

// The single uploaded file as parse() leaves it on req.body.file.
export type UploadedFile = {
  size: number;
  path: string | null;
  name: string;
  newFilename: string;
  type: string;
  hash: unknown;
  lastModifiedDate: unknown;
};

export default class FormHandler {
  public parse(req: Request, res: Response, next: NextFunction) {
    const form = new IncomingForm({
      multiples: true,
      maxFileSize: MAX_UPLOAD_BYTES,
      maxFields: 50,
    });

    if (!req.headers["content-type"]?.includes("form-data")) {
      return next(new HTTP400Error("content-type must be form-data"));
    }

    form.parse(req, (error, fields, files) => {
      if (error) {
        const tooLarge = /maxFileSize/i.test(String(error?.message));
        return res.status(tooLarge ? 413 : 400).json({
          status: -1,
          message: tooLarge
            ? "File is too large. The limit is 10 MB."
            : "Could not read the uploaded form.",
        });
      }

      const normalizeFile = (raw: unknown): UploadedFile | null => {
        const file: RawFile | undefined = Array.isArray(raw) ? raw[0] : raw;
        if (!file) return null;
        return {
          size: file.size ?? 0,
          path: file.path ?? file.filepath ?? null,
          name: file.name ?? file.originalFilename ?? file.originalname ?? "",
          newFilename: file.newFilename ?? "",
          type: file.type ?? file.mimetype ?? "",
          hash: file.hash ?? file.hashAlgorithm ?? false,
          lastModifiedDate: file.lastModifiedDate ?? null,
        };
      };

      const normalizedFile = normalizeFile(files?.file);
      const data: Record<string, unknown> = { ...fields, ...files };
      if (normalizedFile) data.file = normalizedFile;
      req.body = { ...qs.parse(data as Record<string, string>) };

      return next();
    });
  }
}
