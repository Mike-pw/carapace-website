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

// A card's `accent` was the old word for `dark`, and the package is about to take it away. It is left out here
// first, so no page of this site writes it on the day the package does. Take these lines out once the site is
// on a package whose card has no `accent`.
const cardTone = registry.card?.attributes.tone;
if (cardTone?.values?.includes('accent')) {
  registry.card = {
    ...registry.card,
    attributes: {
      ...registry.card.attributes,
      tone: { ...cardTone, values: cardTone.values.filter((value) => value !== 'accent'), description: cardTone.description.replace(' `accent` is the old name for dark and still works.', '') },
    },
  };
}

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

/** An example drawn in a frame, with its Markdoc under it. */
const both = (markdoc) => ['{% section %}', markdoc.trimEnd(), '{% /section %}', '', fence(markdoc)].join('\n');
/** The same, with a button under it that plays what moves again. The button is this site's, so it is not in the Markdoc shown. */
const replayed = (markdoc) => ['{% section %}', '{% replay %}', markdoc.trimEnd(), '{% /replay %}', '{% /section %}', '', fence(markdoc)].join('\n');

/**
 * The behaviours: each is one finished job a visitor can set off, and a block either comes with it or
 * takes it as an option. Which blocks take an option is read from the registry, so this can't drift.
 * `example` is drawn on the behaviours page, under the behaviour's name.
 */
const takes = (option) => Object.keys(registry).filter((name) => Object.hasOwn(registry[name].attributes, option));
const behaviours = [
  { title: 'Step through', what: 'Buttons move a row on by one item.', blocks: ['carousel'], example: registry.carousel.example },
  { title: 'Show one at a time', what: 'A row of labels, and only the chosen part shows.', blocks: ['tab'], example: registry.tab.example },
  { title: 'Open and shut', what: 'A line that opens to show what is under it.', blocks: ['details'], example: registry.details.example },
  {
    title: 'Search box',
    what: 'A box above a list that leaves only the items holding what is typed.',
    option: 'filter',
    change: 'The words in `filter` are the box’s label.',
    example: `{% grid columns=3 filter="Search the services" %}
{% card %}
**Tune-up.** Brakes and gears.
{% /card %}

{% card %}
**Wheel build.** Laced by hand.
{% /card %}

{% card %}
**Full service.** Everything, stripped and cleaned.
{% /card %}
{% /grid %}`,
  },
  { title: 'Sums', what: 'A value the visitor sets, a formula, and the answer in a sentence.', blocks: ['input', 'calc', 'output'], add: true, change: 'A value has a name. Any formula on the page can use it, so one field can drive several answers and several blocks.', example: registry.input.example },
  { title: 'Show while true', what: 'The block shows only while a formula is true.', option: 'visible',
    change: 'The formula can name any value on the page, and take `and`, `or` and `not`.',
    example: `{% input name="delivery" label="Deliver it to me" type="checkbox" /%}

{% callout visible="delivery > 0" %}
Delivery is free within five miles.
{% /callout %}`,
  },
  { title: 'Close', what: 'A button that closes a notice. It stays closed for that visitor until its words change.', option: 'close', example: `{% callout type="note" close=true %}\nWe are closed on public holidays.\n{% /callout %}` },
  { title: 'Open large', what: 'A picture opens over the page when it is pressed.', option: 'lightbox', seeBlock: 'gallery' },
  { title: 'Send', what: 'A form sends what was typed, and says so on the page.', blocks: ['form'], seeBlock: 'form' },
].map((behaviour) => ({ ...behaviour, blocks: behaviour.blocks ?? takes(behaviour.option) }));
/**
 * The animations: what moves. A behaviour is something a visitor does, and an animation is how
 * something looks while it happens. Each comes with a block or is an option on one, like a behaviour.
 */
