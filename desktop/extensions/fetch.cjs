const MAX_RESPONSE_BYTES = 32 * 1024 * 1024;
const ALLOWED_METHODS = new Set(['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']);
const ALLOWED_REDIRECTS = new Set(['follow', 'error', 'manual']);

function sanitizeHeaders(input) {
    if (input === undefined) return undefined;
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw Error('请求头必须是键值对象');
    const headers = {};
    for (const [key, value] of Object.entries(input)) {
        if (['__proto__', 'constructor', 'prototype'].includes(key) || typeof value !== 'string') throw Error('请求头格式无效');
        headers[key] = value;
    }
    return headers;
}

function sanitizeBody(input) {
    if (input === undefined || input === null) return undefined;
    if (typeof input === 'string' || input instanceof Uint8Array || input instanceof ArrayBuffer) return input;
    if (Array.isArray(input) && input.every(n => Number.isInteger(n) && n >= 0 && n <= 255)) return new Uint8Array(input);
    throw Error('请求体仅支持字符串或字节数组');
}

function sanitizeFetchOptions(raw) {
    if (raw === undefined || raw === null) return {};
    if (typeof raw !== 'object' || Array.isArray(raw)) throw Error('网络请求参数无效');
    const init = {};
    if (raw.method !== undefined) {
        if (typeof raw.method !== 'string' || !ALLOWED_METHODS.has(raw.method.toUpperCase())) throw Error('不支持的 HTTP 方法');
        init.method = raw.method.toUpperCase();
    }
    const headers = sanitizeHeaders(raw.headers);
    if (headers) init.headers = headers;
    const body = sanitizeBody(raw.body);
    if (body !== undefined) init.body = body;
    if (raw.redirect !== undefined) {
        if (typeof raw.redirect !== 'string' || !ALLOWED_REDIRECTS.has(raw.redirect)) throw Error('不支持的重定向策略');
        init.redirect = raw.redirect;
    }
    return init;
}

async function readBoundedBytes(response, maxBytes) {
    const contentLength = Number(response.headers?.get?.('content-length'));
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
        await response.body?.cancel?.().catch(() => {});
        throw Error(`网络响应超过 ${Math.floor(maxBytes / (1024 * 1024))} MB 上限`);
    }
    if (!response.body) {
        const buffer = new Uint8Array(await response.arrayBuffer());
        if (buffer.byteLength > maxBytes) throw Error(`网络响应超过 ${Math.floor(maxBytes / (1024 * 1024))} MB 上限`);
        return buffer;
    }
    const reader = response.body.getReader();
    const chunks = [];
    let total = 0;
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            total += value.byteLength;
            if (total > maxBytes) {
                await reader.cancel().catch(() => {});
                throw Error(`网络响应超过 ${Math.floor(maxBytes / (1024 * 1024))} MB 上限`);
            }
            chunks.push(value);
        }
    } finally { reader.releaseLock(); }
    const result = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.byteLength; }
    return result;
}

async function performExtensionFetch(urlInput, optionsInput, { fetcher = fetch, maxBytes = MAX_RESPONSE_BYTES, timeoutMs = 30000 } = {}) {
    const url = new URL(urlInput);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw Error('网络地址无效');
    const init = sanitizeFetchOptions(optionsInput);
    const response = await fetcher(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
    const bytes = await readBoundedBytes(response, maxBytes);
    return { status: response.status, headers: Object.fromEntries(response.headers), body: Array.from(bytes) };
}

module.exports = { performExtensionFetch, MAX_RESPONSE_BYTES };
