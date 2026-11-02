import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const samplePath = new URL("../src/data/nyc-ll84-sample.json", import.meta.url);
const outputPath = new URL("../src/data/nyc-savings-history.json", import.meta.url);
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const YEARS = Array.from({ length: 11 }, (_, i) => 2015 + i);
const ELECTRICITY_SOURCE = "https://api.eia.gov/v2/electricity/retail-sales/data/";
const GAS_SOURCE = "https://www.eia.gov/dnav/ng/hist/n3020ny3m.htm";
const MONTHLY_SOURCE = "https://data.cityofnewyork.us/resource/fvp3-gcb2.json";

function cleanCell(value) {
  return value
    .replace(/<br\s*\/?\s*>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;|&#xA0;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&#\d+;|&#x[\da-f]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tableRows(html) {
  return [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(([, row]) =>
    [...row.matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)].map(([, cell]) => cleanCell(cell)),
  );
}

async function fetchEiaElectricityPrices() {
  const url = new URL(ELECTRICITY_SOURCE);
  url.searchParams.set("api_key", "DEMO_KEY");
  url.searchParams.set("frequency", "monthly");
  url.searchParams.append("data[]", "price");
  url.searchParams.append("facets[stateid][]", "NY");
  url.searchParams.append("facets[sectorid][]", "COM");
  url.searchParams.set("start", "2015-01-01");
  url.searchParams.set("end", "2025-12-01");
  url.searchParams.set("length", "5000");
  const response = await fetch(url, { headers: { "user-agent": "GTM-Lab-Demo/1.0" } });
  if (!response.ok) throw new Error(`EIA electricity request failed (${response.status}).`);
  const result = await response.json();
  const records = result.response?.data;
  if (!Array.isArray(records) || records.length < 120) throw new Error(`Unexpected EIA electricity response: ${JSON.stringify(result).slice(0, 300)}`);
  const byYear = Object.fromEntries(YEARS.map((year) => [year, Array(12).fill(null)]));
  for (const row of records) {
    const [year, month] = row.period.split("-").map(Number);
    if (byYear[year]) byYear[year][month - 1] = Number(row.price);
  }
  return { unit: "cents per kilowatt-hour", years: YEARS, byYear };
}

/*
 * EIA's gas history table has one row per year and January–December columns.
 * The displayed table includes older years; only complete 2015–2025 years are kept.
 */
function parseEiaGasMonthlyPricesFromHistory(html) {
  const rows = tableRows(html);
  const monthLabels = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const header = rows.find((row) => monthLabels.every((month) => row.some((cell) => cell.toLowerCase() === month)));
  if (!header) throw new Error("Could not find EIA natural-gas month columns.");
  const byYear = Object.fromEntries(YEARS.map((year) => [year, Array(12).fill(null)]));
  for (const row of rows) {
    const year = Number(row[0]);
    if (!YEARS.includes(year)) continue;
    const values = row.slice(1);
    monthLabels.forEach((month, index) => {
      const valueColumn = header.findIndex((cell) => cell.toLowerCase() === month);
      const raw = values[valueColumn - 1]?.replace(/,/g, "");
      const value = raw && raw !== "N/A" && raw !== "NA" ? Number(raw) : null;
      byYear[year][index] = Number.isFinite(value) ? value : null;
    });
  }
  const populated = Object.values(byYear).flat().filter((value) => value !== null).length;
  if (populated < YEARS.length * 12) throw new Error(`EIA natural-gas history is incomplete (${populated} of ${YEARS.length * 12} months).`);
  return { unit: "dollars per thousand cubic feet (MCF)", years: YEARS, byYear };
}

async function fetchText(url) {
  const response = await fetch(url, { headers: { "user-agent": "GTM-Lab-Demo/1.0" } });
  if (!response.ok) throw new Error(`Request failed (${response.status}): ${url}`);
  return response.text();
}

async function fetchMonthlyUsage(propertyIds) {
  const fields = [
    "calendar_year",
    "month",
    "property_id",
    "electricity_use_kbtu",
    "natural_gas_use_kbtu",
    "district_steam_use_kbtu_",
    "fuel_oil_1_use_monthly_kbtu_",
    "fuel_oil_2_use_monthly_kbtu_",
    "fuel_oil_4_use_monthly_kbtu_",
    "fuel_oil_5_6_use_monthly_kbtu_",
  ];
  const params = new URLSearchParams({
    $select: fields.join(","),
    $where: `property_id in (${propertyIds.join(",")}) AND calendar_year between 2019 and 2024`,
    $order: "property_id,calendar_year,month",
    $limit: "50000",
  });
  const response = await fetch(`${MONTHLY_SOURCE}?${params}`, { headers: { "user-agent": "GTM-Lab-Demo/1.0" } });
  if (!response.ok) throw new Error(`NYC monthly LL84 request failed (${response.status}).`);
  const raw = await response.json();
  if (!Array.isArray(raw)) throw new Error(`Unexpected NYC monthly LL84 response: ${JSON.stringify(raw).slice(0, 300)}`);
  if (raw.length >= 50000) throw new Error("Monthly LL84 response reached the 50,000-row limit; fetch in smaller year batches.");

  const monthIndex = (value) => MONTHS.findIndex((month) => month.startsWith(String(value).slice(-3).toLowerCase()));
  const numberOrNull = (value) => {
    if (value == null || value === "") return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  };
  return raw.map((row) => ({
    propertyId: String(row.property_id),
    year: Number(row.calendar_year),
    month: monthIndex(row.month),
    electricityKbtU: numberOrNull(row.electricity_use_kbtu),
    naturalGasKbtU: numberOrNull(row.natural_gas_use_kbtu),
    districtSteamKbtU: numberOrNull(row.district_steam_use_kbtu_),
    fuelOil1KbtU: numberOrNull(row.fuel_oil_1_use_monthly_kbtu_),
    fuelOil2KbtU: numberOrNull(row.fuel_oil_2_use_monthly_kbtu_),
    fuelOil4KbtU: numberOrNull(row.fuel_oil_4_use_monthly_kbtu_),
    fuelOil56KbtU: numberOrNull(row.fuel_oil_5_6_use_monthly_kbtu_),
  })).filter((row) => row.month >= 0 && row.year >= 2019 && row.year <= 2024);
}

const sample = JSON.parse(await readFile(samplePath, "utf8"));
const propertyIds = [...new Set(sample.buildings.map((building) => String(building.id)))];
const [electricity, gasHtml, usage] = await Promise.all([
  fetchEiaElectricityPrices(),
  fetchText(GAS_SOURCE),
  fetchMonthlyUsage(propertyIds),
]);
const naturalGas = parseEiaGasMonthlyPricesFromHistory(gasHtml);

const output = {
  fetched: new Date().toISOString().slice(0, 10),
  usage: {
    source: "NYC Open Data · Local Law 84 Monthly Data (Calendar Year), fvp3-gcb2",
    url: "https://data.cityofnewyork.us/Environment/Local-Law-84-Monthly-Data-Calendar-Year-/fvp3-gcb2",
    years: [2019, 2020, 2021, 2022, 2023, 2024],
    propertyCount: propertyIds.length,
    matchedProperties: new Set(usage.map((row) => row.propertyId)).size,
    recordCount: usage.length,
    records: usage,
  },
  prices: {
    source: "U.S. Energy Information Administration historical monthly commercial price series",
    years: YEARS,
    electricity: { url: ELECTRICITY_SOURCE, ...electricity },
    naturalGas: { url: GAS_SOURCE, ...naturalGas },
    naturalGasConversion: "EIA average heat content convention: 1,037 kBtu per thousand cubic feet (MCF).",
  },
};

await writeFile(outputPath, `${JSON.stringify(output)}\n`);
console.log(`Saved ${usage.length.toLocaleString()} monthly records for ${output.usage.matchedProperties}/${propertyIds.length} properties to ${fileURLToPath(outputPath)}`);
