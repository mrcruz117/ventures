import { test } from "node:test";
import assert from "node:assert/strict";
import {
  UNKNOWN,
  normalizeClassInfo,
  normalizeHeightInches,
  normalizeHometownState,
  normalizePositions,
  normalizeSeason,
} from "../src/index.ts";

test("normalizes single soccer position labels", () => {
  assert.deepEqual(normalizePositions("Goalkeeper"), ["GK"]);
  assert.deepEqual(normalizePositions("GK"), ["GK"]);
  assert.deepEqual(normalizePositions("Goalie"), ["GK"]);
  assert.deepEqual(normalizePositions("Defender"), ["D"]);
  assert.deepEqual(normalizePositions("Defense"), ["D"]);
  assert.deepEqual(normalizePositions("Back"), ["D"]);
  assert.deepEqual(normalizePositions("Center-Back"), ["D"]);
  assert.deepEqual(normalizePositions("D"), ["D"]);
  assert.deepEqual(normalizePositions("Def."), ["D"]);
  assert.deepEqual(normalizePositions("Midfielder"), ["M"]);
  assert.deepEqual(normalizePositions("Midfield"), ["M"]);
  assert.deepEqual(normalizePositions("MF"), ["M"]);
  assert.deepEqual(normalizePositions("M"), ["M"]);
  assert.deepEqual(normalizePositions("Forward"), ["F"]);
  assert.deepEqual(normalizePositions("Striker"), ["F"]);
  assert.deepEqual(normalizePositions("FWD"), ["F"]);
  assert.deepEqual(normalizePositions("F"), ["F"]);
  assert.deepEqual(normalizePositions("M/D (C)"), ["M", "D"]);
});

test("normalizes multi-position labels and deduplicates in order", () => {
  assert.deepEqual(normalizePositions("D/M"), ["D", "M"]);
  assert.deepEqual(normalizePositions("M/D"), ["M", "D"]);
  assert.deepEqual(normalizePositions("MF/D"), ["M", "D"]);
  assert.deepEqual(normalizePositions("F/MF"), ["F", "M"]);
  assert.deepEqual(normalizePositions("Midfielder/Forward"), ["M", "F"]);
  assert.deepEqual(normalizePositions("Defender/Midfielder/Forward"), ["D", "M", "F"]);
  assert.deepEqual(normalizePositions("Forward & Midfield"), ["F", "M"]);
  assert.deepEqual(normalizePositions("D-M"), ["D", "M"]);
  assert.deepEqual(normalizePositions("D/Defender"), ["D"]);
});

test("returns unknown for unreadable or partially unreadable positions", () => {
  assert.equal(normalizePositions(undefined), UNKNOWN);
  assert.equal(normalizePositions(""), UNKNOWN);
  assert.equal(normalizePositions("-"), UNKNOWN);
  assert.equal(normalizePositions("N/A"), UNKNOWN);
  assert.equal(normalizePositions("Utility"), UNKNOWN);
  assert.equal(normalizePositions("Student Intern"), UNKNOWN);
  assert.equal(normalizePositions("D/Utility"), UNKNOWN);
});

test("normalizes standard class levels and seasons of eligibility left", () => {
  assert.deepEqual(normalizeClassInfo("Fr."), { classLevel: "FR", redshirt: false, seasonsEligibilityLeft: 3 });
  assert.deepEqual(normalizeClassInfo("Freshman"), { classLevel: "FR", redshirt: false, seasonsEligibilityLeft: 3 });
  assert.deepEqual(normalizeClassInfo("First Year"), { classLevel: "FR", redshirt: false, seasonsEligibilityLeft: 3 });
  assert.deepEqual(normalizeClassInfo("1st"), { classLevel: "FR", redshirt: false, seasonsEligibilityLeft: 3 });

  assert.deepEqual(normalizeClassInfo("So."), { classLevel: "SO", redshirt: false, seasonsEligibilityLeft: 2 });
  assert.deepEqual(normalizeClassInfo("Sophomore"), { classLevel: "SO", redshirt: false, seasonsEligibilityLeft: 2 });
  assert.deepEqual(normalizeClassInfo("2nd"), { classLevel: "SO", redshirt: false, seasonsEligibilityLeft: 2 });

  assert.deepEqual(normalizeClassInfo("Jr."), { classLevel: "JR", redshirt: false, seasonsEligibilityLeft: 1 });
  assert.deepEqual(normalizeClassInfo("Junior"), { classLevel: "JR", redshirt: false, seasonsEligibilityLeft: 1 });
  assert.deepEqual(normalizeClassInfo("3rd"), { classLevel: "JR", redshirt: false, seasonsEligibilityLeft: 1 });

  assert.deepEqual(normalizeClassInfo("Sr."), { classLevel: "SR", redshirt: false, seasonsEligibilityLeft: 0 });
  assert.deepEqual(normalizeClassInfo("Senior"), { classLevel: "SR", redshirt: false, seasonsEligibilityLeft: 0 });
  assert.deepEqual(normalizeClassInfo("4th"), { classLevel: "SR", redshirt: false, seasonsEligibilityLeft: 0 });
});