const animations = [
  {
    title: 'Under the pointer',
    what: 'Links, buttons and cards fade their colour. The main button and a card that is a link lift a little.',
    blocks: ['button', 'card'],
    example: `{% stack direction="row" gap="sm" %}
{% button href="/library/button/" label="The main button lifts" /%}

{% button href="/library/button/" label="A plain one fades" tone="plain" /%}
{% /stack %}

{% grid columns=2 %}
{% card href="/library/card/" %}
**A card that is a link.** It lifts.
{% /card %}

{% card %}
**A card that is not.** It stays where it is.
{% /card %}
{% /grid %}`,
  },
  { title: 'Fade open', what: 'What is under the line fades in when it is opened.', blocks: ['details'], example: registry.details.example },
  { title: 'Glide', what: 'The row glides from one item to the next.', blocks: ['carousel'], seeBlock: 'carousel' },
  { title: 'Page to page', what: 'One page fades into the next, on a link to another page of the site.', blocks: [] },
  {
    title: 'Fade in on scroll',
    what: 'The block fades in when it is scrolled to.',
    option: 'reveal',
    replay: true,
    decoration: true,
    change: 'On or off, and nothing else yet. How fast it fades is the theme’s `--speed`, so a whole site moves as one. On a grid the items come in one after the other.',
    example: `{% grid columns=2 reveal=true %}
{% card %}
**Starter.** For one site.
{% /card %}

{% card %}
**Team.** For a few people.
{% /card %}
{% /grid %}`,
  },
  {
    title: 'Count up',
    what: 'A figure runs up to its value when it is scrolled to.',
    option: 'count',
    replay: true,
    decoration: true,
    change: 'On or off. It takes a little over a second. A figure that is not a plain number, such as 24/7, stays as written.',
    example: `{% grid columns=3 %}
{% stat value="1,200" label="bikes repaired a year" count=true /%}

{% stat value="38" label="years on Mill Lane" count=true /%}

{% stat value="4.9" label="out of 5 from our customers" count=true /%}
{% /grid %}`,
  },
].map((animation) => ({ ...animation, blocks: animation.blocks ?? takes(animation.option) }));
const linked = (names) => names.map((name) => `[${name}](/library/${name}/)`).join(', ');
const anchor = (title) => title.toLowerCase().replaceAll(' ', '-');
/** The behaviours or the animations of one block, as a section of its page. Nothing for a block that has none. */
const sectionOf = (name, every, { heading, column, page: where, lead }) => {
  const own = every.filter(({ blocks }) => blocks.includes(name));
  if (own.length === 0) return '';
  return `## ${heading}

${lead} The [${where}](/library/${where}/) page has every one, and the blocks that take it.

{% table %}
- ${column}
- What it does
- How
---
${own.map(({ title, what, option, add }) => [`- [${title}](/library/${where}/#${option || add ? anchor(title) : 'comes-with-a-block'})`, `- ${what}`, `- ${option ? `Set ${code(option)}` : add ? 'Write the blocks' : 'Comes with the block'}`].join('\n')).join('\n---\n')}
{% /table %}

`;
};
const behavioursOf = (name) => sectionOf(name, behaviours, { heading: 'Behaviours', column: 'Behaviour', page: 'behaviours', lead: 'What a visitor can do with this block.' });
const animationsOf = (name) => sectionOf(name, animations, { heading: 'Animation', column: 'Animation', page: 'animation', lead: 'What moves on this block.' });
/** True for one that is added to a block: an option, or blocks wired together by a name. The rest are part of one block. */
const added = ({ option, add }) => Boolean(option || add);
/**
 * Every behaviour or animation. First the ones that are added to a block, each drawn on a block that does
 * not have it until it is written, with what can be changed. Then the ones that are part of one block.
 */
const everyOne = (every, column) => {
  const add = every.filter(added);
  const own = every.filter((one) => !added(one));
  return `## Add to a block

Each of these is written on a block that does not have it until you ask.

{% table %}
- ${column}
- What it does
- Blocks
- How
---
${add.map(({ title, what, blocks, option }) => [`- [${title}](#${anchor(title)})`, `- ${what}`, `- ${linked(blocks)}`, `- ${option ? `Set ${code(option)}` : 'Write the blocks'}`].join('\n')).join('\n---\n')}
{% /table %}

${add
  .map(
    ({ title, what, blocks, option, example, replay, decoration, change, seeBlock }) => `## ${title}

${what}${option ? ` Set ${code(option)} on ${blocks.length === 1 ? 'a' : 'any of'} ${linked(blocks)}.` : ` Write ${linked(blocks)}.`}${seeBlock ? ` Its page has it live.` : ''}${decoration ? ' It is decoration, so it is left out unless it is asked for.' : ''}${example ? `\n\n${replay ? replayed(example) : both(example)}` : ''}${change ? `\n\n**What can change.** ${change}` : ''}`,
  )
  .join('\n\n')}

## Comes with a block

These are part of one block, or of every page. They can’t be moved to another block. The block’s page has each one live.

{% table %}
- ${column}
- What it does
- Where
---
${own.map(({ title, what, blocks }) => [`- ${title}`, `- ${what}`, `- ${blocks.length > 0 ? linked(blocks) : 'Every page'}`].join('\n')).join('\n---\n')}
{% /table %}`;
};

// What a site has that is no block: its look, what moves, and what a visitor can do. The package's guides for agents hold the same facts.
Object.assign(byHand, {
  theme: `---
title: theme
description: A Carapace site's look is a short list of named values. Change one and every page and block follows, in light and in dark.
sectionLinks: true
---

# theme

A site’s look is a short list of named values: its colours, fonts, corners, space and speed. Every block reads them, so one change redraws every page. Two sites on the same blocks need not look alike.

## Example

The same content, four times. No block in it changes, only the theme’s values.

### This site

{% section %}
#### Tune-up {% badge label="Popular" tone="accent" /%}

Brakes, gears and wheels checked, in a day.

{% stack direction="row" gap="sm" %}
{% button href="/library/button/" label="Book a day" /%}

{% button href="/library/button/" label="See the prices" tone="plain" /%}
{% /stack %}

{% callout type="tip" %}
Bring the bike before ten and ride it home the same day.
{% /callout %}
{% /section %}

### What a new site starts with

{% section %}
#### Tune-up {% badge label="Popular" tone="accent" /%}

Brakes, gears and wheels checked, in a day.

{% stack direction="row" gap="sm" %}
{% button href="/library/button/" label="Book a day" /%}

{% button href="/library/button/" label="See the prices" tone="plain" /%}
{% /stack %}

{% callout type="tip" %}
Bring the bike before ten and ride it home the same day.
{% /callout %}
{% /section %}

### Dark and round

{% section %}
#### Tune-up {% badge label="Popular" tone="accent" /%}

Brakes, gears and wheels checked, in a day.

{% stack direction="row" gap="sm" %}
{% button href="/library/button/" label="Book a day" /%}

{% button href="/library/button/" label="See the prices" tone="plain" /%}
{% /stack %}

{% callout type="tip" %}
Bring the bike before ten and ride it home the same day.
{% /callout %}
{% /section %}

### Square and still

{% section %}
#### Tune-up {% badge label="Popular" tone="accent" /%}

Brakes, gears and wheels checked, in a day.

{% stack direction="row" gap="sm" %}
{% button href="/library/button/" label="Book a day" /%}

{% button href="/library/button/" label="See the prices" tone="plain" /%}
{% /stack %}

{% callout type="tip" %}
Bring the bike before ten and ride it home the same day.
{% /callout %}
{% /section %}

## How it is written

The values go in \`src/styles/custom.css\`. Only the ones that change are written.

\`\`\`css
:root {
  --accent: #2f6b3a;
  --font-heading: Georgia, serif;
  --radius: 0;
}
\`\`\`

## The names

{% table %}
- Group
- Names
- What they change
---
- Brand
- \`--accent\`, \`--on-accent\`, \`--accent-ink\`, \`--accent-soft\`
- Buttons and the words on them, links, a pale wash.
---
- Surfaces
- \`--paper\`, \`--paper-2\`, \`--line\`, \`--text\`, \`--muted\`, \`--ink\`, \`--band\`
- The page, quiet boxes, borders, text, headings, the dark bands.
---
- Status
- \`--note\`, \`--tip\`, \`--warn\`, \`--error\`
- The four [callouts](/library/callout/), and a [badge](/library/badge/).
---
- Type
- \`--font\`, \`--font-heading\`, \`--mono\`
- Text, headings, code.
---
- Shape
- \`--radius\`, \`--radius-sm\`
- Corners.
---
- Space
- \`--gap-sm\`, \`--gap-md\`, \`--gap-lg\`, \`--measure\`, \`--wide\`
- Gaps, the width of a column of text, and the width of the page.
---
- Motion
- \`--speed\`, \`--ease\`
- How fast anything moves. See [animation](/library/animation/).
{% /table %}

## Light and dark

Every site has both, and a visitor’s device picks. A colour is set once for light and once for dark.

\`\`\`css
@media (prefers-color-scheme: dark) {
  :root {
    --accent: #8fd19b;
  }
}
\`\`\`

A switch in the header, for a visitor to pick for themselves, is one line in \`content/site.json\`: \`"colourSwitch": true\`.

## Fonts

A font is a file in the site’s own folder, never a link to another site. Two files is the budget: one for headings, one for text.

## What the check holds

- **Text that can’t be read.** Text and what it sits on must reach 4.5 to 1, in light and in dark. The check names the pair.
- **A name that is a typo**, such as \`--acent\`. That line would change nothing.
`,
  frame: `---
title: frame
description: The frame around every page of a Carapace site. The header, the menu, the footer and a notice, most of it set in one small file.
sectionLinks: true
---

# frame

The frame is what every page sits in: the header with the site’s name and menu, and the footer. A site has one, and Carapace draws it.

## What is set with no code

Most of the frame is a few lines in \`content/site.json\`.

\`\`\`json
{
  "name": "Mill Lane Cycles",
  "nav": [
    { "label": "Repairs", "href": "/repairs/" },
    { "label": "Prices", "href": "/prices/" }
  ],
  "action": { "label": "Book a day", "href": "/book/" },
  "notice": "Closed 24 December to 2 January."
}
\`\`\`

{% table %}
- Line
- What it sets
---
- \`name\`
- The site’s name, in the header and in search results.
---
- \`nav\`
- The menu. Past three links it folds behind a button on a phone.
---
- \`action\`
- One button at the end of the header.
---
- \`notice\`
- One line across the top of every page. Take it out when it is over.
---
- \`colourSwitch\`
- A switch between light and dark, for the visitor to pick.
{% /table %}

## What Carapace does by itself

- A page inside a folder shows the way back up.
- The menu marks the page a visitor is on.
- A link at the very top skips to the page’s content, for a keyboard.

## A logo, or a footer of the site’s own

These go in the site’s layout, \`src/layouts/Site.astro\`, which fills named places in Carapace’s frame: the head, the brand, the end of the header, and the footer. It is the site’s code, so a change to it waits for the owner’s approval.

A logo saved as \`src/assets/logo.svg\` is also drawn on the picture a shared link shows.

## Colours and fonts

Not here. The frame reads the [theme](/library/theme/) like every block does.
`,
  shape: `---
title: shape
description: The three shapes a Carapace page can take. A plain page, a landing page as wide as the header, an article with its sections listed, and docs with a menu.
sectionLinks: true
---

# shape

A page’s shape is how wide it is and what sits beside it. It is one line in the page’s metadata, and a page with no line is a plain column of text.

## The shapes

{% table %}
- Shape
- What the page gets
- For
---
- None
- One column, at the width that reads well.
- A contact page, a privacy page, most pages.
---
- \`landing\`
- The page is as wide as the header, so blocks can run in columns and bands.
- A home page, a pricing page.
---
- \`article\`
- A list of the page’s sections beside it, and a link on each heading.
- A long post or a guide.
---
- \`docs\`
- That list, and a menu of the pages in the same folder.
- A set of pages read in order. This page has it.
{% /table %}

## How it is written

\`\`\`markdoc
---
title: Prices
description: What a repair costs, from a puncture to a full service.
shape: landing
---
\`\`\`

## The rest of a page’s metadata

{% table %}
- Line
- What it does
---
- \`title\` \\*
- The page’s name, in the browser’s tab and in search results.
---
- \`description\` \\*
- The line under it in a search result, and on a shared link.
---
- \`order\`
- Where the page comes in a \`docs\` menu.
---
- \`sectionLinks\`
- A link on each heading, on a page of any shape.
{% /table %}

\\* Required.

## Many pages of one kind

A blog post, a recipe or an event is a page like any other, with fields of its own. That is a [collection](/library/collections/).
`,
  collections: `---
title: collections
description: A Carapace collection is many pages of one kind, such as posts, recipes or events. Each is one file, with the same fields, held by the check.
sectionLinks: true
---

# collections

When a site has many of one kind of thing, such as posts, recipes, events or people, it is a collection. Each entry is one file in a folder, every entry has the same fields, and the check holds each one to them.

## The three parts

1. **The fields**, named once in \`carapace.settings.json\`.
2. **One file for each entry**, in the collection’s folder in \`content/\`.
3. **A page that shows them**, with the [collection](/library/collection/) block.

## The fields

\`\`\`json
{
  "collections": {
    "recipes": {
      "pages": true,
      "fields": {
        "serves": { "type": "number", "required": true },
        "minutes": { "type": "number", "label": "Takes (minutes)" },
        "kind": { "type": "string", "values": ["hot", "cold"] }
      }
    }
  }
}
\`\`\`

\`"pages": true\` gives each entry a page of its own. Without it, entries only show in a list.

## An entry

\`content/recipes/hot-toddy.mdoc\`, which becomes the page \`/recipes/hot-toddy/\`.

\`\`\`markdoc
---
title: Hot toddy
description: Whisky, honey and lemon in hot water, for a cold night.
serves: 1
minutes: 5
kind: hot
---

# Hot toddy

Warm the glass first.
\`\`\`

An entry is a page, so it takes a [shape](/library/shape/) and any block.

## Showing them

The [collection](/library/collection/) block lists the entries on any page, sorted, filtered or cut to the newest few. Its page has every option.

## What the check holds

- A required field that is missing, with the file and the line.
- A value that is not one the field takes, such as \`kind: warm\`.

## When not to

Three cards that won’t grow are a [grid](/library/grid/) of [card](/library/card/) blocks, written in the page.
`,
  animation: `---
title: animation
description: What moves on a Carapace site with nothing written, how to make it faster, slower or still, and the four rules for animation of a site's own.
sectionLinks: true
---

# animation

A site moves a little with nothing written. All of it runs at the theme’s speed, and none of it runs for a visitor who has asked their device for less motion.

${everyOne(animations, 'Animation')}

## Faster, slower or still

Two names in \`src/styles/custom.css\`. \`--speed: 0s\` turns all of it off.

\`\`\`css
:root {
  --speed: 200ms;
  --ease: ease-out;
}
\`\`\`

The four looks on the [theme](/library/theme/) page differ in this too: one is slower and one is still.

## Animation of a site’s own

It goes in \`src/styles/custom.css\`. Four rules, and the check says nothing:

1. Write the time as \`var(--speed)\`. Then it is 0 for a visitor who asks for less motion.
2. Move \`opacity\`, \`transform\` or a colour. A width, a height or a position makes the page jump.
3. Let it end. Nothing loops for ever.
4. Start it from something the visitor does, such as the pointer over it.

\`\`\`css
.card img {
  transition: transform var(--speed) var(--ease);
}

.card:hover img {
  transform: scale(1.03);
}
\`\`\`
`,
  behaviours: `---
title: behaviours
description: What a visitor can do on a Carapace page with no script written, and which blocks take each one. Tabs, a search box, sums, and more.
sectionLinks: true
---

# behaviours

A behaviour is one thing a visitor can do: step through a row, search a list, open a picture large. A block either comes with one or takes it as an option, so a behaviour is content like any other and no script is written. With scripts off, the block under it still reads as a plain page.

${everyOne(behaviours, 'Behaviour')}

## Something else

A site can have a script of its own for what is not here. It is the site’s code, so it waits for the owner’s approval, and the check opens the page in a real browser to see that it works and calls no other site. The [developers](/docs/developers/) page has how.
`,
});

