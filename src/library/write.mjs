// Writes the library from the block registry, so no page can drift from what the build accepts:
//   npm run library                  writes the pages
//   node src/library/write.mjs --check   writes nothing, and fails when a page is stale, missing or left over
//
//   content/library/index.mdoc             every block, under its group
//   content/library/<block>/index.mdoc     the block drawn with its Markdoc, a table of its options, and each choice drawn
//   src/data/library.json                  the blocks under their groups, most used first, for the layout's side list
//
// The registry comes from the installed package, so the pages match the version this site is on.
// A block added to the registry gets its pages here, with nothing written by hand.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registry as everyBlock } from '@carapace-cms/astro';

// A block with a newer way to write it still builds, with a warning, and has no page here.
const registry = Object.fromEntries(Object.entries(everyBlock).filter(([, block]) => !block.replacedBy));

// The kinds of field are the build's own list. The package doesn't export it by name, so it is read from beside its entry file.
const { fieldTypes } = await import(new URL('./form-fields.js', import.meta.resolve('@carapace-cms/astro')).href);

// Markdoc belongs to the Carapace package, not to this site.
const Markdoc = createRequire(import.meta.resolve('@carapace-cms/astro'))('@markdoc/markdoc');

/** A page in canonical form, the way `carapace format` writes it. */
const page = (source) => Markdoc.format(Markdoc.parse(source));
const fence = (markdoc) => ['```markdoc {% process=false %}', markdoc.trimEnd(), '```'].join('\n');
const show = (value) => (typeof value === 'string' ? `"${value}"` : String(value));
const code = (text) => `\`${text}\``;
const folder = fileURLToPath(new URL('../../content/library/', import.meta.url));
const listFile = fileURLToPath(new URL('../data/library.json', import.meta.url));
/**
 * The kinds of field a form takes. A field is not a block: it is a line in the site's settings, so the
 * registry has no entry for it. What each is for is said here, and the build's own list is checked against this one below.
 */
const fields = {
  text: { label: 'Your name', what: 'One line of text.', when: 'A name, a company, a subject: anything short.', browser: 'For a field named `name`, `company` or `city`, the browser offers what it has saved.' },
  email: { label: 'Email', what: 'An email address.', when: 'The reply goes to the visitor by email.', browser: 'A phone shows the keyboard with @ on it, the browser offers the saved address, and one that can’t be an address is refused before the form is sent.' },
  phone: { label: 'Phone', what: 'A phone number.', when: 'Someone will call or text back.', browser: 'A phone shows its number pad, and the browser offers the saved number.' },
  number: { label: 'How many people', what: 'A number.', when: 'A count, such as guests or items.', browser: 'A phone shows its number keys, and letters are refused.' },
  date: { label: 'Which day', what: 'A day, picked from a calendar.', when: 'A booking or a visit has a day.', browser: 'The browser draws its own calendar, in the visitor’s language.' },
  'long-text': { label: 'Message', what: 'Several lines of text.', when: 'The message itself.', browser: 'The box can be dragged taller.' },
  choice: { label: 'What is it about', what: 'One pick from a short list.', when: 'The answers are known ahead, such as a topic or a size.', browser: 'A phone shows its own picker.', options: ['A repair', 'A new bike', 'Something else'] },
  checkbox: { label: 'Send me the newsletter too', what: 'A tick box.', when: 'A yes or no, such as agreeing to a newsletter.', browser: 'The words beside the box tick it too, which is easier to hit on a phone.' },
};
const missing = fieldTypes.filter((kind) => kind !== 'hidden' && !Object.hasOwn(fields, kind));
if (missing.length > 0) throw new Error(`Carapace has a kind of field the library has no page for: ${missing.join(', ')}. Add it to \`fields\` in src/library/write.mjs.`);

