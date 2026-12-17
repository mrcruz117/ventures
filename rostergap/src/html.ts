export type HtmlText = {
  readonly kind: "text";
  readonly value: string;
};

export type HtmlElement = {
  readonly kind: "element";
  readonly tag: string;
  readonly attrs: ReadonlyMap<string, string>;
  readonly classes: readonly string[];
  readonly children: HtmlNode[];
};

export type HtmlNode = HtmlElement | HtmlText;

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  rsquo: "'",
  lsquo: "'",
  rdquo: '"',
  ldquo: '"',
  prime: "'",
  Prime: '"',
  ndash: "-",
  mdash: "-",
  aacute: "á",
  Aacute: "Á",
  eacute: "é",
  Eacute: "É",
  egrave: "è",
  iacute: "í",
  oacute: "ó",
  uacute: "ú",
  ntilde: "ñ",
  Ntilde: "Ñ",
  uuml: "ü",
  ouml: "ö",
  auml: "ä",
  ccedil: "ç",
};

const VOID_TAGS = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);

const RAW_TEXT_TAGS = new Set(["script", "style", "template"]);

const BLOCK_CLOSES_P = new Set([
  "address",
  "article",
  "aside",
  "blockquote",
  "div",
  "dl",
  "fieldset",
  "footer",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "header",
  "hr",
  "main",
  "nav",
  "ol",
  "p",
  "pre",
  "section",
  "table",
  "ul",
]);

export function decodeHtmlEntities(input: string): string {
  if (!input.includes("&")) return input;
  return input.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (match, body: string) => {
    if (body.startsWith("#x") || body.startsWith("#X")) {
      const cp = Number.parseInt(body.slice(2), 16);
      return Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : match;
    }
    if (body.startsWith("#")) {
      const cp = Number.parseInt(body.slice(1), 10);
      return Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : match;
    }
    return NAMED_ENTITIES[body] ?? match;
  });
}

function isWhitespace(ch: string): boolean {
  return ch === " " || ch === "\t" || ch === "\n" || ch === "\r" || ch === "\f";
}

function isTagNameChar(ch: string): boolean {
  const c = ch.charCodeAt(0);
  return (
    (c >= 97 && c <= 122) ||
    (c >= 65 && c <= 90) ||
    (c >= 48 && c <= 57) ||
    c === 45 ||
    c === 58
  );
}

function popToTag(stack: HtmlElement[], tag: string): void {
  for (let i = stack.length - 1; i >= 1; i--) {
    const el = stack[i];
    if (el && el.tag === tag) {
      stack.length = i;
      return;
    }
  }
}

function autoCloseBefore(stack: HtmlElement[], tag: string): void {
  const top = stack[stack.length - 1];
  if (!top) return;
  if (BLOCK_CLOSES_P.has(tag) && top.tag === "p") {
    stack.pop();
    return;
  }
  if (tag === "li") {
    for (let i = stack.length - 1; i >= 1; i--) {
      const el = stack[i];
      if (!el) break;
      if (el.tag === "li") {
        stack.length = i;
        return;
      }
      if (el.tag === "ul" || el.tag === "ol") return;
    }
    return;
  }
  if (tag === "tr") {
    for (let i = stack.length - 1; i >= 1; i--) {
      const el = stack[i];
      if (!el) break;
      if (el.tag === "tr") {
        stack.length = i;
        return;
      }
      if (el.tag === "table" || el.tag === "tbody" || el.tag === "thead" || el.tag === "tfoot") {
        return;
      }
    }
    return;
  }
  if (tag === "td" || tag === "th") {
    for (let i = stack.length - 1; i >= 1; i--) {
      const el = stack[i];
      if (!el) break;
      if (el.tag === "td" || el.tag === "th") {
        stack.length = i;
        return;
      }
      if (el.tag === "tr" || el.tag === "table") return;
    }
  }
}

