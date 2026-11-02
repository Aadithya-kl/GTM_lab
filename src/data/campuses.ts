// NYC colleges in the LL84 sample, matched on owner / managing agent /
// property name. Athletics divisions and liberal-arts standing are as of
// 2025–26 and should be checked against the NCAA directory before outreach.
export type Athletics = "D1" | "D2" | "D3" | "None";

export type Campus = {
  institution: string;
  athletics: Athletics;
  // Top-tier liberal arts college (national liberal arts ranking).
  liberalArts: boolean;
};

const CAMPUSES: { match: RegExp; campus: Campus }[] = [
  { match: /BARNARD/, campus: { institution: "Barnard College", athletics: "D1", liberalArts: true } },
  { match: /TEACHERS COLLEGE/, campus: { institution: "Teachers College, Columbia", athletics: "None", liberalArts: false } },
  { match: /COLUMBIA/, campus: { institution: "Columbia University", athletics: "D1", liberalArts: false } },
  { match: /FORDHAM/, campus: { institution: "Fordham University", athletics: "D1", liberalArts: false } },
  { match: /ST\.? JOHN'?\s?S UNIV/, campus: { institution: "St. John's University", athletics: "D1", liberalArts: false } },
  { match: /MANHATTAN COLLEGE|MANHATTAN UNIVERSITY/, campus: { institution: "Manhattan University", athletics: "D1", liberalArts: false } },
  { match: /WAGNER COLLEGE/, campus: { institution: "Wagner College", athletics: "D1", liberalArts: false } },
  { match: /LONG ISLAND UNIV|\bLIU\b/, campus: { institution: "Long Island University", athletics: "D1", liberalArts: false } },
  { match: /QUEENS COLLEGE/, campus: { institution: "Queens College (CUNY)", athletics: "D2", liberalArts: false } },
  { match: /PACE (UNIVERSITY|COLLEGE)/, campus: { institution: "Pace University", athletics: "D2", liberalArts: false } },
  { match: /MERCY (COLLEGE|UNIVERSITY)/, campus: { institution: "Mercy University", athletics: "D2", liberalArts: false } },
  { match: /NEW YORK UNIVERSITY|\bNYU\b/, campus: { institution: "New York University", athletics: "D3", liberalArts: false } },
  { match: /YESHIVA/, campus: { institution: "Yeshiva University", athletics: "D3", liberalArts: false } },
  { match: /CITY UNIVERSITY|\bCUNY\b|COMMUNITY COLLEGE/, campus: { institution: "City University of New York", athletics: "D3", liberalArts: false } },
];

export function campusOf(text: string): Campus | null {
  const t = text.toUpperCase();
  return CAMPUSES.find((c) => c.match.test(t))?.campus ?? null;
}