const fieldTag = (kind, { label, options }) => `{% field kind="${kind}" label="${label}"${options ? ` options="${options.join(', ')}"` : ''} /%}`;
const setting = (kind, { label, options }) => {
  const name = label.toLowerCase().split(' ').find((word) => word.length > 3) ?? kind;
  return JSON.stringify({ name, label, type: kind, required: true, ...(options ? { options } : {}) }, null, 2);
};
const fieldPage = (kind, field) => `---
title: ${kind} field
description: ${JSON.stringify(`The ${kind} field of a Carapace form. ${field.what} ${field.when}`)}
sectionLinks: true
---

# ${kind} field

${field.what} ${field.when}

## Example

It is drawn here outside a form, so it sends nothing.

{% section %}
${fieldTag(kind, field)}
{% /section %}

## How it is written

A field is a line in \`carapace.settings.json\`, under the form’s \`fields\`. A page never holds a field: it holds the [form](/library/form/) by its name.

\`\`\`json
${setting(kind, field)}
\`\`\`

## What the browser does

${field.browser}
`;

/** Pages for what a page can hold that is no block: Markdown itself. Written here, since the registry has no entry for them. */
const byHand = {
  markdown: `---
title: markdown
description: What plain Markdown gives a Carapace page with no block at all. Headings, links, lists, quotes and code.
sectionLinks: true
---

# markdown

Most of a page is plain Markdown, with no block at all. Headings, paragraphs, links, lists, quotes and code are all Markdown, and the theme draws them.

## Headings and text

{% section %}
### A heading

A paragraph with **strong** words, *emphasis*, a [link to the docs](/docs/) and \`code\` in the line.
{% /section %}

${fence('### A heading\n\nA paragraph with **strong** words, *emphasis*, a [link to the docs](/docs/) and `code` in the line.')}

## Links

A link is Markdown, never a block. The build follows every link to a page of the site, and stops when one leads nowhere. A link that should look like a button is the [button](/library/button/) block.

## Lists

{% section %}
- Brakes
- Gears
- Wheels

1. Book a day.
2. Bring the bike.
3. Ride it home.
{% /section %}

${fence('- Brakes\n- Gears\n- Wheels\n\n1. Book a day.\n2. Bring the bike.\n3. Ride it home.')}

## Quotes

{% section %}
> Measure twice, cut once.
{% /section %}

${fence('> Measure twice, cut once.')}

A quote from a named person, with their role and picture, is the [quote](/library/quote/) block.

## The rest

A block is a Markdoc tag, and everything else on a page is Markdown. [Markdoc’s own docs](https://markdoc.dev/docs/syntax) have the whole syntax.
`,
  image: `---
title: image
description: A picture on a Carapace page is plain Markdown. The build resizes it, writes modern formats and refuses one with no description.
sectionLinks: true
---

# image

A picture is plain Markdown, with no block: its description, then the file, which sits next to the page.

## Example

{% section %}
![A bike on a repair stand in the workshop](./workshop.jpg)
{% /section %}

${fence('![A bike on a repair stand in the workshop](./workshop.jpg)')}

## What the build does

- It makes smaller copies for smaller screens, in a modern format, so a phone loads less.
- It writes the picture’s width and height into the page, so nothing jumps while it loads.
- It stops when the description is missing, since a screen reader has nothing to read.

## With more around it

- A caption or a credit: the [figure](/library/figure/) block.
- Several pictures that open large: the [gallery](/library/gallery/) block.
- A video or a map: the [embed](/library/embed/) block.
`,
};