test("reads redshirt, fifth-year, and graduate tags conservatively", () => {
  assert.deepEqual(normalizeClassInfo("R-Fr."), { classLevel: "FR", redshirt: true, seasonsEligibilityLeft: 3 });
  assert.deepEqual(normalizeClassInfo("Redshirt Freshman"), { classLevel: "FR", redshirt: true, seasonsEligibilityLeft: 3 });
  assert.deepEqual(normalizeClassInfo("RS So."), { classLevel: "SO", redshirt: true, seasonsEligibilityLeft: 2 });
  assert.deepEqual(normalizeClassInfo("R-Jr."), { classLevel: "JR", redshirt: true, seasonsEligibilityLeft: 1 });
  assert.deepEqual(normalizeClassInfo("R.Jr."), { classLevel: "JR", redshirt: true, seasonsEligibilityLeft: 1 });
  assert.deepEqual(normalizeClassInfo("Junior (RS)"), { classLevel: "JR", redshirt: true, seasonsEligibilityLeft: 1 });
  assert.deepEqual(normalizeClassInfo("R-Sr."), { classLevel: "SR", redshirt: true, seasonsEligibilityLeft: 0 });
  assert.deepEqual(normalizeClassInfo("Redshirt Senior"), { classLevel: "SR", redshirt: true, seasonsEligibilityLeft: 0 });

  assert.deepEqual(normalizeClassInfo("Gr."), { classLevel: "GR", redshirt: false, seasonsEligibilityLeft: 0 });
  assert.deepEqual(normalizeClassInfo("Graduate Student"), { classLevel: "GR", redshirt: false, seasonsEligibilityLeft: 0 });
  assert.deepEqual(normalizeClassInfo("R-Gr."), { classLevel: "GR", redshirt: true, seasonsEligibilityLeft: 0 });

  assert.deepEqual(normalizeClassInfo("5th"), { classLevel: "5TH", redshirt: false, seasonsEligibilityLeft: 0 });
  assert.deepEqual(normalizeClassInfo("Fifth Year"), { classLevel: "5TH", redshirt: false, seasonsEligibilityLeft: 0 });
  assert.deepEqual(normalizeClassInfo("Senior+"), { classLevel: "5TH", redshirt: false, seasonsEligibilityLeft: 0 });
  assert.deepEqual(normalizeClassInfo("6th"), { classLevel: "5TH", redshirt: false, seasonsEligibilityLeft: 0 });

  assert.deepEqual(normalizeClassInfo("Redshirt"), { classLevel: UNKNOWN, redshirt: true, seasonsEligibilityLeft: UNKNOWN });
  assert.deepEqual(normalizeClassInfo("RS"), { classLevel: UNKNOWN, redshirt: true, seasonsEligibilityLeft: UNKNOWN });
  assert.deepEqual(normalizeClassInfo("TBD"), { classLevel: UNKNOWN, redshirt: false, seasonsEligibilityLeft: UNKNOWN });
  assert.deepEqual(normalizeClassInfo(undefined), { classLevel: UNKNOWN, redshirt: false, seasonsEligibilityLeft: UNKNOWN });
});

test("normalizes height formats into inches and rejects invalid heights", () => {
  assert.equal(normalizeHeightInches("5' 9''"), 69);
  assert.equal(normalizeHeightInches('5\'10"'), 70);
  assert.equal(normalizeHeightInches("5-10"), 70);
  assert.equal(normalizeHeightInches("6' 0''"), 72);
  assert.equal(normalizeHeightInches("6'"), 72);
  assert.equal(normalizeHeightInches("5′ 7″"), 67);
  assert.equal(normalizeHeightInches("5'12\""), UNKNOWN);
  assert.equal(normalizeHeightInches("3'10\""), UNKNOWN);
  assert.equal(normalizeHeightInches("8'0\""), UNKNOWN);
  assert.equal(normalizeHeightInches("175 cm"), UNKNOWN);
  assert.equal(normalizeHeightInches("-"), UNKNOWN);
  assert.equal(normalizeHeightInches(undefined), UNKNOWN);
});

test("normalizes US hometown states without guessing typos or foreign countries", () => {
  assert.equal(normalizeHometownState("South Pasadena, Calif."), "CA");
  assert.equal(normalizeHometownState("Washington, D.C."), "DC");
  assert.equal(normalizeHometownState("Pennington, NJ"), "NJ");
  assert.equal(normalizeHometownState("Basking Ridge, N.J."), "NJ");
  assert.equal(normalizeHometownState("Kaneohe, Hawaii"), "HI");
  assert.equal(normalizeHometownState("Verona, Wisc."), "WI");
  assert.equal(normalizeHometownState("Saginaw, Mich"), "MI");
  assert.equal(normalizeHometownState("Lake Oswego, Ore,"), "OR");
  assert.equal(normalizeHometownState("San Juan, Puerto Rico"), "PR");

  assert.equal(normalizeHometownState("Denver"), UNKNOWN);
  assert.equal(normalizeHometownState("Granite Bay, Cailf."), UNKNOWN);
  assert.equal(normalizeHometownState("Malmo, Sweden"), UNKNOWN);
  assert.equal(normalizeHometownState("Auckland, New Zealand"), UNKNOWN);
  assert.equal(normalizeHometownState("Toronto, Ontario, Canada"), UNKNOWN);
  assert.equal(normalizeHometownState(""), UNKNOWN);
  assert.equal(normalizeHometownState(undefined), UNKNOWN);
});

test("normalizes single-year and split-year seasons", () => {
  assert.equal(normalizeSeason("2026 Women's Soccer Roster"), "2026");
  assert.equal(normalizeSeason("2026-27 Women's Soccer Roster"), "2026-27");
  assert.equal(normalizeSeason("2026-2027 Women's Soccer Roster"), "2026-27");
  assert.equal(normalizeSeason("1999-00 Women's Soccer Roster"), "1999-00");
  assert.equal(normalizeSeason("Women's Soccer Roster"), UNKNOWN);
  assert.equal(normalizeSeason(undefined), UNKNOWN);
});
