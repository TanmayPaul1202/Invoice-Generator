import { readFileSync } from 'node:fs';
import { PDFDocument } from '@cantoo/pdf-lib';
import fontkit from '@cantoo/fontkit';
import { expect, it } from 'vitest';

it.each(['Inter-Regular', 'Inter-Bold', 'Serif-Regular', 'Serif-Bold'])('%s embeds as a small subset with the rupee sign', async (n) => {
  const bytes = readFileSync(`src/assets/fonts/${n}.ttf`); expect(fontkit.create(bytes).characterSet).toContain(0x20b9);
  const d = await PDFDocument.create(); d.registerFontkit(fontkit); const font = await d.embedFont(bytes, { subset: true, features: { liga: false, calt: false, clig: false } });
  d.addPage().drawText('Tax invoice ₹2,914.00 é', { font }); expect((await d.save()).length).toBeLessThan(40000);
});