// The groups, and the blocks in each, from the most used to the least. The words are the ones other
// libraries use, so nobody has to learn ours. A block the registry gains shows under "More" until it is placed.
const placed = {
  Layout: ['hero', 'section', 'grid', 'stack', 'aside'],
  Input: ['button', 'form', 'input', 'calc', 'output'],
  Text: ['markdown', 'card', 'callout', 'details', 'tab', 'steps', 'badge', 'icon'],
  Media: ['image', 'figure', 'gallery', 'carousel', 'embed', 'logos'],
  Data: ['table', 'stat', 'plan', 'timeline', 'collection', 'business'],
  Social: ['person', 'quote'],
};
const known = (names) => names.filter((name) => Object.hasOwn(registry, name) || Object.hasOwn(byHand, name) || name.endsWith('-field'));
const unplaced = Object.keys(registry).filter((name) => !Object.values(placed).flat().includes(name)).sort();
// What is only ever part of another block sits inside it: the kinds of field in the form.
// A kind of field is listed by its kind alone.
const inside = { form: Object.keys(fields).map((kind) => `${kind}-field`) };
const parts = Object.values(inside).flat();
const groups = [
  ...Object.entries(placed).map(([title, names]) => ({ title, names: known(names).filter((name) => !parts.includes(name)), ...(names.some((name) => inside[name]) ? { inside: Object.fromEntries(names.filter((name) => inside[name]).map((name) => [name, inside[name]])) } : {}) })),
  ...(unplaced.length > 0 ? [{ title: 'More', names: unplaced }] : []),
];
const list = `${JSON.stringify({ groups }, null, 2)}\n`;
/** A picture an example names is a copy of the one with that name beside this script, or of the workshop. */
const picture = (file) => {
  const own = fileURLToPath(new URL(`./${file}`, import.meta.url));
  return existsSync(own) ? own : fileURLToPath(new URL('./workshop.jpg', import.meta.url));
};


/**
 * The few things a registry entry can't say about this site. Everything else on a page is the registry's.
 * A block here still gets its page: its example is shown as Markdoc, with the reason it isn't drawn.
 */
// The blocks whose content also goes into the page's structured data (JSON-LD), with no extra work.
// Read from the package's src/structured.ts. It belongs in the registry, and moves there with the next release.
const searchEngines = {
  business: 'The details this block draws are the site’s business details. The home page also carries them as structured data (JSON-LD, schema.org `LocalBusiness`): the name, address, phone and opening hours. Search engines and AI answer engines read it. Nothing extra to write.',
  plan: 'Each plan with a price is also written into the page as structured data, an offer tied to the business (JSON-LD, schema.org `Offer`). Search engines and AI answer engines read it. Nothing extra to write.',
  details: 'When a page has two or more of these whose summary ends in a question mark, the page also carries them as structured data, a list of questions and answers (JSON-LD, schema.org `FAQPage`). Search engines and AI answer engines read it. Nothing extra to write.',
};

const notDrawn = {
  form: 'A form drawn here would send a real message, so the block is shown as Markdoc only. Its fields are drawn under it, where they send nothing, and the [contact page](/contact/) has a form you can use.',
  collection: 'This block draws one of the site’s collections, and this site has none. So it is shown as Markdoc only.',
  business: 'This block draws the business’s details from `content/site.json`, and this site is not a shop. So it is shown as Markdoc only.',
};
/** Options that can't be shown by changing one word of the example: they need other content with them. */
const notShown = {
  card: ['span'],
  // A page takes one hero, so its example is the only one drawn.
  hero: ['layout', 'focus'],
  // A value's name is the page's own, so the example can't be drawn a second time with one word changed.
  input: ['type'],
  output: ['format'],
};

