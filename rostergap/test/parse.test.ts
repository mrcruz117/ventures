import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  UNKNOWN,
  parseSidearmRoster,
  type ParseEvent,
  type PlayerRecord,
} from "../src/index.ts";

const FIXTURES_DIR = resolve(import.meta.dirname, "fixtures");

function loadFixture(name: string): string {
  return readFileSync(resolve(FIXTURES_DIR, name), "utf8");
}

type PlayerTuple = readonly [
  PlayerRecord["name"],
  PlayerRecord["positions"],
  PlayerRecord["classLevel"],
  PlayerRecord["redshirt"],
  PlayerRecord["seasonsEligibilityLeft"],
  PlayerRecord["heightInches"],
  PlayerRecord["hometownState"],
];

function toRecords(rows: readonly PlayerTuple[]): PlayerRecord[] {
  return rows.map(
    ([name, positions, classLevel, redshirt, seasonsEligibilityLeft, heightInches, hometownState]) => ({
      name,
      positions,
      classLevel,
      redshirt,
      seasonsEligibilityLeft,
      heightInches,
      hometownState,
    }),
  );
}

test("parses Georgetown 2026 (Sidearm Classic with graduate students and missing heights)", () => {
  const events: ParseEvent[] = [];
  const result = parseSidearmRoster(loadFixture("georgetown-2026.html"), {
    log: (event) => events.push(event),
  });
  assert.equal(result.ok, true);
  assert.equal(result.roster.variant, "classic");
  assert.equal(result.roster.season, "2026");
  assert.equal(result.roster.players.length, 25);
  assert.equal(result.roster.playersWithUnknownFields, 25);

  const expected = toRecords([
    ["Alexa Hadley", ["GK"], "SR", false, 0, UNKNOWN, "IL"],
    ["Reiley Fitzpatrick", ["GK"], "GR", false, 0, UNKNOWN, "VA"],
    ["Logan Jacobs", ["M"], "GR", false, 0, UNKNOWN, "CT"],
    ["Katie Keefe", ["D"], "SR", false, 0, UNKNOWN, "NJ"],
    ["Cassie Delinsky", ["D"], "JR", false, 1, UNKNOWN, "DC"],
    ["Siena White", ["M"], "FR", false, 3, UNKNOWN, "CA"],
    ["Jamie Covitz", ["F"], "JR", false, 1, UNKNOWN, "DC"],
    ["Aliza Mannon", ["F"], "SO", false, 2, UNKNOWN, "TN"],
    ["Kate Leach", ["F"], "FR", false, 3, UNKNOWN, "GA"],
    ["Aaliyah Pitts", ["D"], "SO", false, 2, UNKNOWN, "FL"],
    ["Lizzie Heller", ["M"], "JR", false, 1, UNKNOWN, "GA"],
    ["Sara Chrnelich", ["F"], "FR", false, 3, UNKNOWN, "NJ"],
    ["Kaya Hanson", ["D"], "SR", false, 0, UNKNOWN, "WA"],
    ["Isabel Boodell", ["D"], "SR", false, 0, UNKNOWN, "NY"],
    ["Maya Wiese", ["M"], "SR", false, 0, UNKNOWN, "MD"],
    ["Abby Droner", ["F"], "SO", false, 2, UNKNOWN, "NJ"],
    ["Maddy Nylen", ["M"], "SO", false, 2, UNKNOWN, "MA"],
    ["Caroline Spengler", ["F"], "JR", false, 1, UNKNOWN, "CT"],
    ["Rory Kingsley", ["F"], "FR", false, 3, UNKNOWN, "NY"],
    ["Finley Newell", ["D"], "FR", false, 3, UNKNOWN, "TX"],
    ["Siena Bryan", ["D"], "FR", false, 3, UNKNOWN, "FL"],
    ["Jocelyn Lohmeyer", ["F"], "JR", false, 1, UNKNOWN, "VA"],
    ["Madi Macdonald", ["GK"], "FR", false, 3, UNKNOWN, "MA"],
    ["Evelyn Casadaban", ["D"], "SR", false, 0, UNKNOWN, "VA"],
    ["Cameron Gabrielson", ["GK"], "JR", false, 1, UNKNOWN, "OR"],
  ]);

  assert.deepEqual(result.roster.players, expected);
  assert.equal(new Set(result.roster.players.map((p) => p.name)).size, 25);
  assert.deepEqual(events, [
    {
      kind: "parsed",
      variant: "classic",
      season: "2026",
      playerCount: 25,
      playersWithUnknownFields: 25,
    },
  ]);
});

