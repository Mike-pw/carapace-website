// This site's own blocks. Carapace reads this file with nothing else to change.
export const blocks = {
  field: {
    description: 'One form field, drawn as the form block draws it, that sends nothing.',
    useWhen: 'Only on the library’s pages, to show a kind of field. A real form is the form block, with its fields in carapace.settings.json.',
    attributes: {
      kind: {
        type: 'string',
        description: 'Which kind of field, or the form’s button.',
        required: false,
        values: ['text', 'email', 'phone', 'number', 'date', 'long-text', 'choice', 'checkbox', 'button'],
        default: 'text',
      },
      label: { type: 'string', description: 'The words beside the field, or on the button.', required: true },
      options: { type: 'string', description: 'For a choice: what can be picked, with a comma between each.', required: false },
      required: { type: 'boolean', description: 'Whether the field has to be filled in.', required: false, default: false },
    },
    children: 'none',
    example: '{% field kind="email" label="Email" /%}',
    markdown: ({ label }) => `- ${label}`,
    behaviour: null,
    component: './src/blocks/Field.astro',
  },
  icons: {
    description: 'Every icon the icon block takes, each with its name.',
    useWhen: 'Only on the library’s icon page.',
    attributes: {},
    children: 'none',
    example: '{% icons /%}',
    markdown: () => '',
    behaviour: 'icon-find',
    component: './src/blocks/Icons.astro',
  },
  shot: {
    description: 'A drawn picture of one step of how Carapace works.',
    useWhen: 'On this site’s own pages, where a screenshot would be a wall of text.',
    attributes: {
      kind: {
        type: 'string',
        description: 'Which step.',
        required: true,
        values: ['command', 'connect', 'ask', 'build', 'preview', 'checks', 'approve', 'refused', 'caught'],
      },
      caption: { type: 'string', description: 'A line under the picture.', required: false },
    },
    children: 'none',
    example: '{% shot kind="ask" /%}',
    markdown: ({ caption }) => (caption ? String(caption) : ''),
    behaviour: null,
    component: './src/blocks/Shot.astro',
  },
};
