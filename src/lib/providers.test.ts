import test from "node:test";
import assert from "node:assert/strict";
import { providerFromModelId, toPublicModelId, toUpstreamModelId } from "./providers";
import { isBlockedHostname, validatePublicHttpUrl } from "./toolRuntime";
import { pageOfIndex, paginateItems } from "./pagination";

test("providerFromModelId resolves demo and prefixed providers", () => {
  assert.equal(providerFromModelId("aurora-demo"), "local");
  assert.equal(providerFromModelId("gpt-oss-120b:free"), "unorouter");
  assert.equal(providerFromModelId("literouter/deepseek-flash-thinking:free"), "literouter");
  assert.equal(providerFromModelId("openrouter/anthropic/claude-3.5-sonnet"), "openrouter");
  assert.equal(providerFromModelId("nvidia/meta/llama-3.1-70b-instruct:free"), "nvidia");
});

test("toPublicModelId and toUpstreamModelId round-trip nvidia free tag", () => {
  const pub = toPublicModelId("nvidia", "meta/llama-3.1-70b-instruct");
  assert.equal(pub, "nvidia/meta/llama-3.1-70b-instruct:free");
  assert.equal(toUpstreamModelId(pub), "meta/llama-3.1-70b-instruct");
});

test("toPublicModelId and toUpstreamModelId handle literouter prefix", () => {
  const pub = toPublicModelId("literouter", "deepseek-v3:free");
  assert.equal(pub, "literouter/deepseek-v3:free");
  assert.equal(toUpstreamModelId(pub), "deepseek-v3:free");
});

test("isBlockedHostname blocks loopback, private, and metadata hosts", () => {
  assert.equal(isBlockedHostname("localhost"), true);
  assert.equal(isBlockedHostname("127.0.0.1"), true);
  assert.equal(isBlockedHostname("169.254.169.254"), true);
  assert.equal(isBlockedHostname("10.0.0.5"), true);
  assert.equal(isBlockedHostname("192.168.1.1"), true);
  assert.equal(isBlockedHostname("172.16.0.1"), true);
  assert.equal(isBlockedHostname("[::1]"), true);
  assert.equal(isBlockedHostname("metadata.google.internal"), true);
  assert.equal(isBlockedHostname("example.com"), false);
  assert.equal(isBlockedHostname("api.openrouter.ai"), false);
});

test("validatePublicHttpUrl rejects non-http protocols and local URLs", () => {
  assert.equal(validatePublicHttpUrl("file:///etc/passwd").ok, false);
  assert.equal(validatePublicHttpUrl("http://127.0.0.1:3000/api/models").ok, false);
  assert.equal(validatePublicHttpUrl("https://example.com/docs").ok, true);
});

test("paginateItems slices 100-item pages cleanly and clamps bounds", () => {
  const items = Array.from({ length: 245 }, (_, i) => i + 1);
  const p0 = paginateItems(items, 0, 100);
  assert.equal(p0.items.length, 100);
  assert.equal(p0.startIndex, 1);
  assert.equal(p0.endIndex, 100);
  assert.equal(p0.totalPages, 3);
  assert.equal(p0.hasPrev, false);
  assert.equal(p0.hasNext, true);

  const p2 = paginateItems(items, 99, 100);
  assert.equal(p2.page, 2);
  assert.equal(p2.items.length, 45);
  assert.equal(p2.startIndex, 201);
  assert.equal(p2.endIndex, 245);
  assert.equal(p2.hasPrev, true);
  assert.equal(p2.hasNext, false);

  const empty = paginateItems([], 0, 100);
  assert.equal(empty.totalPages, 1);
  assert.equal(empty.startIndex, 0);
  assert.equal(empty.endIndex, 0);
  assert.equal(pageOfIndex(0, 100), 0);
  assert.equal(pageOfIndex(100, 100), 1);
  assert.equal(pageOfIndex(244, 100), 2);
  assert.equal(pageOfIndex(-1, 100), 0);
});
