function decodeEntities(html: string): string {
  return html
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function htmlToText(html: string): { title: string; text: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = decodeEntities((titleMatch?.[1] ?? "").replace(/\s+/g, " ").trim());
  let body = html;
  body = body.replace(/<script[\s\S]*?<\/script>/gi, " ");
  body = body.replace(/<style[\s\S]*?<\/style>/gi, " ");
  body = body.replace(/<noscript[\s\S]*?<\/noscript>/gi, " ");
  body = body.replace(/<!--[\s\S]*?-->/g, " ");
  body = body.replace(/<br\s*\/?>/gi, "\n");
  body = body.replace(/<\/(p|div|section|article|header|footer|li|h[1-6]|tr|blockquote|pre)>/gi, "\n");
  body = body.replace(/<li[^>]*>/gi, "- ");
  body = body.replace(/<[^>]+>/g, " ");
  body = decodeEntities(body);
  body = body
    .replace(/\r/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
  return { title, text: body };
}

const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const MAX_REDIRECTS = 5;

export function isBlockedHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!host) return true;
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "metadata.google.internal" ||
    host === "::1" ||
    host === "0:0:0:0:0:0:0:1"
  ) {
    return true;
  }

  // Block IPv6 private / link-local / mapped loopback
  if (host.includes(":")) {
    if (/^(fc|fd|fe80|ff|::)/i.test(host)) return true;
    const v4Mapped = host.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
    if (v4Mapped) return isBlockedHostname(v4Mapped[1]);
  }

  // Block IPv4 loopback, private, link-local, unspecified, carrier-grade NAT
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
  }

  return false;
}

export function validatePublicHttpUrl(rawUrl: string): { ok: true; url: URL } | { ok: false; error: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, error: `Invalid URL: ${rawUrl}` };
  }
  if (!/^https?:$/.test(parsed.protocol)) {
    return { ok: false, error: "Only http/https URLs are supported." };
  }
  if (isBlockedHostname(parsed.hostname)) {
    return { ok: false, error: "Blocked host: local and private network addresses are not allowed." };
  }
  return { ok: true, url: parsed };
}

async function readBodyCapped(res: Response, limit: number): Promise<{ buf: Buffer; truncated: boolean }> {
  if (!res.body) return { buf: Buffer.alloc(0), truncated: false };
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  let truncated = false;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      if (total + value.byteLength > limit) {
        const keep = limit - total;
        if (keep > 0) chunks.push(value.subarray(0, keep));
        truncated = true;
        await reader.cancel().catch(() => {});
        break;
      }
      chunks.push(value);
      total += value.byteLength;
    }
  } finally {
    reader.releaseLock?.();
  }
  return { buf: Buffer.concat(chunks), truncated };
}

export async function fetchWeb(url: string, maxChars = 12000): Promise<{ ok: boolean; output: string }> {
  const safeMaxChars = Math.max(500, Math.min(40000, Math.floor(maxChars || 12000)));
  const initial = validatePublicHttpUrl(url);
  if (!initial.ok) return { ok: false, output: initial.error };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    let currentUrl = initial.url;
    let res: Response | null = null;

    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      res = await fetch(currentUrl.toString(), {
        headers: {
          "User-Agent": "AuroraWorkspaceBot/1.0",
          Accept: "text/html,application/xhtml+xml,application/json,text/plain;q=0.9,*/*;q=0.8",
        },
        redirect: "manual",
        signal: controller.signal,
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location) break;
        if (hop === MAX_REDIRECTS) {
          return { ok: false, output: "Fetch failed: too many redirects." };
        }
        const nextUrl = new URL(location, currentUrl);
        const checked = validatePublicHttpUrl(nextUrl.toString());
        if (!checked.ok) return { ok: false, output: checked.error };
        currentUrl = checked.url;
        continue;
      }
      break;
    }

    if (!res) return { ok: false, output: "Fetch failed: no response received." };

    const ctype = res.headers.get("content-type") || "";
    const finalUrl = currentUrl.toString();
    const { buf, truncated } = await readBodyCapped(res, MAX_RESPONSE_BYTES);
    let output = "";
    if (/text\/html|application\/xhtml\+xml/i.test(ctype) || (!ctype && /^\s*</.test(buf.toString("utf8", 0, 200)))) {
      const { title, text } = htmlToText(buf.toString("utf8"));
      output = `URL: ${finalUrl}\nStatus: ${res.status}\nTitle: ${title || "(none)"}\n\n${text || "(no readable text)"}`;
    } else if (/json|text|xml|javascript/i.test(ctype)) {
      output = `URL: ${finalUrl}\nStatus: ${res.status}\nContent-Type: ${ctype}\n\n${buf.toString("utf8")}`;
    } else {
      output = `URL: ${finalUrl}\nStatus: ${res.status}\nContent-Type: ${ctype || "unknown"}\n\n(binary content, ${buf.length} bytes)`;
    }
    if (truncated) output += "\n…(response capped at 2 MB)";
    if (output.length > safeMaxChars) output = `${output.slice(0, safeMaxChars)}\n…(truncated)`;
    return { ok: res.ok, output };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, output: `Fetch failed: ${msg}` };
  } finally {
    clearTimeout(timer);
  }
}
