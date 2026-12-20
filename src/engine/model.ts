/** Every number we assume, in one file. Prices are US dollars at US price level unless a comment says otherwise. */
export const M = {
  /** One way economy fare = base + near/km up to 5,000 km + far/km after. Fitted to FARE_CHECK below. */
  fare: { base: 45, near: 0.095, far: 0.035, knee: 5000, homeLevel: 0.35, returnNear: 0.87, returnFar: 0.68, peak: 1.15, lo: 0.62, hi: 1.7 },
  /** Lodging and meals start from the US government standard rates for 2027: $113 a night, $68 a day. */
  night: { base: 113, level: 0.75, style: [0.32, 1, 2.7] }, // shoestring is a bed each, the others a room for two
  food: { base: 52, level: 0.8, style: [0.5, 1, 2.1] },
  around: { base: 13, level: 0.8, style: [0.55, 1, 2.4] },
  fun: { base: 24, level: 0.7, style: [0.35, 1, 2.6] },
  train: { km: 0.14, base: 6, level: 1.15, fast: 1.3 },
  bus: { km: 0.075, base: 4, level: 0.8 },
  ferry: { km: 0.22, base: 12, car: 55, level: 0.6 },
  car: { litres: 7.5, road: 0.03, rent: 52, level: 0.5, seats: 5, hoursADay: 9 },
  transfer: { base: 19, level: 0.8 },
  /** Typical fees, not looked up per country. */
  visa: { "visa required": [60, 100, 190], "e-visa": [20, 50, 90], "visa on arrival": [15, 35, 60], eta: [5, 15, 25] } as Record<string, number[]>,
  insurance: [0.03, 0.045, 0.08], data: 1.6, cushion: 0.1,
  /** Grams of CO2e per passenger km. UK government 2022 factors, via Our World in Data. Car is per vehicle. */
  co2: { short: 151, long: 148, home: 246, train: 35, bus: 27, car: 170, ferry: 19 },
};
/** Pump price, US dollars a litre. Named countries are 2026 readings; the rest use a group average. */
export const FUEL: Record<string, number> = { US: 0.92, HK: 4.17, SG: 3.39, IL: 2.94, NL: 2.93, DK: 2.68, AE: 0.86, LY: 0.03 };
const EU = "AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE GB NO CH IS LI MC".split(" ");
const OIL = "SA KW QA BH OM IQ IR DZ VE NG AO EG TM AZ KZ RU BN".split(" ");
export const fuel = (cc: string) => FUEL[cc] ?? (EU.includes(cc) ? 2.2 : OIL.includes(cc) ? 0.75 : 1.43);
export const FAST_RAIL = "JP CN FR ES DE IT KR TW BE NL GB AT CH SE TR SA MA".split(" ");
/** Big city airports that only take shorter flights. */
export const SHORT_ONLY = "LGA DCA MDW DAL HOU BUR SNA SDU CGH PLU AEP EOH LCY BHD BMA LIN GMP SHA TSA ITM THR WIL WLG YTZ".split(" ");
export const SCHENGEN = "AT BE BG HR CZ DK EE FI FR DE GR HU IS IT LV LI LT LU MT NL NO PL PT RO SK SI ES SE CH".split(" ");
export const LEFT = "GB IE MT CY IN PK BD LK NP BT MV JP TH MY SG ID BN HK MO TL AU NZ FJ PG SB WS TO KI NR TV CK KE UG TZ ZM ZW MW MZ BW NA ZA LS SZ MU SC JM BB TT GY SR BS AG DM GD KN LC VC BM KY TC VG AI MS FK SH IM JE GG AU".split(" ");
export interface FareCheck { a: string; b: string; la: [number, number]; lb: [number, number]; cc: [string, string]; usd: number }
/** Average lowest one way economy fare in 2025 on some of the busiest routes. OAG, 9 January 2026. */
export const FARE_CHECK: FareCheck[] = [
  ["Beijing", "Shanghai", 40.08, 116.58, 31.2, 121.34, "CN", "CN", 304], ["Jeju", "Seoul", 33.51, 126.49, 37.56, 126.79, "KR", "KR", 44], ["Shanghai", "Shenzhen", 31.2, 121.34, 22.64, 113.81, "CN", "CN", 207],
  ["Fukuoka", "Tokyo", 33.58, 130.45, 35.55, 139.78, "JP", "JP", 101], ["Hanoi", "Ho Chi Minh City", 21.22, 105.81, 10.82, 106.65, "VN", "VN", 67], ["Jeddah", "Riyadh", 21.68, 39.16, 24.96, 46.7, "SA", "SA", 95],
  ["New York", "London", 40.64, -73.78, 51.47, -0.45, "US", "GB", 585], ["Kuala Lumpur", "Singapore", 2.75, 101.71, 1.36, 103.99, "MY", "SG", 62], ["Seoul", "Osaka", 37.46, 126.44, 34.43, 135.24, "KR", "JP", 111],
  ["Cairo", "Jeddah", 30.12, 31.41, 21.68, 39.16, "EG", "SA", 145], ["Seoul", "Tokyo", 37.46, 126.44, 35.76, 140.39, "KR", "JP", 140], ["Hong Kong", "Taipei", 22.31, 113.91, 25.08, 121.23, "HK", "TW", 115], ["Bangkok", "Hong Kong", 13.68, 100.75, 22.31, 113.91, "TH", "HK", 168],
].map((r: any) => ({ a: r[0], b: r[1], la: [r[2], r[3]], lb: [r[4], r[5]], cc: [r[6], r[7]], usd: r[8] }));
