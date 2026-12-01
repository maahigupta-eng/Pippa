// The axes of Pippa's funder map: who funds, and how.
export const FUNDER_TYPES = [
  "Multilateral",
  "Bilateral donor",
  "National government",
  "Local government",
  "Foundation",
  "Corporate",
  "Impact investor",
  "Individuals",
] as const;
export const FUNDER_TYPE_HINT: Record<string, string> = {
  Multilateral: "UN agencies, World Bank, regional development banks",
  "Bilateral donor": "Other countries' aid agencies",
  "National government": "Ministries and national schemes",
  "Local government": "State, provincial and city bodies",
  Foundation: "Private and family foundations, trusts",
  Corporate: "Companies, CSR budgets, corporate foundations",
  "Impact investor": "Impact funds and development finance",
  Individuals: "Major donors, crowdfunding, the public",
};
export const INSTRUMENTS = ["Grant", "Recoverable grant", "Loan", "Investment", "In kind", "Prize"] as const;
export type FunderType = (typeof FUNDER_TYPES)[number];
export type Instrument = (typeof INSTRUMENTS)[number];
