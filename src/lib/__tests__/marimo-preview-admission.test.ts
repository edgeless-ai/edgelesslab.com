import { describe, it, expect } from 'vitest';
import { MARIMO_PREVIEW_LIMIT, selectMarimoPreviews, type PreviewRect } from '../marimo-preview-admission';
const rect = (id: string, top = 100, bottom = 300, left = 0, right = 300): PreviewRect => ({ id, top, bottom, left, right });
describe('gallery-wide preview admission', () => {
  it('bounds every category with stable DOM-order ties', () => {
    expect(selectMarimoPreviews(Array.from({length: 20}, (_, i) => rect(String(i))),1440,900)).toEqual(['0','1','2']);
    expect(MARIMO_PREVIEW_LIMIT).toBe(3);
  });
  it('excludes offscreen, horizontal, and zero-area cards', () => {
    expect(selectMarimoPreviews([rect('below',901,1100),rect('above',-300,0),rect('right',100,300,1440,1600),rect('zero',100,100),rect('live')],1440,900)).toEqual(['live']);
  });
  it('ranks visible fraction before viewport-center distance', () => {
    expect(selectMarimoPreviews([rect('partial',-100,100),rect('far',100,200),rect('center',400,500)],1440,900)).toEqual(['center','far','partial']);
  });
  it('adapts to narrow viewports and removes departed cards', () => {
    expect(selectMarimoPreviews([rect('one',0,200),rect('two',250,450),rect('three',900,1100)],390,844)).toEqual(['two','one']);
    expect(selectMarimoPreviews([rect('departed',-300,-100)],390,844)).toEqual([]);
  });
  it('uses distinct element IDs, not notebook URLs', () => {
    expect(selectMarimoPreviews([rect('element-a'),rect('element-b')],390,844)).toEqual(['element-a','element-b']);
  });
});
