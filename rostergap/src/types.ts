export const UNKNOWN = "unknown" as const;
export type Unknown = typeof UNKNOWN;

export type Position = "GK" | "D" | "M" | "F";

export type PlayerPositions = readonly [Position, ...Position[]] | Unknown;

export type ClassLevel = "FR" | "SO" | "JR" | "SR" | "5TH" | "GR";

export type SeasonsEligibilityLeft = 0 | 1 | 2 | 3;

export type USStateCode =
  | "AL" | "AK" | "AZ" | "AR" | "CA" | "CO" | "CT" | "DE" | "DC" | "FL"
  | "GA" | "HI" | "ID" | "IL" | "IN" | "IA" | "KS" | "KY" | "LA" | "ME"
  | "MD" | "MA" | "MI" | "MN" | "MS" | "MO" | "MT" | "NE" | "NV" | "NH"
  | "NJ" | "NM" | "NY" | "NC" | "ND" | "OH" | "OK" | "OR" | "PA" | "PR"
  | "RI" | "SC" | "SD" | "TN" | "TX" | "UT" | "VT" | "VA" | "WA" | "WV"
  | "WI" | "WY";

export type PlayerRecord = {
  readonly name: string;
  readonly positions: PlayerPositions;
  readonly classLevel: ClassLevel | Unknown;
  readonly redshirt: boolean;
  readonly seasonsEligibilityLeft: SeasonsEligibilityLeft | Unknown;
  readonly heightInches: number | Unknown;
  readonly hometownState: USStateCode | Unknown;
};

export type SidearmVariant = "classic" | "nextgen";

export type RosterSeason = {
  readonly season: string | Unknown;
  readonly players: readonly PlayerRecord[];
  readonly playersWithUnknownFields: number;
  readonly variant: SidearmVariant;
};

export type ParseFailureCode =
  | "empty_input"
  | "not_a_sidearm_page"
  | "not_a_roster_page"
  | "no_players_found";

export type ParseFailure = {
  readonly ok: false;
  readonly code: ParseFailureCode;
  readonly reason: string;
};

export type ParseSuccess = {
  readonly ok: true;
  readonly roster: RosterSeason;
};

export type ParseResult = ParseSuccess | ParseFailure;

export type ParseEvent =
  | {
      readonly kind: "parsed";
      readonly variant: SidearmVariant;
      readonly season: string | Unknown;
      readonly playerCount: number;
      readonly playersWithUnknownFields: number;
    }
  | {
      readonly kind: "failed";
      readonly code: ParseFailureCode;
      readonly reason: string;
    };

export type ParseOptions = {
  readonly log?: (event: ParseEvent) => void;
};
