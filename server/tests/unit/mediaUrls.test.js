import "../helpers/testEnv.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isSafeImageUrl, parseVideoUrl } from "../../src/utils/mediaUrls.js";

describe("safe media URLs", () => {
  it("accepts https images on public domains only", () => {
    assert.equal(isSafeImageUrl("https://images.example.org/quake.jpg"), true);
    for (const bad of [
      "http://images.example.org/a.jpg",
      "javascript:alert(1)",
      "data:image/png;base64,AAAA",
      "https://localhost/a.png",
      "https://127.0.0.1/a.png",
      "https://user:pass@example.org/a.png",
      "not a url",
      `https://example.org/${"a".repeat(2050)}`,
    ]) {
      assert.equal(isSafeImageUrl(bad), false, bad);
    }
  });

  it("recognises YouTube, Vimeo and video files", () => {
    assert.deepEqual(parseVideoUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ"), { provider: "youtube", id: "dQw4w9WgXcQ" });
    assert.deepEqual(parseVideoUrl("https://youtu.be/dQw4w9WgXcQ"), { provider: "youtube", id: "dQw4w9WgXcQ" });
    assert.deepEqual(parseVideoUrl("https://www.youtube.com/embed/dQw4w9WgXcQ"), { provider: "youtube", id: "dQw4w9WgXcQ" });
    assert.deepEqual(parseVideoUrl("https://vimeo.com/123456789"), { provider: "vimeo", id: "123456789" });
    assert.equal(parseVideoUrl("https://cdn.example.org/drill.mp4").provider, "file");
  });

  it("rejects anything else", () => {
    for (const bad of [
      "http://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "https://www.youtube.com/watch?v=short",
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ&v=<script>",
      "https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ",
      "https://vimeo.com/channels/staffpicks",
      "https://example.org/video.html",
      "https://example.org/video.mp4.exe",
    ]) {
      assert.equal(parseVideoUrl(bad), null, bad);
    }
  });
});