test("parses Santa Clara 2026 (Sidearm Classic with heights, fifth-year, and international/unknown states)", () => {
  const result = parseSidearmRoster(loadFixture("santa-clara-2026.html"));
  assert.equal(result.ok, true);
  assert.equal(result.roster.variant, "classic");
  assert.equal(result.roster.season, "2026");
  assert.equal(result.roster.players.length, 26);
  assert.equal(result.roster.playersWithUnknownFields, 4);

  const expected = toRecords([
    ["Amaris Franco", ["GK"], "SR", false, 0, 70, "CA"],
    ["Malia Yamamoto", ["D"], "SR", false, 0, 67, "CA"],
    ["Jordan Geis", ["F"], "JR", false, 1, 70, "CA"],
    ["Rylan Cashman", ["M"], "SO", false, 2, 66, "CA"],
    ["Izzy De Buyl", ["D"], "JR", false, 1, 68, "KS"],
    ["Lovisa Yng", ["M"], "FR", false, 3, 66, UNKNOWN],
    ["Addie Whitehouse", ["D"], "SR", false, 0, 68, "CO"],
    ["Lucy Wimsatt", ["D"], "FR", false, 3, 64, "WA"],
    ["Hildi Benediktsdottir", ["M"], "SO", false, 2, 66, UNKNOWN],
    ["Aoi Kataoka", ["M"], "5TH", false, 0, 63, "NJ"],
    ["Jalana Kimber", ["F"], "SO", false, 2, 64, "CA"],
    ["Mia Erba", ["M"], "SR", false, 0, 69, "CA"],
    ["Sydney Scott", ["M"], "FR", false, 3, 64, "WA"],
    ["Maysen Veronda", ["GK"], "JR", false, 1, 69, "CA"],
    ["Jacey Martinez", ["M"], "SR", false, 0, 70, "CA"],
    ["Ava Weiland", ["D"], "JR", false, 1, 68, "KS"],
    ["Amma Melton", ["F"], "FR", false, 3, 66, "CA"],
    ["Solana Van Enoo", ["F"], "FR", false, 3, 68, "CA"],
    ["Adee Goulden", ["M"], "SO", false, 2, 63, UNKNOWN],
    ["Raygen Lewis", ["D"], "SO", false, 2, 70, "GA"],
    ["Lexie Douglass", ["D"], "FR", false, 3, 66, UNKNOWN],
    ["Ally Harrison", ["GK"], "SO", false, 2, 66, "CA"],
    ["Tessa Ferguson", ["D"], "JR", false, 1, 68, "CA"],
    ["Litsy Alcocer", ["F"], "FR", false, 3, 62, "CA"],
    ["Kennedy Schoennauer", ["F"], "SR", false, 0, 65, "CA"],
    ["Mailin Orozco", ["F"], "SR", false, 0, 62, "CA"],
  ]);

  assert.deepEqual(result.roster.players, expected);
  assert.equal(new Set(result.roster.players.map((p) => p.name)).size, 26);
});

