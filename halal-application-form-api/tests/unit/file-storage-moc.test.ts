import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openFile, storageDriver, storeFile } from "../../src/utils/file-storage";

const MOC_ENV = {
  MOC_STORAGE_URL: "https://mos.example.test/",
  MOC_STORAGE_ACCESS_KEY: "AKIA-TEST",
  MOC_STORAGE_SECRET_KEY: "secret",
  MOC_STORAGE_BUCKET: "bucket-slug",
};

const saved: Record<string, string | undefined> = {};
let tmp: string;

beforeEach(() => {
  for (const k of [...Object.keys(MOC_ENV), "FILE_STORAGE"]) saved[k] = process.env[k];
  Object.assign(process.env, MOC_ENV);
  delete process.env.FILE_STORAGE;
  tmp = path.join(os.tmpdir(), `moc-test-${process.pid}-${Date.now()}.pdf`);
  fs.writeFileSync(tmp, "%PDF-1.4 test");
});

afterEach(() => {
  for (const [k, v] of Object.entries(saved)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  vi.unstubAllGlobals();
  fs.rmSync(tmp, { force: true });
});

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("MOC Object Storage driver", () => {
  it("is chosen when the MOC_STORAGE_* variables are set and FILE_STORAGE is not", () => {
    expect(storageDriver()).toBe("moc");
    process.env.FILE_STORAGE = "gridfs";
    expect(storageDriver()).toBe("gridfs");
    process.env.FILE_STORAGE = "";
    delete process.env.MOC_STORAGE_SECRET_KEY;
    expect(storageDriver()).toBe("gridfs");
  });

  it('uploads in the multipart field "files" with the key headers and keeps the media slug', async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) =>
      json(201, {
        status: "ok",
        uploads: [{ slug: "media-123", url: "https://x/y.pdf" }],
        failures: [],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const stored = await storeFile(tmp, "abc.pdf", "application/pdf");

    expect(stored).toEqual({
      storage: "moc",
      storage_id: null,
      path: null,
      remote_id: "media-123",
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://mos.example.test/api/external/upload");
    expect(init?.headers).toMatchObject({
      "x-access-key": "AKIA-TEST",
      "x-secret-key": "secret",
      "x-bucket-slug": "bucket-slug",
    });
    const form = init?.body as FormData;
    const file = form.get("files") as File;
    expect(file.name).toBe("abc.pdf");
    expect(await file.text()).toBe("%PDF-1.4 test");
  });

  it("fails with the server's reason when the file is rejected (201 with failures)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json(201, {
          status: "ok",
          uploads: [],
          failures: [{ filename: "abc.pdf", reason: "Bucket storage quota exceeded." }],
        }),
      ),
    );
    await expect(storeFile(tmp, "abc.pdf", "application/pdf")).rejects.toThrow(
      "Bucket storage quota exceeded.",
    );
  });

  it("fails on wrong keys", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json(401, { message: "Invalid API credentials.", statusCode: 401 })),
    );
    await expect(storeFile(tmp, "abc.pdf", "application/pdf")).rejects.toThrow(
      "(401): Invalid API credentials.",
    );
  });

  it("downloads by media slug, and returns null when the file is gone", async () => {
    const fetchMock = vi.fn(async (url: string) =>
      url.includes("gone")
        ? json(404, { message: "Media not found in this bucket." })
        : new Response("file bytes", { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const stream = await openFile({
      key: "k",
      filename: "abc.pdf",
      original_name: "a.pdf",
      storage: "moc",
      remote_id: "media 123",
    });
    const chunks: Buffer[] = [];
    for await (const c of stream!) chunks.push(Buffer.from(c));
    expect(Buffer.concat(chunks).toString()).toBe("file bytes");
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://mos.example.test/api/external/download?mediaSlug=media%20123",
    );

    expect(
      await openFile({
        key: "k",
        filename: "abc.pdf",
        original_name: "a.pdf",
        storage: "moc",
        remote_id: "gone",
      }),
    ).toBeNull();
  });
});
