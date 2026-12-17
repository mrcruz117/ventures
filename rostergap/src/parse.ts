import {
  findAll,
  findFirst,
  getAttr,
  hasClass,
  parseHtml,
  textContent,
  type HtmlElement,
} from "./html.ts";
import {
  normalizeClassInfo,
  normalizeHeightInches,
  normalizeHometownState,
  normalizePositions,
  normalizeSeason,
} from "./normalize.ts";
import {
  UNKNOWN,
  type ParseFailure,
  type ParseFailureCode,
  type ParseOptions,
  type ParseResult,
  type PlayerRecord,
  type RosterSeason,
  type SidearmVariant,
  type Unknown,
} from "./types.ts";

type RawPlayerFields = {
  readonly name: string;
  readonly position?: string;
  readonly classYear?: string;
  readonly height?: string;
  readonly hometown?: string;
};

function fail(code: ParseFailureCode, reason: string, options?: ParseOptions): ParseFailure {
  options?.log?.({ kind: "failed", code, reason });
  return { ok: false, code, reason };
}

function hasUnknownField(player: PlayerRecord): boolean {
  return (
    player.positions === UNKNOWN ||
    player.classLevel === UNKNOWN ||
    player.seasonsEligibilityLeft === UNKNOWN ||
    player.heightInches === UNKNOWN ||
    player.hometownState === UNKNOWN
  );
}

function buildPlayerRecord(raw: RawPlayerFields): PlayerRecord {
  const classInfo = normalizeClassInfo(raw.classYear);
  return {
    name: raw.name,
    positions: normalizePositions(raw.position),
    classLevel: classInfo.classLevel,
    redshirt: classInfo.redshirt,
    seasonsEligibilityLeft: classInfo.seasonsEligibilityLeft,
    heightInches: normalizeHeightInches(raw.height),
    hometownState: normalizeHometownState(raw.hometown),
  };
}

function getHeadTitle(doc: HtmlElement): string | undefined {
  const head = findFirst(doc, (el) => el.tag === "head");
  const titleEl = findFirst(head ?? doc, (el) => el.tag === "title");
  return titleEl ? textContent(titleEl) : undefined;
}

function isSidearmHtml(html: string, doc: HtmlElement): boolean {
  if (/sidearm(?:\.nextgen|sports|dev|-roster|-common|-table|-skip-link)/i.test(html)) {
    return true;
  }
  return (
    findFirst(
      doc,
      (el) =>
        getAttr(el, "data-test-id")?.startsWith("s-") === true ||
        el.classes.some((c) => c.startsWith("sidearm-")),
    ) !== undefined
  );
}

function extractSeasonFromCandidates(candidates: readonly (string | undefined)[]): string | Unknown {
  for (const candidate of candidates) {
    const season = normalizeSeason(candidate);
    if (season !== UNKNOWN) return season;
  }
  return UNKNOWN;
}

function extractClassicSeason(doc: HtmlElement): string | Unknown {
  const rosterRoot = findFirst(
    doc,
    (el) => hasClass(el, "sidearm-roster") || hasClass(el, "sidearm-roster-header"),
  );
  const heading = rosterRoot
    ? findFirst(rosterRoot, (el) => el.tag === "h1" || el.tag === "h2" || el.tag === "h3")
    : undefined;
  const selectedOption = rosterRoot
    ? findFirst(rosterRoot, (el) => el.tag === "option" && el.attrs.has("selected"))
    : undefined;

  return extractSeasonFromCandidates([
    heading ? textContent(heading) : undefined,
    getHeadTitle(doc),
    selectedOption ? textContent(selectedOption) : undefined,
  ]);
}