/** Two pictures look the same in two, three or four columns. Where the options are drawn, a gallery holds six. */
const fuller = {
  gallery: (example) => example.replace(/((?:^!\[.*\n)+)/m, (pictures) => pictures.repeat(2)),
};

/** The registry's people have no pictures, since it can't ship any. Here each gets a drawn stand-in. */
const faces = (example) => {
  let n = 0;
  return example.replace(/\{% person ([^%]*?) %\}/g, (_, rest) => `{% person ${rest} image="./portrait-${(n++ % 2) + 1}.jpg" %}`);
};
const together = {
  // Both tones in one row, since a page puts them together: the one thing to do, and the quieter one beside it.
  button: '{% stack direction="row" %}\n{% button href="/get-started/" label="Get started" /%}\n\n{% button href="/pricing/" label="See the plans" tone="plain" /%}\n{% /stack %}\n',
  // Every kind of input in one order, with names of its own.
  input: `{% input
   name="size"
   label="Size"
   type="select"
   options="Small: 18, Medium: 26, Large: 34" /%}

{% input name="wrap" label="Gift wrap" type="checkbox" /%}

{% input name="cakes" label="How many" type="range" value=2 min=1 max=10 /%}

{% input name="tip" label="Tip" value=0 min=0 /%}

{% calc name="total" formula="(size + wrap * 3) * cakes + tip" /%}

That is {% output value="total" /%} dollars for {% output value="cakes" /%} cakes.
`,
  output: `{% input name="price" label="Price" value=80 min=1 /%}

{% input name="off" label="Money off" value=20 min=0 /%}

{% calc name="share" formula="off / price" /%}

That is {% output value="share" format="percent" /%} off.
`,
};
/** What the hand-made example of a block is called, where "Together" is not what it shows. */
const togetherTitle = { input: 'Every kind', output: 'As a percent' };
// The registry's gallery and carousel hold two things each, which is the least that shows them. Three shows what they are for.
const more = {
  gallery: `{% gallery columns=3 %}
![Hills at dawn](./workshop.jpg)
![Hills at noon](./hills-noon.jpg)
![Hills at dusk](./hills-dusk.jpg)
{% /gallery %}
`,
  carousel: (example) => example.replace('{% /carousel %}', '\n{% quote by="Priya Shah" %}\nThey fixed what two other shops couldn’t.\n{% /quote %}\n{% /carousel %}'),
};
const shown = (name, block) => (name === 'person' ? faces(block.example) : typeof more[name] === 'function' ? more[name](block.example) : (more[name] ?? block.example));

/** What an option takes, in words a person uses. */
const kinds = { string: 'Text', boolean: '`true` or `false`', number: 'A number', url: 'A file or an address' };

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

/** The options of a block as one table of three columns, which a phone can show: what each does, what it takes, and and its default. */
const table = (block) => {
  const attributes = Object.entries(block.attributes);
  if (attributes.length === 0) return 'This block takes no options.';
  const cell = (text) => `- ${text}`;
  const rows = attributes.map(([attribute, a]) =>
    [
      cell(`${code(attribute)}${a.required ? '\u00a0\\*' : ''}`),
      cell(a.description),
      // The default comes first and says so. Where there is no list of values, it is named after the kind.
      cell(
        a.values
          ? [...a.values.filter((value) => value === a.default), ...a.values.filter((value) => value !== a.default)].map((value) => `${code(show(value))}${value === a.default ? ' (default)' : ''}`).join(', ')
          : `${kinds[a.type] ?? a.type}${a.default === undefined ? '' : `. Default ${code(show(a.default))}.`}`,
      ),
    ].join('\n'),
  );
  return ['{% table %}', ['- Option', '- What it does', '- Takes'].join('\n'), ...rows].join('\n---\n') + '\n{% /table %}' + (attributes.some(([, a]) => a.required) ? '\n\n\\* Required.' : '');
};

/** The page of one block. */
const usage = (name, block) => {
  const example = shown(name, block);
  const options = Object.entries(block.attributes).filter(([attribute, { values }]) => values && !notDrawn[name] && !(notShown[name] ?? []).includes(attribute));
  return page(`---
title: ${name}
description: ${JSON.stringify(about(name, block))}
sectionLinks: true
---

# ${name}

${block.description} ${block.useWhen}

${Object.keys(block.attributes).length > 0 ? '[Options](#options)\n\n' : ''}## Example

${notDrawn[name] ? `${notDrawn[name]}\n\n` : ''}${drawn(name, example, 3)}

${together[name] ? `## ${togetherTitle[name] ?? 'Together'}\n\n${drawn(name, together[name], 3)}\n\n` : ''}${name === 'icon' ? `## Every icon\n\nThe name under each one is what goes in \`name\`.\n\n{% icons /%}\n\n` : ''}${name === 'form' ? `## Every field\n\nEach kind of field a form takes, drawn here outside a form, so nothing is sent. Each has its own page.\n\n{% section %}\n${Object.entries(fields).map(([kind, field]) => fieldTag(kind, field)).join('\n\n')}\n\n{% field kind="button" label="Send message" /%}\n{% /section %}\n\n${Object.keys(fields).map((kind) => `- [${kind} field](/library/${kind}-field/)`).join('\n')}\n\n` : ''}## Options

${table(block)}
${options
  .map(
    ([attribute, { description, values, default: usual }]) => `
## ${attribute}

${description}

${values
  .map((value) => `### ${show(value)}${value === usual ? ' (default)' : ''}\n\n${drawn(name, withValue(name, fuller[name]?.(example) ?? example, attribute, value), 4)}`)
  .join('\n\n')}
`,
  )
  .join('')}${searchEngines[name] ? `\n## Structured data\n\n${searchEngines[name]}\n` : ''}`);
};

// A card on the index holds two lines, three at most (Mike, 2026-12-29): the first sentence, up to a colon.
const short = (text) => `${text.match(/^[^.:]+/)[0].trim()}.`;
// Where the first sentence is still too long for a card, a shorter one written by hand.
const shorter = {
  gallery: 'Pictures in a grid, cropped to one shape.',
  business: 'The business’s address, phone and hours.',
  steps: 'A numbered list drawn as steps.',
  badge: 'A word or two in a small pill.',
  quote: 'What someone said, with their name.',
};
const blurb = (name) => shorter[name] ?? short(registry[name]?.description ?? (name.endsWith('-field') ? fields[name.slice(0, -6)].what : name === 'markdown' ? 'What a page holds with no block at all.' : 'A picture, with its description.'));

/** The front page: every block under its group, most used first. */
const index = page(`---
title: Library
description: Every block a Carapace site is built from, each drawn with its Markdoc and its options.
sectionLinks: true
---

# Library

A Carapace page is Markdown plus blocks. These ${Object.keys(registry).length} come with it and cover most of what a site needs. Each has a page that draws it, with its Markdoc and its options. A site can add blocks of its own, and a [plugin](/docs/plugins/) can bring more.

${groups
  .map(
    ({ title, names }) => `## ${title}

{% grid columns=3 %}
${names.map((name) => `{% card href="${address(name)}" %}\n### ${name}\n\n${blurb(name)}\n{% /card %}`).join('\n\n')}
{% /grid %}${names
      .filter((name) => inside[name])
      .map((name) => `\n\n${name === 'form' ? 'The kinds of field a form takes' : `Inside ${name}`}: ${inside[name].map((part) => `[${part.replace(/-field$/, '').replaceAll('-', ' ')}](${address(part)})`).join(', ')}.`)
      .join('')}`,
  )
  .join('\n\n')}
`);

/** Every file, by its path under content/library/. A picture is `null`: a copy of one beside this script. */
const files = { 'index.mdoc': index };
for (const [name, source] of Object.entries(byHand)) files[`${name}/index.mdoc`] = page(source);
files['image/workshop.jpg'] = null;
for (const [kind, field] of Object.entries(fields)) files[`${kind}-field/index.mdoc`] = page(fieldPage(kind, field));
for (const [name, block] of Object.entries(registry)) {
  files[`${name}/index.mdoc`] = usage(name, block);
  for (const [, file] of shown(name, block).matchAll(/\.\/([\w-]+\.jpg)/g)) if (!notDrawn[name]) files[`${name}/${file}`] = null;
}

const written = existsSync(folder) ? readdirSync(folder, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => path.relative(folder, path.join(entry.parentPath, entry.name)).split(path.sep).join('/')) : [];
const leftOver = written.filter((file) => !Object.hasOwn(files, file));
const same = (file) => existsSync(path.join(folder, file)) && (files[file] === null ? readFileSync(path.join(folder, file)).equals(readFileSync(picture(path.basename(file)))) : readFileSync(path.join(folder, file), 'utf8') === files[file]);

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
    if (source === null) cpSync(picture(path.basename(file)), path.join(folder, file));
    else writeFileSync(path.join(folder, file), source);
  }
  console.log(`Wrote ${Object.keys(files).length} files in content/library/.`);
}
