/** Page layouts the renderer knows. */
export const TEMPLATES = { studio: 'Studio', banner: 'Banner', ledger: 'Ledger', minimal: 'Minimal', margin: 'Margin', compact: 'Compact', corner: 'Corner', poster: 'Poster', soft: 'Soft', frame: 'Frame' };
/** Ready-made looks: a layout with a colour. Each needs a preview, so run npm run previews after a change. */
export const THEMES = {
  studio: { name: 'Studio', template: 'studio', accent: '#12355f', note: 'A thin navy line and plenty of room. Suits most services.' },
  banner: { name: 'Banner', template: 'banner', accent: '#1f4e5f', note: 'Your name across the top in deep teal.' },
  ledger: { name: 'Ledger', template: 'ledger', accent: '#7a2e1d', note: 'Serif type, a centred heading and a ruled grid.' },
  minimal: { name: 'Minimal', template: 'minimal', accent: '#12355f', note: 'Black ink on white, with nothing extra.' },
  margin: { name: 'Margin', template: 'margin', accent: '#2f5d3a', note: 'A green spine down the left of every page.' },
  compact: { name: 'Compact', template: 'compact', accent: '#12355f', note: 'Tighter rows that fit long item lists.' },
  cobalt: { name: 'Cobalt', template: 'poster', accent: '#1d4fd8', note: 'A headline-sized title over a bright blue bar.' },
  marigold: { name: 'Marigold', template: 'corner', accent: '#f2b01e', note: 'A warm yellow block holds the title and number.' },
  rosewood: { name: 'Rosewood', template: 'soft', accent: '#8c2f45', note: 'A pale rose heading with deep red type.' },
  evergreen: { name: 'Evergreen', template: 'frame', accent: '#1d4a3c', note: 'A dark green frame around every page.' },
  midnight: { name: 'Midnight', template: 'banner', accent: '#14171f', note: 'A near-black heading with crisp white type.' },
  ember: { name: 'Ember', template: 'poster', accent: '#c2311f', note: 'A large red title that is hard to miss.' },
  lagoon: { name: 'Lagoon', template: 'corner', accent: '#0f6f7a', note: 'A sea-blue block in the top corner.' },
  sage: { name: 'Sage', template: 'soft', accent: '#4a6e54', note: 'Quiet green tones for calm, careful work.' },
  terracotta: { name: 'Terracotta', template: 'banner', accent: '#a8452c', note: 'A baked-clay heading with an earthy feel.' },
  plum: { name: 'Plum', template: 'frame', accent: '#5b2a55', note: 'A rich plum border with a formal look.' },
  indigo: { name: 'Indigo', template: 'margin', accent: '#2c3a8c', note: 'A deep indigo spine and matching table.' },
  heritage: { name: 'Heritage', template: 'ledger', accent: '#6b5314', note: 'Classic serif type with old-gold rules.' },
};
