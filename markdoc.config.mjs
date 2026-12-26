import prism from '@astrojs/markdoc/prism';
import carapaceMarkdoc from '@carapace-cms/astro/markdoc';

// prism() colours code blocks with class names, never inline styles, so the security policy holds.
export default { extends: [carapaceMarkdoc(), prism()] };
