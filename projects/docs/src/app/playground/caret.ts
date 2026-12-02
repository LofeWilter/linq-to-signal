const COPIED = [
  'box-sizing',
  'width',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'border-top-width',
  'border-right-width',
  'border-bottom-width',
  'border-left-width',
  'border-style',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'line-height',
  'letter-spacing',
  'tab-size',
  'text-indent',
  'word-break',
];

/**
 * Where the caret at `index` is drawn, relative to the textarea's border box. Copies the
 * textarea's text layout into a hidden div and measures a marker at that index.
 */
export function caretOffset(
  el: HTMLTextAreaElement,
  index: number,
): { top: number; left: number; height: number } {
  const style = getComputedStyle(el);
  const mirror = document.createElement('div');
  for (const prop of COPIED) mirror.style.setProperty(prop, style.getPropertyValue(prop));
  Object.assign(mirror.style, {
    position: 'absolute',
    visibility: 'hidden',
    top: '0',
    left: '0',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'break-word',
  });
  mirror.textContent = el.value.slice(0, index);
  const marker = document.createElement('span');
  marker.textContent = el.value.slice(index, index + 1) || '.';
  mirror.append(marker);
  document.body.append(mirror);
  const result = {
    top: marker.offsetTop - el.scrollTop,
    left: marker.offsetLeft - el.scrollLeft,
    height: parseFloat(style.lineHeight) || 20,
  };
  mirror.remove();
  return result;
}
