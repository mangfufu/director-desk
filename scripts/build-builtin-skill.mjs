import fs from 'node:fs/promises';
import { referenceFiles } from './builtin-skill-files.cjs';
import { digest, contentVersion, validateOfficialSkill } from '../desktop/skills/official-package.cjs';

// The skill changes with its instructions/contracts, not with the application version.
const sources = ['skills/director-desk/SKILL.md', ...referenceFiles.map(file => 'skills/director-desk/' + file),
    'src/automation/contract.ts', 'src/automation/file-contract.ts', 'src/automation/control-contract.ts', 'src/automation/extension-contract.ts', 'src/automation/reconstruction-contract.ts', 'src/automation/tool-summaries.ts', 'src/automation/help-topics.ts', 'src/media/help.ts', 'src/automation/read-sections.ts', 'src/scenes/query-contract.ts'];
const contents = await Promise.all(sources.map(file => fs.readFile(file, 'utf8').then(text => text.replace(/\r\n/g, '\n'))));
const references = Object.fromEntries(referenceFiles.map((file, i) => [file, contents[i + 1]]));
const { version: releaseVersion } = JSON.parse(await fs.readFile('skills/director-desk/version.json', 'utf8'));
const payload = { name: 'director-desk', releaseVersion, contractVersion: digest(contents.slice(referenceFiles.length + 1)),
    entry: contents[0], instructions: references['references/online-workflow.md'], references };

async function writeBundle(destination, bundle) {
    bundle.version = contentVersion(bundle);
    validateOfficialSkill(bundle);
    const text = JSON.stringify(bundle, null, 2) + '\n';
    if (await fs.readFile(destination, 'utf8').catch(() => '') !== text) await fs.writeFile(destination, text);
}

await writeBundle('src/automation/builtin-skill-current.json', payload);

// 0.5.6 uses a fixed URL, attachment order and contract fingerprint. This
// translation covers the added directing topic in 47f750c. If the contract
// changes again, retain the last compatible bundle at the old URL.
if (payload.contractVersion === 'sha256:0ba91501d1dd8e55cacb2af6a4e08c667fc69cd10bb2eb048a35099ce3680a7a') {
    const legacyFiles = [
        'references/online-workflow.md', 'references/operations.md', 'references/prompt-writing.md',
        'references/camera.md', 'references/media.md', 'references/physics.md', 'references/editing.md',
        'references/files.md', 'references/extensions.md', 'references/project-format.md',
    ];
    const prompt = 'references/prompt-writing.md';
    const craft = 'references/director-craft.md';
    const anchor = '#导演身份与视听摄影体系';
    const craftTool = '`director_skill({path:"references/director-craft.md"})` 或 `director_help({topic:"directing"})`';
    const legacyReferences = Object.fromEntries(legacyFiles.map(file => [file, references[file]]));
    legacyReferences['references/online-workflow.md'] = payload.instructions
        .replaceAll('](director-craft.md)', `](prompt-writing.md${anchor})`)
        .replaceAll(craftTool, '`director_skill({path:"references/prompt-writing.md"})`')
        .replace(/^\| directing \|.*\n/m, '');
    legacyReferences[prompt] = references[prompt]
        .replaceAll('](director-craft.md)', `](${anchor})`)
        .replaceAll(`（在线可用 ${craftTool}）`, '')
        .trimEnd() + '\n\n---\n\n' + references[craft];
    await writeBundle('src/automation/builtin-skill.json', {
        ...payload, contractVersion: 'sha256:a7419ea0c71df0a4b6eab0ea4e789396e577287d56284d152d79245e93b01d95',
        entry: payload.entry.replaceAll(`](${craft})`, `](${prompt}${anchor})`),
        instructions: legacyReferences['references/online-workflow.md'], references: legacyReferences,
    });
}
console.log('Built versioned embedded director skill.');
