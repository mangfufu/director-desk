const { createHash } = require('node:crypto');
const { parseReleaseVersion } = require('../release-version.cjs');
const { relativeFile } = require('./package.cjs');

const digest = value => 'sha256:' + createHash('sha256').update(JSON.stringify(value)).digest('hex');
const contentVersion = data => digest([data.entry, ...Object.values(data.references), data.contractVersion]);
function validateOfficialSkill(data) {
    if (!data || data.name !== 'director-desk' || !parseReleaseVersion(data.releaseVersion)
        || !/^sha256:[a-f0-9]{64}$/.test(data.contractVersion || '') || !data.references
        || typeof data.references !== 'object' || Array.isArray(data.references)) throw Error('官方技能包格式无效');
    const files = Object.keys(data.references);
    if (!files.includes('references/online-workflow.md')
        || files.some(file => !/^references\/.+\.md$/.test(relativeFile(file)))) throw Error('官方技能包格式无效');
    for (const value of [data.entry, data.instructions, ...Object.values(data.references)]) {
        if (typeof value !== 'string' || !value.trim() || value.length > 300000 || value.includes('\0')) throw Error('官方技能内容无效');
    }
    if (!/^name: director-desk\s*$/m.test(data.entry) || data.instructions !== data.references['references/online-workflow.md']
        || data.version !== contentVersion(data)) throw Error('官方技能校验失败');
    // Keep only published data. No downloaded code or arbitrary paths are loaded.
    return { name: data.name, releaseVersion: data.releaseVersion, contractVersion: data.contractVersion,
        version: data.version, entry: data.entry, instructions: data.instructions,
        references: Object.fromEntries(files.map(file => [file, data.references[file]])) };
}
module.exports = { digest, contentVersion, validateOfficialSkill };
