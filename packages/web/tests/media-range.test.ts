import { expect, mock, test } from "bun:test";

/** Avancer dans une vidéo : le serveur doit répondre par la plage demandée. */
const asked: (string | undefined)[] = [];
mock.module("../src/api/lib/media-storage", () => ({
  MEDIA_BUCKET: "b",
  mediaClient: {
    send: async (cmd: { input: { Range?: string } }) => {
      asked.push(cmd.input.Range);
      if (cmd.input.Range === "bytes=999-") throw Object.assign(new Error("x"), { name: "InvalidRange" });
      return { Body: { transformToWebStream: () => new Blob(["abc"]).stream() }, ContentLength: 3, ...(cmd.input.Range ? { ContentRange: "bytes 2-4/10" } : {}) };
    },
  },
}));
const { openMedia } = await import("../src/api/lib/media-range");

test("le son se lit en entier ou par plage", async () => {
  const all = await openMedia(undefined, "k", "audio/mpeg");
  expect([all.status, all.headers.get("accept-ranges"), all.headers.get("content-range")]).toEqual([200, "bytes", null]);
  const part = await openMedia("bytes=2-4", "k", "audio/mpeg");
  expect([part.status, part.headers.get("content-range")]).toEqual([206, "bytes 2-4/10"]);
  expect((await openMedia("bytes=999-", "k", "audio/mpeg")).status).toBe(416);
  await openMedia("n'importe quoi", "k", "audio/mpeg");
  expect(asked.at(-1)).toBeUndefined();
});