test("parses Wake Forest 2026 (Sidearm NextGen with redshirts, graduate, dual positions, and missing heights)", () => {
  const result = parseSidearmRoster(loadFixture("wake-forest-2026.html"));
  assert.equal(result.ok, true);
  assert.equal(result.roster.variant, "nextgen");
  assert.equal(result.roster.season, "2026");
  assert.equal(result.roster.players.length, 25);
  assert.equal(result.roster.playersWithUnknownFields, 4);

  const expected = toRecords([
    ["Lizzie Thornton", ["GK"], "FR", true, 3, 75, "VA"],
    ["Valentina Amaral", ["GK"], "JR", true, 1, 67, "FL"],
    ["Amaya Dawkins", ["M"], "JR", false, 1, 67, "TX"],
    ["Tahlia Zadeyan", ["D"], "SO", false, 2, 70, "CA"],
    ["MJ Osborne", ["F"], "SR", false, 0, 65, "CA"],
    ["Dempsey Brown", ["M"], "SR", false, 0, 67, "FL"],
    ["Sofia Atehortua", ["M"], "SO", false, 2, 62, "CT"],
    ["Chloe Burst", ["F"], "JR", false, 1, 65, "LA"],
    ["Henley Tippins", ["F"], "GR", false, 0, UNKNOWN, "GA"],
    ["Riley Cross", ["M"], "SO", false, 2, 68, "NJ"],
    ["Taylor Maxwell", ["D"], "SO", false, 2, 70, "PA"],
    ["Aislynn Maguire", ["F"], "FR", true, 3, 67, "NC"],
    ["Lola Ressler", ["M"], "JR", false, 1, 67, "FL"],
    ["Eva Forster", ["M"], "FR", false, 3, 65, "NC"],
    ["Avery Fisher", ["M"], "FR", false, 3, UNKNOWN, "NC"],
    ["Allie Flanagan", ["F"], "SO", false, 2, 70, "VA"],
    ["Sierra Sythe", ["D"], "JR", true, 1, 66, "CA"],
    ["Sammi Wiemann", ["D"], "SR", false, 0, 67, "CA"],
    ["BraqElle Raisey", ["D"], "FR", false, 3, 67, "TX"],
    ["Ava Reddy", ["M", "D"], "FR", false, 3, UNKNOWN, "PA"],
    ["Simone Basey", ["D"], "FR", false, 3, 68, "CA"],
    ["Alicia Meincke", ["M", "F"], "FR", true, 3, 65, "VA"],
    ["Kenslee Ward", ["GK"], "FR", false, 3, UNKNOWN, "FL"],
    ["Kylie Maxwell", ["F"], "SO", false, 2, 70, "PA"],
    ["Kaitlyn Sasadeusz", ["F"], "SR", false, 0, 68, "OR"],
  ]);

  assert.deepEqual(result.roster.players, expected);
  assert.equal(new Set(result.roster.players.map((p) => p.name)).size, 25);
});

test("parses Xavier 2026 (Sidearm NextGen with MF, D/M, ordinal years, and international hometown)", () => {
  const result = parseSidearmRoster(loadFixture("xavier-2026.html"));
  assert.equal(result.ok, true);
  assert.equal(result.roster.variant, "nextgen");
  assert.equal(result.roster.season, "2026");
  assert.equal(result.roster.players.length, 29);
  assert.equal(result.roster.playersWithUnknownFields, 1);

  const expected = toRecords([
    ["Gianna Mlynek", ["GK"], "SO", false, 2, 69, "OH"],
    ["Taylor Thomas", ["GK"], "SR", false, 0, 70, "OH"],
    ["Cameron Goddard", ["M"], "SO", false, 2, 66, "OH"],
    ["Peyton Kohls", ["F"], "SR", false, 0, 66, "OH"],
    ["Kyra Hartogs", ["M"], "SO", false, 2, 68, "VA"],
    ["Nastassja Garrett", ["D", "F"], "SO", false, 2, 70, "KS"],
    ["Maria Tapia", ["F"], "FR", false, 3, 67, "NC"],
    ["Alivia Stott", ["F"], "JR", false, 1, 69, "TN"],
    ["Abby Unkraut", ["D"], "SR", false, 0, 67, "KY"],
    ["Reese Sochacki", ["F", "M"], "SO", false, 2, 67, "IN"],
    ["Alexis Morrison", ["M"], "SR", false, 0, 63, "KS"],
    ["Kieran Bradley", ["F"], "FR", false, 3, 68, "NC"],
    ["Cassidy Parmelee", ["F"], "FR", false, 3, 64, "MI"],
    ["Breanna Dardano", ["M"], "JR", false, 1, 66, "KY"],
    ["Brooklyn O'Brien", ["M"], "SO", false, 2, 66, "CA"],
    ["Fiona Skwierawski", ["D"], "5TH", false, 0, 65, "WI"],
    ["Sara Parker", ["F"], "SO", false, 2, 65, "CT"],
    ["Elizabeth Powell", ["D"], "SO", false, 2, 67, "OH"],
    ["Penny Brill", ["M"], "SO", false, 2, 63, UNKNOWN],
    ["McKinley Berry", ["D"], "JR", false, 1, 67, "MI"],
    ["Leila Densen", ["M", "F"], "FR", false, 3, 67, "MI"],
    ["Frances Reuland", ["F", "M"], "FR", false, 3, 69, "OR"],
    ["Paige Kudla", ["D", "M"], "FR", false, 3, 71, "OH"],
    ["Taytem Grant", ["D"], "FR", false, 3, 69, "UT"],
    ["Presley Pennekamp", ["F"], "SO", false, 2, 63, "OH"],
    ["Sami Lipcon", ["GK"], "JR", false, 1, 69, "FL"],
    ["Chelsea Loeser", ["M"], "JR", false, 1, 66, "CA"],
    ["Regan Dancer", ["F"], "5TH", false, 0, 65, "MI"],
    ["Brooklynn Miltenberger", ["D"], "SR", false, 0, 67, "OH"],
  ]);

  assert.deepEqual(result.roster.players, expected);
  assert.equal(new Set(result.roster.players.map((p) => p.name)).size, 29);
});

