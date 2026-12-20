export type MetaAdsCampaign = {
  id: string;
  name: string;
  status: string;
  objective: string;
  /** In the ad account's currency (whole units). */
  spend: number;
  impressions: number;
  clicks: number;
  results: number;
  resultLabel: string;
};

export type MetaLead = {
  id: string;
  createdAt: string;
  form: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  answers: Record<string, string>;
};

/** Where the figures came from: Meta itself, or the labelled sample. */
export type MetaSource<T> =
  | { source: "live"; currency: string; data: T }
  | { source: "sample"; currency: string; data: T; missing: string[] }
  | { source: "error"; currency: string; data: T; message: string };
