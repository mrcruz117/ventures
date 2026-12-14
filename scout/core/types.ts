export interface Touch { src: string; med: string; cmp: string; ad: string }

export interface TrackEvent {
  p: string; v: string; s: string; e: string; t: number; u?: string;
  touch: Touch | null; val?: number; sim?: boolean;
}

export interface FunnelStep { event: string; label: string }
export interface Hook { event: string; selector: string; on?: string; value?: number }
export interface Ad {
  id: string; angle?: string; primary?: string; headline?: string; description?: string; cta?: string;
  image?: string; landing?: string;
}
export interface Brief {
  id: string; name: string; url?: string; oneLiner?: string;
  interview?: { q: string; a: string }[];
  price: number; targetCpa?: number; monthlyCap: number; campaign?: string; landing?: string;
  funnel: FunnelStep[]; hooks?: Hook[]; ads: Ad[];
  goalWord?: string; goalWords?: string; goalShort?: string; eachWord?: string; priceNote?: string;
  interviewBy?: string; exclude?: string[];
}

export type ReportBrief = Omit<Brief, 'price' | 'monthlyCap'>;

export type Spend = Record<string, number>;
