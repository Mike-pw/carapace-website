// Writes the library from the block registry, so no page can drift from what the build accepts:
//   npm run library                  writes the pages
//   node src/library/write.mjs --check   writes nothing, and fails when a page is stale, missing or left over
//
//   content/library/index.mdoc             every block, under its group
//   content/library/<block>/index.mdoc     Usage: the block drawn, with its Markdoc, once for each value of each option
//   content/library/<block>/options.mdoc   Options: every attribute, its type, default and values
//   src/data/library.json                  the blocks under their groups, for the layout's side list
//
// The registry comes from the installed package, so the pages match the version this site is on.
// A block added to the registry gets its pages here, with nothing written by hand.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { grouped, registry } from '@carapace-cms/astro';

// Markdoc belongs to the Carapace package, not to this site.
const Markdoc = createRequire(import.meta.resolve('@carapace-cms/astro'))('@markdoc/markdoc');
const folder = fileURLToPath(new URL('../../content/library/', import.meta.url));
const listFile = fileURLToPath(new URL('../data/library.json', import.meta.url));
const list = `${JSON.stringify({ groups: grouped(registry) }, null, 2)}\n`;
const picture = fileURLToPath(new URL('./workshop.jpg', import.meta.url));

/** A page in canonical form, the way `carapace format` writes it. */
const page = (source) => Markdoc.format(Markdoc.parse(source));
const fence = (markdoc) => ['```markdoc {% process=false %}', markdoc.trimEnd(), '```'].join('\n');
const show = (value) => (typeof value === 'string' ? `"${value}"` : String(value));
const code = (text) => `\`${text}\``;

/**
 * The few things a registry entry can't say about this site. Everything else on a page is the registry's.
 * A block here still gets both pages: its example is shown as Markdoc, with the reason it isn't drawn.
 */
const notDrawn = {
  form: 'A form drawn here would send a real message, so it is shown as Markdoc only. The [contact page](/contact/) has one you can use.',
  entries: 'This block draws one of the site’s lists, and this site has none. So it is shown as Markdoc only.',
  business: 'This block draws the business’s details from `content/site.json`, and this site is not a shop. So it is shown as Markdoc only.',
};
/** Options that can't be shown by changing one word of the example: they need other content with them. */
const notShown = {
  media: ['type'],
  card: ['span'],
  // A page takes one hero, so its example is the only one drawn.
  hero: ['layout', 'focus'],
};