export function parseHtml(html: string): HtmlElement {
  const root: HtmlElement = {
    kind: "element",
    tag: "#document",
    attrs: new Map(),
    classes: [],
    children: [],
  };
  const stack: HtmlElement[] = [root];
  const len = html.length;
  let pos = 0;

  while (pos < len) {
    const lt = html.indexOf("<", pos);
    if (lt === -1) {
      const text = decodeHtmlEntities(html.slice(pos));
      if (text.length > 0) {
        stack[stack.length - 1]?.children.push({ kind: "text", value: text });
      }
      break;
    }

    if (lt > pos) {
      const text = decodeHtmlEntities(html.slice(pos, lt));
      if (text.length > 0) {
        stack[stack.length - 1]?.children.push({ kind: "text", value: text });
      }
    }

    if (html.startsWith("<!--", lt)) {
      const end = html.indexOf("-->", lt + 4);
      pos = end === -1 ? len : end + 3;
      continue;
    }

    if (html.startsWith("<!", lt) || html.startsWith("<?", lt)) {
      const end = html.indexOf(">", lt + 2);
      pos = end === -1 ? len : end + 1;
      continue;
    }

    if (html[lt + 1] === "/") {
      let i = lt + 2;
      while (i < len && isWhitespace(html[i] ?? "")) i++;
      const start = i;
      while (i < len && isTagNameChar(html[i] ?? "")) i++;
      const closeTag = html.slice(start, i).toLowerCase();
      const gt = html.indexOf(">", i);
      pos = gt === -1 ? len : gt + 1;
      if (closeTag.length > 0) popToTag(stack, closeTag);
      continue;
    }

    const firstAfterLt = html[lt + 1] ?? "";
    if (!isTagNameChar(firstAfterLt)) {
      stack[stack.length - 1]?.children.push({ kind: "text", value: "<" });
      pos = lt + 1;
      continue;
    }

    let i = lt + 1;
    while (i < len && isTagNameChar(html[i] ?? "")) i++;
    const tag = html.slice(lt + 1, i).toLowerCase();

    const attrs = new Map<string, string>();
    let selfClosing = false;

    while (i < len) {
      while (i < len && isWhitespace(html[i] ?? "")) i++;
      const ch = html[i];
      if (ch === undefined) break;
      if (ch === ">") {
        i++;
        break;
      }
      if (ch === "/" && html[i + 1] === ">") {
        selfClosing = true;
        i += 2;
        break;
      }
      const attrStart = i;
      while (
        i < len &&
        !isWhitespace(html[i] ?? "") &&
        html[i] !== "=" &&
        html[i] !== ">" &&
        !(html[i] === "/" && html[i + 1] === ">")
      ) {
        i++;
      }
      const attrName = html.slice(attrStart, i).toLowerCase();
      while (i < len && isWhitespace(html[i] ?? "")) i++;

      let attrValue = "";
      if (html[i] === "=") {
        i++;
        while (i < len && isWhitespace(html[i] ?? "")) i++;
        const quote = html[i];
        if (quote === '"' || quote === "'") {
          i++;
          const valStart = i;
          const valEnd = html.indexOf(quote, i);
          if (valEnd === -1) {
            attrValue = decodeHtmlEntities(html.slice(valStart));
            i = len;
          } else {
            attrValue = decodeHtmlEntities(html.slice(valStart, valEnd));
            i = valEnd + 1;
          }
        } else {
          const valStart = i;
          while (i < len && !isWhitespace(html[i] ?? "") && html[i] !== ">") i++;
          attrValue = decodeHtmlEntities(html.slice(valStart, i));
        }
      }
      if (attrName.length > 0 && !attrs.has(attrName)) {
        attrs.set(attrName, attrValue);
      }
    }

    pos = i;

    if (RAW_TEXT_TAGS.has(tag)) {
      if (!selfClosing) {
        const closeRe = new RegExp(`</${tag}\\s*>`, "i");
        const rest = html.slice(pos);
        const match = closeRe.exec(rest);
        pos = match ? pos + match.index + match[0].length : len;
      }
      continue;
    }

    autoCloseBefore(stack, tag);

    const rawClass = attrs.get("class") ?? "";
    const classes = rawClass.length === 0 ? [] : rawClass.trim().split(/\s+/).filter(Boolean);
    const element: HtmlElement = {
      kind: "element",
      tag,
      attrs,
      classes,
      children: [],
    };
    stack[stack.length - 1]?.children.push(element);

    if (!selfClosing && !VOID_TAGS.has(tag)) {
      stack.push(element);
    }
  }

  return root;
}

export function hasClass(el: HtmlElement, className: string): boolean {
  return el.classes.includes(className);
}

export function getAttr(el: HtmlElement, name: string): string | undefined {
  return el.attrs.get(name);
}

export function normalizeWhitespace(text: string): string {
  return text.replace(/[\u00A0\s]+/g, " ").trim();
}

export function textContent(
  node: HtmlNode,
  exclude?: (el: HtmlElement) => boolean,
): string {
  const parts: string[] = [];
  const walk = (n: HtmlNode): void => {
    if (n.kind === "text") {
      parts.push(n.value);
      return;
    }
    if (exclude && exclude(n)) return;
    for (const child of n.children) walk(child);
  };
  walk(node);
  return normalizeWhitespace(parts.join(""));
}

export function findFirst(
  root: HtmlElement,
  predicate: (el: HtmlElement) => boolean,
): HtmlElement | undefined {
  for (const child of root.children) {
    if (child.kind !== "element") continue;
    if (predicate(child)) return child;
    const nested = findFirst(child, predicate);
    if (nested) return nested;
  }
  return undefined;
}

export function findAll(
  root: HtmlElement,
  predicate: (el: HtmlElement) => boolean,
): HtmlElement[] {
  const results: HtmlElement[] = [];
  const walk = (el: HtmlElement): void => {
    for (const child of el.children) {
      if (child.kind !== "element") continue;
      if (predicate(child)) results.push(child);
      walk(child);
    }
  };
  walk(root);
  return results;
}
