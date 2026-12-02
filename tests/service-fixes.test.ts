import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createScene } from '../src/scenes.ts';
import { assertProject, clone } from '../src/model.ts';
import { createToolService } from '../src/automation/service.ts';
import { SceneWorkspace } from '../src/scenes/scene-workspace.ts';
import type { AppContext } from '../src/app-context.ts';

const require = createRequire(import.meta.url);
const { MAX_MEDIA_BYTES } = require('../desktop/media-import.cjs');

function makeContext() {
    let project = createScene('blank');
    const history = new SceneWorkspace(project, () => ({ time: 0, selected: project.entities[0].id, preview: 'program' }));
    let revision = 0;
    const ctx = {
        get project() { return project; },
        set project(value) { project = value; },
        get revision() { return revision; },
        time: 0,
        playing: false,
        busy: false,
        dirty: false,
        draft: null,
        preview: 'program',
        selected: project.entities[0].id,
        history,
        scenes: history,
        engine: {
            exporting: false,
            externalModels: { retain() {}, assertReady() {}, async prepare() {} },
            surfaces: { textures: { statistics() { return {}; } } },
        },
        updateTimeUI() {},
        applyDocument(doc: any, context: any, label: string, resetViews = false) {
            project = history.replace(doc, context, label, resetViews);
            revision++;
        },
        change(fn: () => void) {
            const before = clone(project);
            try { fn(); assertProject(project); revision++; return true; }
            catch { project = before; return false; }
        },
    } as unknown as AppContext;
    return ctx;
}

test('receipts are namespaced per tool so director_scene and director_apply do not collide on identical requestId', async () => {
    const ctx = makeContext();
    const service = createToolService(ctx);
    const read1 = await service.call('director_read', { sections: [] });
    assert.equal(read1.ok, true);
    const sceneRes = await service.call('director_scene', { action: 'rename', name: '第一场', revision: read1.data.revision, requestId: 'shared-1' });
    assert.equal(sceneRes.ok, true, sceneRes.error ?? 'scene rename failed');
    const applyRes = await service.call('director_apply', {
        revision: sceneRes.data.revision,
        requestId: 'shared-1',
        operations: [{ operation: 'project', patch: { name: '重命名工程' } }],
    });
    assert.equal(applyRes.ok, true, applyRes.error ?? 'apply failed');
    assert.equal(applyRes.data.committed, true);
});

test('director_media fails fast on stale revision and invalid target before decoding payload, and MAX_MEDIA_BYTES fits V8 string limit', async () => {
    assert.ok(MAX_MEDIA_BYTES > 300 * 1024 * 1024 && MAX_MEDIA_BYTES <= 410 * 1024 * 1024);
    const ctx = makeContext();
    const service = createToolService(ctx);
    const stale = await service.call('director_media', {
        action: 'import',
        revision: -1,
        requestId: 'media-stale',
        name: 'broken.png',
        mime: 'image/png',
        data: 'data:image/png;base64,!!!NOT_BASE64!!!',
    });
    assert.equal(stale.ok, false);
    assert.match(stale.error!, /REVISION_CONFLICT/);

    const read = await service.call('director_read', { sections: [] });
    const badTarget = await service.call('director_media', {
        action: 'import',
        revision: read.data.revision,
        requestId: 'media-bad-target',
        entityId: 'non-existent-id',
        name: 'broken.png',
        mime: 'image/png',
        data: 'data:image/png;base64,!!!NOT_BASE64!!!',
    });
    assert.equal(badTarget.ok, false);
    assert.match(badTarget.error!, /承载对象不存在/);
});