// The groups, and the blocks in each, from the most used to the least. The words are the ones other
// libraries use, so nobody has to learn ours. A block the registry gains shows under "More" until it is placed.
// The blocks' groups, and the blocks in each, from the most used to the least.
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
/**
 * The types, each a part of the side list that opens and shuts (Mike, 2026-12-29: one for each
 * type, "rather than having one huge list with things all over the place"). From the widest to the
 * narrowest: the whole site, a page, the blocks a page is made of, then what a block can do and how it moves.
 * `names` are pages. `links` are the sections of one page, `page`.
 */
const types = [
  { title: 'Blocks', about: 'What goes on a page.', groups },
  { title: 'Site', about: 'Set once, for the whole site or for a kind of page.', names: ['theme', 'frame', 'shape', 'collections'] },
  { title: 'Behaviours', about: 'What a visitor can do with a block.', page: 'behaviours', links: behaviours.filter(added).map(({ title, what }) => ({ text: title, what, href: `/library/behaviours/#${anchor(title)}` })) },
  { title: 'Animation', about: 'What moves, and how fast.', page: 'animation', links: animations.filter(added).map(({ title, what }) => ({ text: title, what, href: `/library/animation/#${anchor(title)}` })) },
];
const list = `${JSON.stringify({ types: types.map(({ about, links, ...type }) => ({ ...type, ...(links ? { links: links.map(({ text, href }) => ({ text, href })) } : {}) })) }, null, 2)}\n`;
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
/** What can't be drawn twice on one page is shown as pictures of a real page, each with the Markdoc that made it. */
const heroLayouts = {
  split: 'The hero with the picture beside the words',
  stacked: 'The hero with the words centred and the picture under them',
  cover: 'The hero with the picture behind the words, darkened, from edge to edge',
};
const heroWith = (layout) => `{% hero image="./workshop.jpg" alt="Two people repairing a bicycle"${layout === 'split' ? '' : ` layout="${layout}"`} %}
# Bikes fixed while you wait

Repairs, parts and honest advice since 1987.

{% button href="/contact/" label="Book a repair" /%}
{% /hero %}`;
const pictured = {
  hero: `
## layout

Where the picture goes. A page takes one hero, so each layout is shown here as a picture of a real page.

${Object.entries(heroLayouts)
  .map(([layout, alt]) => `### ${layout}${layout === 'split' ? ' (default)' : ''}\n\n![${alt}](./hero-${layout}.jpg)\n\n${fence(heroWith(layout))}`)
  .join('\n\n')}