function extractClassicPlayer(li: HtmlElement): RawPlayerFields | undefined {
  const nameContainer = findFirst(li, (el) => hasClass(el, "sidearm-roster-player-name"));
  if (!nameContainer) return undefined;

  const nameLink = findFirst(nameContainer, (el) => el.tag === "a");
  const nameHeading = findFirst(
    nameContainer,
    (el) => el.tag === "h3" || el.tag === "h4" || el.tag === "h2",
  );
  const name = nameLink
    ? textContent(nameLink)
    : nameHeading
      ? textContent(nameHeading)
      : textContent(nameContainer, (el) => hasClass(el, "sidearm-roster-player-jersey"));

  if (name.length === 0) return undefined;

  const posContainer = findFirst(li, (el) => hasClass(el, "sidearm-roster-player-position"));
  let position: string | undefined;
  if (posContainer) {
    const longPos = findFirst(
      posContainer,
      (el) =>
        hasClass(el, "sidearm-roster-player-position-long-short") &&
        hasClass(el, "hide-on-small-down"),
    );
    const anyLongShort = findFirst(posContainer, (el) =>
      hasClass(el, "sidearm-roster-player-position-long-short"),
    );
    const boldPos = findFirst(posContainer, (el) => hasClass(el, "text-bold"));
    const posNode = longPos ?? anyLongShort ?? boldPos;
    if (posNode) position = textContent(posNode);
  }

  const heightEl = findFirst(li, (el) => hasClass(el, "sidearm-roster-player-height"));
  const height = heightEl ? textContent(heightEl) : undefined;

  const yearEls = findAll(li, (el) => hasClass(el, "sidearm-roster-player-academic-year"));
  const desktopYear = yearEls.find((el) => !hasClass(el, "hide-on-large"));
  const yearEl = desktopYear ?? yearEls[0];
  const classYear = yearEl ? textContent(yearEl) : undefined;

  const hometownEls = findAll(li, (el) => hasClass(el, "sidearm-roster-player-hometown"));
  const hometownEl = hometownEls.find((el) => textContent(el).length > 0);
  const hometown = hometownEl ? textContent(hometownEl) : undefined;

  return { name, position, classYear, height, hometown };
}

function parseClassicRoster(doc: HtmlElement): {
  readonly season: string | Unknown;
  readonly rawPlayers: RawPlayerFields[];
} {
  const listRoot = findFirst(doc, (el) => hasClass(el, "sidearm-roster-players"));
  const scope = listRoot ?? doc;
  const items = findAll(scope, (el) => el.tag === "li" && hasClass(el, "sidearm-roster-player"));
  const rawPlayers: RawPlayerFields[] = [];
  for (const li of items) {
    const parsed = extractClassicPlayer(li);
    if (parsed) rawPlayers.push(parsed);
  }
  return {
    season: extractClassicSeason(doc),
    rawPlayers,
  };
}

function extractNextGenSeason(doc: HtmlElement, rosterRoot: HtmlElement): string | Unknown {
  const titleSlot = findFirst(
    rosterRoot,
    (el) => getAttr(el, "data-test-id") === "common-header__title-slot",
  );
  const rosterTitleBlock = findFirst(
    rosterRoot,
    (el) => getAttr(el, "data-test-id") === "roster-page__roster-title",
  );
  const selectedOption = findFirst(
    rosterRoot,
    (el) => el.tag === "option" && el.attrs.has("selected"),
  );

  return extractSeasonFromCandidates([
    titleSlot ? textContent(titleSlot) : undefined,
    rosterTitleBlock ? textContent(rosterTitleBlock) : undefined,
    getHeadTitle(doc),
    selectedOption ? textContent(selectedOption) : undefined,
  ]);
}