/** Two pictures look the same in two, three or four columns. Where the options are drawn, a gallery holds six. */
const fuller = {
  gallery: (example) => example.replace(/((?:^!\[.*\n)+)/m, (pictures) => pictures.repeat(3)),
};

/**
 * An example as it is drawn on a page that has its own headings: the example's headings start at
 * `level`, and one a level under another stays under it. The Markdoc shown beside it is the example as written.
 */
const under = (example, level) => {
  const top = Math.min(...[...example.matchAll(/^(#{1,6}) /gm)].map((match) => match[1].length), 6);
  return example.replace(/^(#{1,6}) /gm, (_, hashes) => `${'#'.repeat(Math.min(6, level + hashes.length - top))} `);
};

/** The example with one attribute of the block set to a value. */
const withValue = (name, example, attribute, value) => {
  const ast = Markdoc.parse(example);
  for (const node of ast.walk()) {
    if (node.type === 'tag' && node.tag === name) {
      node.attributes[attribute] = value;
      return Markdoc.format(ast).trimEnd();
    }
  }
  return example.trimEnd();
};

// The frame an example is drawn in is a plain section, which the library's stylesheet draws as a box.
const drawn = (name, example, level) =>
  notDrawn[name] ? fence(example) : ['{% section %}', under(example.trimEnd(), level), '{% /section %}', '', fence(example)].join('\n');

/** What a search result shows for a block's page: what it is and when to use it, cut at the end of a sentence. */
const about = (name, block) => {
  const sentences = `${block.description} ${block.useWhen}`.match(/[^.]+\.(?=\s|$)/g) ?? [block.description];
  let text = `The ${name} block.`;
  for (const sentence of sentences) {
    if (`${text} ${sentence.trim()}`.length > 155) break;
    text = `${text} ${sentence.trim()}`;
  }
  return text;
};

const address = (name) => `/library/${name}/`;

/** The Usage page of one block. */
const usage = (name, block) => {
  const options = Object.entries(block.attributes).filter(([attribute, { values }]) => values && !notDrawn[name] && !(notShown[name] ?? []).includes(attribute));
  return page(`---
title: ${name}
description: ${JSON.stringify(about(name, block))}
---

# ${name}

${block.description} ${block.useWhen}

## Example

${notDrawn[name] ? `${notDrawn[name]}\n\n` : ''}${drawn(name, block.example, 3)}
${options
  .map(
    ([attribute, { description, values, default: usual }]) => `
## ${attribute}

${description}

${values
  .map((value) => `### ${show(value)}${value === usual ? ' (the default)' : ''}\n\n${drawn(name, withValue(name, fuller[name]?.(block.example) ?? block.example, attribute, value), 4)}`)
  .join('\n\n')}
`,
  )
  .join('')}
Every attribute, with its type and default, is under [Options](${address(name)}options/).
`);
};

/** The Options page of one block. */
const options = (name, block) => {
  const attributes = Object.entries(block.attributes);
  // One heading for each attribute, so each has an address and is in the list of the page's parts.
  const table =
    attributes.length === 0
      ? 'This block takes no attributes.'
      : attributes
          .map(([attribute, a]) =>
            [
              `### ${attribute}`,
              '',
              a.description,
              '',
              `- **Type:** ${a.type}`,
              `- **Needed:** ${a.required ? 'yes' : 'no'}`,
              ...(a.default === undefined ? [] : [`- **Default:** ${code(show(a.default))}`]),
              ...(a.values ? [`- **Values:** ${a.values.map((value) => code(show(value))).join(', ')}`] : []),
            ].join('\n'),
          )
          .join('\n\n');
  const group = grouped(registry).find(({ names }) => names.includes(name))?.title;
  return page(`---
title: ${name} options
description: ${JSON.stringify(`Every attribute of the ${name} block: its type, its default and the values it takes.`)}
---

# ${name} options

${block.description}

## Attributes

${table}

An attribute or a value that isn’t here stops the build, with the file, the line and what to change.

## What it holds

${block.children === 'none' ? 'Nothing. The tag closes itself.' : 'Markdown and other blocks, between its opening and closing tags.'}

## Where it is listed

Under **${group}** in the [library](/library/), and in the list an agent reads in every Carapace site, \`agents/blocks.md\`.
`);
};

/** The front page: every block under its group. */
const index = page(`---
title: Library
description: Every block a Carapace site is built from, grouped by what a page uses it for, each drawn with its Markdoc and every option.
---

# Library

A Carapace page is Markdown plus these ${Object.keys(registry).length} blocks. Nothing else is accepted, so what you see here is everything an agent can put on a page without writing code. Each block has a page that draws it with its Markdoc, and a page of its options.

{% callout type="note" %}
These pages are written from the block registry of Carapace, the same source the build checks a page against. If a page here says an attribute exists, the build accepts it.
{% /callout %}

${grouped(registry)
  .map(
    ({ title, names }) => `## ${title}

{% grid columns=3 %}
${names.map((name) => `{% card href="${address(name)}" %}\n### ${name}\n\n${registry[name].description}\n{% /card %}`).join('\n\n')}
{% /grid %}`,
  )
  .join('\n\n')}
`);

/** Every file, by its path under content/library/. A picture is `null`: a copy of the one beside this script. */
const files = { 'index.mdoc': index };
for (const [name, block] of Object.entries(registry)) {
  files[`${name}/index.mdoc`] = usage(name, block);
  files[`${name}/options.mdoc`] = options(name, block);
  for (const [, file] of block.example.matchAll(/\.\/([\w-]+\.jpg)/g)) if (!notDrawn[name]) files[`${name}/${file}`] = null;
}

const written = existsSync(folder) ? readdirSync(folder, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => path.relative(folder, path.join(entry.parentPath, entry.name)).split(path.sep).join('/')) : [];
const leftOver = written.filter((file) => !Object.hasOwn(files, file));
const same = (file) => existsSync(path.join(folder, file)) && (files[file] === null ? readFileSync(path.join(folder, file)).equals(readFileSync(picture)) : readFileSync(path.join(folder, file), 'utf8') === files[file]);

if (process.argv.includes('--check')) {
  const stale = Object.keys(files).filter((file) => !same(file)).map((file) => `content/library/${file}`);
  if (!existsSync(listFile) || readFileSync(listFile, 'utf8') !== list) stale.push('src/data/library.json');
  if (stale.length + leftOver.length > 0) {
    console.error(`The library is stale: ${[...stale, ...leftOver.map((file) => `content/library/${file}`)].join(', ')}.\n  fix: Run npm run library, and commit what it writes.`);
    process.exit(1);
  }
  console.log(`The library is up to date: ${Object.keys(files).length} files in content/library/.`);
} else {
  writeFileSync(listFile, list);
  for (const file of leftOver) rmSync(path.join(folder, file));
  for (const [file, source] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(folder, file)), { recursive: true });
    if (source === null) cpSync(picture, path.join(folder, file));
    else writeFileSync(path.join(folder, file), source);
  }
  console.log(`Wrote ${Object.keys(files).length} files in content/library/.`);
}