`,
};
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

${[Object.keys(block.attributes).length > 0 ? '[Options](#options)' : '', behavioursOf(name) ? '[Behaviours](#behaviours)' : '', animationsOf(name) ? '[Animation](#animation)' : ''].filter(Boolean).join(' · ')}

## Example

${notDrawn[name] ? `${notDrawn[name]}\n\n` : ''}${drawn(name, example, 3)}

${together[name] ? `## ${togetherTitle[name] ?? 'Together'}\n\n${drawn(name, together[name], 3)}\n\n` : ''}${name === 'form' ? `## Every field\n\nEach kind of field a form takes, drawn here outside a form, so nothing is sent. Each has its own page.\n\n{% section %}\n${Object.entries(fields).map(([kind, field]) => fieldTag(kind, field)).join('\n\n')}\n\n{% field kind="button" label="Send message" /%}\n{% /section %}\n\n${Object.keys(fields).map((kind) => `- [${kind} field](/library/${kind}-field/)`).join('\n')}\n\n` : ''}## Options

${table(block)}

${behavioursOf(name)}${animationsOf(name)}${name === 'icon' ? `## Every icon\n\nThe name under each one is what goes in \`name\`.\n\n{% icons /%}\n` : ''}${pictured[name] ?? ''}${options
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
  theme: 'Colours, fonts, corners and space, set once.',
  animation: 'What moves, and how fast.',
  frame: 'The header, the menu and the footer.',
  shape: 'How wide a page is, and what sits beside it.',
  collections: 'Many pages of one kind, such as posts.',
  behaviours: 'What a visitor can do, with no script.',
  gallery: 'Pictures in a grid, cropped to one shape.',
  business: 'The business’s address, phone and hours.',
  steps: 'A numbered list drawn as steps.',
  badge: 'A word or two in a small pill.',
  quote: 'What someone said, with their name.',
};
const blurb = (name) => shorter[name] ?? short(registry[name]?.description ?? (name.endsWith('-field') ? fields[name.slice(0, -6)].what : name === 'markdown' ? 'What a page holds with no block at all.' : 'A picture, with its description.'));