test("strips captain badges inside Sidearm NextGen position spans", () => {
  const html = `
    <div data-test-id="roster-page__root">
      <h1 data-test-id="common-header__title-slot">2026-27 Women's Soccer Roster</h1>
      <ul data-test-id="roster-view-type-list__list">
        <li data-test-id="roster-view-type-list__list-item">
          <div data-test-id="s-person-card-list__root">
            <div data-test-id="s-person-details__personal-single-line">
              <a data-test-id="s-person-details__personal-single-line-person-link"><h3>Esmé Rudell</h3></a>
            </div>
            <span data-test-id="s-person-details__bio-stats-person-position-short">
              <span class="sr-only">Position</span> M/D <b class="ml-1"><span class="sr-only">Is Captain</span> (C) </b>
            </span>
            <span><span class="sr-only">Academic Year</span> R-Sr.</span>
            <span><span class="sr-only">Height</span> 5' 10''</span>
            <span><span class="sr-only">Hometown</span> Los Angeles, Calif.</span>
          </div>
        </li>
      </ul>
    </div>
  `;
  const result = parseSidearmRoster(html);
  assert.equal(result.ok, true);
  assert.equal(result.roster.season, "2026-27");
  assert.equal(result.roster.playersWithUnknownFields, 0);
  assert.deepEqual(result.roster.players, [
    {
      name: "Esmé Rudell",
      positions: ["M", "D"],
      classLevel: "SR",
      redshirt: true,
      seasonsEligibilityLeft: 0,
      heightInches: 70,
      hometownState: "CA",
    },
  ]);
});

test("falls back to NextGen table view and skips inline ad rows", () => {
  const html = `
    <div data-test-id="roster-page__root">
      <h1 data-test-id="common-header__title-slot">2026 Women's Soccer Roster</h1>
      <div data-test-id="roster-view-type-table__root">
        <table>
          <thead>
            <tr><th>No.</th><th>Name</th><th>Pos.</th><th>Ht.</th><th>Yr.</th><th>Hometown / High School</th></tr>
          </thead>
          <tbody>
            <tr><td colspan="6">Skip Ad</td></tr>
            <tr><td>4</td><td>Jordan Hayes</td><td>D/M</td><td>5-7</td><td>R-So.</td><td>Austin, Texas / Westlake HS</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  `;
  const result = parseSidearmRoster(html);
  assert.equal(result.ok, true);
  assert.equal(result.roster.players.length, 1);
  assert.deepEqual(result.roster.players[0], {
    name: "Jordan Hayes",
    positions: ["D", "M"],
    classLevel: "SO",
    redshirt: true,
    seasonsEligibilityLeft: 2,
    heightInches: 67,
    hometownState: "TX",
  });
});

test("returns typed failures for non-roster pages, non-Sidearm pages, and empty rosters", () => {
  const events: ParseEvent[] = [];
  const coachesResult = parseSidearmRoster(loadFixture("wake-coaches-2026.html"), {
    log: (event) => events.push(event),
  });
  assert.equal(coachesResult.ok, false);
  assert.equal(coachesResult.code, "not_a_roster_page");
  assert.ok(coachesResult.reason.length > 0);
  assert.equal(events.length, 1);
  assert.equal(events[0]?.kind, "failed");

  const emptyResult = parseSidearmRoster("   \n\t  ");
  assert.equal(emptyResult.ok, false);
  assert.equal(emptyResult.code, "empty_input");

  const nonSidearm = parseSidearmRoster("<!doctype html><html><head><title>News</title></head><body><h1>Match Recap</h1></body></html>");
  assert.equal(nonSidearm.ok, false);
  assert.equal(nonSidearm.code, "not_a_sidearm_page");

  const sidearmSchedule = parseSidearmRoster("<html><body><div class=\"sidearm-schedule\">Schedule</div></body></html>");
  assert.equal(sidearmSchedule.ok, false);
  assert.equal(sidearmSchedule.code, "not_a_roster_page");

  const emptyRosterShell = parseSidearmRoster(
    '<div data-test-id="roster-page__root"><ul data-test-id="roster-view-type-list__list"></ul></div>',
  );
  assert.equal(emptyRosterShell.ok, false);
  assert.equal(emptyRosterShell.code, "no_players_found");
});