function extractSrLabeledFields(card: HtmlElement): ReadonlyMap<string, string> {
  const fields = new Map<string, string>();
  const spans = findAll(card, (el) => el.tag === "span" || el.tag === "div");
  for (const container of spans) {
    const srChild = container.children.find(
      (child): child is HtmlElement =>
        child.kind === "element" && child.tag === "span" && hasClass(child, "sr-only"),
    );
    if (!srChild) continue;
    const label = textContent(srChild).toLowerCase();
    if (label.length === 0 || fields.has(label)) continue;
    const value = textContent(
      container,
      (el) =>
        el === srChild ||
        hasClass(el, "sr-only") ||
        (el.tag === "b" && findFirst(el, (c) => hasClass(c, "sr-only") && /captain/i.test(textContent(c))) !== undefined),
    );
    if (value.length > 0) fields.set(label, value);
  }
  return fields;
}

function extractNextGenListPlayer(card: HtmlElement): RawPlayerFields | undefined {
  const linkEl = findFirst(
    card,
    (el) => getAttr(el, "data-test-id") === "s-person-details__personal-single-line-person-link",
  );
  const lineEl = findFirst(
    card,
    (el) => getAttr(el, "data-test-id") === "s-person-details__personal-single-line",
  );
  const headingEl = lineEl ? findFirst(lineEl, (el) => el.tag === "h3" || el.tag === "h4") : undefined;
  const name = linkEl
    ? textContent(linkEl)
    : headingEl
      ? textContent(headingEl)
      : lineEl
        ? textContent(lineEl)
        : "";

  if (name.length === 0) return undefined;

  const labeled = extractSrLabeledFields(card);

  const posFallbackEl = findFirst(
    card,
    (el) => getAttr(el, "data-test-id") === "s-person-details__bio-stats-person-position-short",
  );
  const hometownFallbackEl = findFirst(
    card,
    (el) =>
      getAttr(el, "data-test-id") === "s-person-card-list__content-location-person-hometown",
  );

  const position =
    labeled.get("position") ??
    (posFallbackEl ? textContent(posFallbackEl, (el) => hasClass(el, "sr-only")) : undefined);
  const classYear =
    labeled.get("academic year") ??
    labeled.get("class") ??
    labeled.get("year") ??
    labeled.get("eligibility");
  const height = labeled.get("height");
  const hometown =
    labeled.get("hometown") ??
    (hometownFallbackEl
      ? textContent(hometownFallbackEl, (el) => hasClass(el, "sr-only"))
      : undefined);

  return { name, position, classYear, height, hometown };
}

function extractNextGenTablePlayers(tableRoot: HtmlElement): RawPlayerFields[] {
  const table = findFirst(tableRoot, (el) => el.tag === "table");
  if (!table) return [];
  const thead = findFirst(table, (el) => el.tag === "thead");
  const tbody = findFirst(table, (el) => el.tag === "tbody");
  if (!thead || !tbody) return [];

  const headers = findAll(thead, (el) => el.tag === "th").map((th) =>
    textContent(th).toLowerCase(),
  );
  const findCol = (pattern: RegExp): number => headers.findIndex((h) => pattern.test(h));

  const nameCol = findCol(/^(?:full\s+)?name$/);
  const posCol = findCol(/^pos\.?|^position$/);
  const yearCol = findCol(/^(?:yr\.?|year|class|academic year)$/);
  const heightCol = findCol(/^(?:ht\.?|height)$/);
  const hometownCol = findCol(/^hometown/);

  if (nameCol === -1) return [];

  const players: RawPlayerFields[] = [];
  const rows = findAll(tbody, (el) => el.tag === "tr");
  for (const row of rows) {
    const cells = row.children.filter(
      (child): child is HtmlElement => child.kind === "element" && child.tag === "td",
    );
    if (cells.length < headers.length) continue;

    const nameCell = cells[nameCol];
    const name = nameCell ? textContent(nameCell) : "";
    if (name.length === 0) continue;

    const cellText = (idx: number): string | undefined => {
      if (idx === -1) return undefined;
      const cell = cells[idx];
      if (!cell) return undefined;
      const value = textContent(cell);
      return value.length > 0 ? value : undefined;
    };

    let hometown = cellText(hometownCol);
    if (hometown && hometown.includes("/")) {
      hometown = hometown.split("/")[0]?.trim();
    }

    players.push({
      name,
      position: cellText(posCol),
      classYear: cellText(yearCol),
      height: cellText(heightCol),
      hometown,
    });
  }

  return players;
}