const cards = (items) => `{% grid columns=3 %}\n${items.join('\n\n')}\n{% /grid %}`;
const pageCard = (name, level) => `{% card href="${address(name)}" %}\n${'#'.repeat(level)} ${name}\n\n${blurb(name)}\n{% /card %}`;
const blockGroups = types.find(({ title }) => title === 'Blocks').groups;

/** The blocks' front page: every block under its group, most used first. */
const index = page(`---
title: Blocks
description: Every block a Carapace site comes with, in six groups. Each has a page that draws it, with its Markdoc and its options.
sectionLinks: true
---

# Blocks

A page is Markdown plus blocks. ${Object.keys(registry).length} come with Carapace and cover most of what a site needs. Each has a page that draws it, with its Markdoc and its options.

A site can add blocks of its own, and a [plugin](/docs/plugins/) can bring more. What is set once for the whole site is under [Site](/library/site/). What a visitor can do is under [Behaviours](/library/behaviours/), and what moves is under [Animation](/library/animation/).

${blockGroups
  .map(
    (group) =>
      `## ${group.title}\n\n${cards(group.names.map((name) => pageCard(name, 3)))}${group.names
        .filter((name) => inside[name])
        .map((name) => `\n\n${name === 'form' ? 'The kinds of field a form takes' : `Inside ${name}`}: ${inside[name].map((part) => `[${part.replace(/-field$/, '').replaceAll('-', ' ')}](${address(part)})`).join(', ')}.`)
        .join('')}`,
  )
  .join('\n\n')}
`);

/** What is set once: the four parts of Site, each with its own page. */
byHand.site = `---
title: Site
description: The four things a Carapace site sets once, for every page to follow. Its theme, its frame, the shape of a page and its collections.
---

# Site

Four things are set once and every page follows. A block never has to repeat them.

${cards(types.find(({ title }) => title === 'Site').names.map((name) => pageCard(name, 2)))}
`;

/** Every file, by its path under content/library/. A picture is `null`: a copy of one beside this script. */
const files = { 'index.mdoc': index };
for (const [name, source] of Object.entries(byHand)) files[`${name}/index.mdoc`] = page(source);
files['image/workshop.jpg'] = null;
for (const [kind, field] of Object.entries(fields)) files[`${kind}-field/index.mdoc`] = page(fieldPage(kind, field));
for (const [name, block] of Object.entries(registry)) {
  files[`${name}/index.mdoc`] = usage(name, block);
  for (const [, file] of (pictured[name] ?? '').matchAll(/\]\(\.\/([\w-]+\.jpg)\)/g)) files[`${name}/${file}`] = null;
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
