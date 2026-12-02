const test = require('node:test');
const assert = require('node:assert/strict');
const { performExtensionFetch } = require('../desktop/extensions/fetch.cjs');

test('plugin fetch sanitizes options, rejects invalid values, and caps response size', async () => {
    let seenInit;
    const ok = await performExtensionFetch('https://example.test/api', {
        method: 'post',
        headers: { 'x-test': '1' },
        body: 'payload',
        redirect: 'error',
        dispatcher: 'should-be-dropped',
    }, {
        fetcher: async (_url, init) => {
            seenInit = init;
            return new Response('hello', { status: 201, headers: { 'x-reply': 'ok' } });
        },
        maxBytes: 16,
    });
    assert.equal(seenInit.method, 'POST');
    assert.deepEqual(seenInit.headers, { 'x-test': '1' });
    assert.equal(seenInit.body, 'payload');
    assert.equal(seenInit.redirect, 'error');
    assert.equal('dispatcher' in seenInit, false);
    assert.equal(ok.status, 201);
    assert.equal(Buffer.from(ok.body).toString('utf8'), 'hello');

    await assert.rejects(performExtensionFetch('https://example.test/big-header', {}, {
        fetcher: async () => new Response('small', { headers: { 'content-length': '999' } }),
        maxBytes: 16,
    }), /上限/);

    await assert.rejects(performExtensionFetch('https://example.test/big-stream', {}, {
        fetcher: async () => new Response(new ReadableStream({
            start(controller) {
                controller.enqueue(new Uint8Array(10));
                controller.enqueue(new Uint8Array(10));
                controller.close();
            },
        })),
        maxBytes: 16,
    }), /上限/);

    await assert.rejects(performExtensionFetch('file:///etc/passwd', {}, { fetcher: async () => new Response('no') }), /地址无效/);
    await assert.rejects(performExtensionFetch('https://user:pass@example.test/', {}, { fetcher: async () => new Response('no') }), /地址无效/);
    await assert.rejects(performExtensionFetch('https://example.test/', { method: 'TRACE' }, { fetcher: async () => new Response('no') }), /方法/);
    await assert.rejects(performExtensionFetch('https://example.test/', { headers: { bad: 123 } }, { fetcher: async () => new Response('no') }), /请求头/);
    await assert.rejects(performExtensionFetch('https://example.test/', { body: { raw: true } }, { fetcher: async () => new Response('no') }), /请求体/);
});
