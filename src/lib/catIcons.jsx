import { Code2, LayoutTemplate, Workflow, Puzzle, Blocks, Gamepad2, Palette, Plug, Package } from 'lucide-react';

/* Category icons — lucide glyphs keyed by category slug. The marketplace and
   the admin panel both render these instead of emoji characters, so every
   category reads as a clean vector icon everywhere (per the ZERO reference). */
const MAP = {
  'source-code': Code2,
  'website-templates': LayoutTemplate,
  'scripts-automation': Workflow,
  'plugins-extensions': Puzzle,
  'minecraft': Blocks,
  'game-assets': Gamepad2,
  'ui-kits-graphics': Palette,
  'apis-tools': Plug
};

export function CatIcon({ slug, size = 18, strokeWidth = 1.9 }) {
  const Glyph = MAP[slug] || Package;
  return <Glyph size={size} strokeWidth={strokeWidth} aria-hidden="true" />;
}

export default CatIcon;
