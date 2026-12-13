export async function listenerMap(page, { max = 3000 } = {}) {
  const cdp = await page.context().newCDPSession(page);
  const types = async (objectId) => new Set((await cdp.send('DOMDebugger.getEventListeners', { objectId })).listeners.map((l) => l.type));
  try {
    const { result: win } = await cdp.send('Runtime.evaluate', { expression: 'window', objectGroup: 'lm' });
    const { result: doc } = await cdp.send('Runtime.evaluate', { expression: 'document', objectGroup: 'lm' });
    const global = new Set([...(await types(win.objectId)), ...(await types(doc.objectId))]);
    const { result: arr } = await cdp.send('Runtime.evaluate', { expression: `[document.documentElement, document.body, ...document.querySelectorAll('body *')].slice(0, ${max})`, objectGroup: 'lm' });
    const { result: props } = await cdp.send('Runtime.getProperties', { objectId: arr.objectId, ownProperties: true });
    const elements = [];
    for (const p of props) {
      if (!p.value?.objectId || !/^\d+$/.test(p.name)) continue;
      const t = await types(p.value.objectId);
      if (!t.size) continue;
      const { result } = await cdp.send('Runtime.callFunctionOn', {
        objectId: p.value.objectId,
        returnByValue: true,
        functionDeclaration: `function () {
          const all = document.querySelectorAll('body *').length || 1;
          const root = this === document.body || this === document.documentElement || this.querySelectorAll('*').length > all * 0.4;
          const i = window.__a11y.info(this);
          return { selector: i ? i.selector : (this === document.body ? 'body' : 'html'), tag: this.tagName.toLowerCase(), name: i ? i.name : '', visible: i ? i.visible : true, rect: i ? i.rect : null, root, tabIndex: this.tabIndex, native: this.matches('a[href],button,input,select,textarea,summary,option,label,[contenteditable=""],[contenteditable=true]') };
        }`,
      });
      elements.push({ ...result.value, types: [...t] });
    }
    for (const e of elements.filter((x) => x.root)) for (const t of e.types) global.add(t);
    return { global: [...global], elements };
  } finally {
    await cdp.send('Runtime.releaseObjectGroup', { objectGroup: 'lm' }).catch(() => {});
    await cdp.detach().catch(() => {});
  }
}

export const KEY = ['keydown', 'keyup', 'keypress'];
export const PRESS = ['pointerdown', 'mousedown', 'touchstart'];
export const MOVE = ['pointermove', 'mousemove', 'touchmove', 'drag', 'dragstart'];
export const CLICK = ['click', 'mouseup', 'pointerup', 'touchend'];
export const has = (types, list) => list.some((t) => types.includes(t));