function parseNextGenRoster(doc: HtmlElement, rosterRoot: HtmlElement): {
  readonly season: string | Unknown;
  readonly rawPlayers: RawPlayerFields[];
} {
  const season = extractNextGenSeason(doc, rosterRoot);
  const listEl =
    getAttr(rosterRoot, "data-test-id") === "roster-view-type-list__list"
      ? rosterRoot
      : findFirst(
          rosterRoot,
          (el) => getAttr(el, "data-test-id") === "roster-view-type-list__list",
        );
  if (listEl) {
    const rawPlayers: RawPlayerFields[] = [];
    const listItems = findAll(
      listEl,
      (el) => getAttr(el, "data-test-id") === "roster-view-type-list__list-item",
    );
    for (const item of listItems) {
      const card = findFirst(
        item,
        (el) => getAttr(el, "data-test-id") === "s-person-card-list__root",
      );
      if (!card) continue;
      const parsed = extractNextGenListPlayer(card);
      if (parsed) rawPlayers.push(parsed);
    }
    return { season, rawPlayers };
  }

  const tableRoot =
    getAttr(rosterRoot, "data-test-id") === "roster-view-type-table__root"
      ? rosterRoot
      : findFirst(
          rosterRoot,
          (el) => getAttr(el, "data-test-id") === "roster-view-type-table__root",
        );
  if (tableRoot) {
    return { season, rawPlayers: extractNextGenTablePlayers(tableRoot) };
  }

  return { season, rawPlayers: [] };
}

export function parseSidearmRoster(html: string, options?: ParseOptions): ParseResult {
  if (html.trim().length === 0) {
    return fail("empty_input", "Input HTML is empty.", options);
  }

  const doc = parseHtml(html);

  const nextGenRoot = findFirst(
    doc,
    (el) =>
      getAttr(el, "data-test-id") === "roster-page__root" ||
      getAttr(el, "data-test-id") === "roster-view-type-list__list" ||
      getAttr(el, "data-test-id") === "roster-view-type-table__root",
  );
  const hasClassicContainer =
    findFirst(
      doc,
      (el) =>
        hasClass(el, "sidearm-roster-players") ||
        (el.tag === "li" && hasClass(el, "sidearm-roster-player")),
    ) !== undefined;

  let variant: SidearmVariant;
  let season: string | Unknown;
  let rawPlayers: RawPlayerFields[];

  if (nextGenRoot) {
    variant = "nextgen";
    const parsed = parseNextGenRoster(doc, nextGenRoot);
    season = parsed.season;
    rawPlayers = parsed.rawPlayers;
  } else if (hasClassicContainer) {
    variant = "classic";
    const parsed = parseClassicRoster(doc);
    season = parsed.season;
    rawPlayers = parsed.rawPlayers;
  } else if (isSidearmHtml(html, doc)) {
    return fail(
      "not_a_roster_page",
      "Sidearm HTML does not contain a player roster section.",
      options,
    );
  } else {
    return fail(
      "not_a_sidearm_page",
      "HTML does not match a Sidearm Sports roster page.",
      options,
    );
  }

  if (rawPlayers.length === 0) {
    return fail(
      "no_players_found",
      "Sidearm roster container was found, but it contained no readable players.",
      options,
    );
  }

  const players = rawPlayers.map(buildPlayerRecord);
  const playersWithUnknownFields = players.filter(hasUnknownField).length;
  const roster: RosterSeason = {
    season,
    players,
    playersWithUnknownFields,
    variant,
  };

  options?.log?.({
    kind: "parsed",
    variant,
    season,
    playerCount: players.length,
    playersWithUnknownFields,
  });

  return { ok: true, roster };
}
