import { COUNTRY_POINT } from "./countryGeo.js";

/**
 * Where to draw an NGO pin. Order of preference:
 *   1. the NGO's own latitude / longitude (if the API sends them),
 *   2. a known city,
 *   3. (India only) the state's centre,
 *   4. the country marker point, nudged by a stable per-NGO offset so pins in the same country don't stack.
 * All values are [lat, lng].
 */

const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z]/g, "");
const table = (rows) => new Map(rows.flatMap(([names, lat, lng]) => names.split("|").map((n) => [norm(n), [lat, lng]])));

const CITY = table([
  // India
  ["Delhi|New Delhi", 28.61, 77.21], ["Mumbai|Bombay", 19.08, 72.88], ["Thane", 19.22, 72.98], ["Navi Mumbai", 19.03, 73.03], ["Pune", 18.52, 73.86],
  ["Nagpur", 21.15, 79.09], ["Nashik|Nasik", 19.99, 73.79], ["Aurangabad|Chhatrapati Sambhajinagar", 19.88, 75.34], ["Kolhapur", 16.7, 74.24], ["Solapur", 17.66, 75.91],
  ["Bengaluru|Bangalore", 12.97, 77.59], ["Mysuru|Mysore", 12.3, 76.64], ["Mangaluru|Mangalore", 12.91, 74.86], ["Hubballi|Hubli", 15.36, 75.12],
  ["Chennai|Madras", 13.08, 80.27], ["Coimbatore", 11.02, 76.96], ["Madurai", 9.93, 78.12], ["Tiruchirappalli|Trichy", 10.79, 78.7], ["Salem", 11.66, 78.15], ["Vellore", 12.92, 79.13],
  ["Hyderabad", 17.39, 78.49], ["Warangal", 17.97, 79.59], ["Visakhapatnam|Vizag", 17.69, 83.22], ["Vijayawada", 16.51, 80.65], ["Tirupati", 13.63, 79.42],
  ["Kochi|Cochin", 9.93, 76.27], ["Thiruvananthapuram|Trivandrum", 8.52, 76.94], ["Kozhikode|Calicut", 11.26, 75.78], ["Thrissur", 10.53, 76.21],
  ["Kolkata|Calcutta", 22.57, 88.36], ["Howrah", 22.59, 88.26], ["Siliguri", 26.72, 88.43], ["Bhubaneswar", 20.3, 85.82], ["Cuttack", 20.46, 85.88],
  ["Patna", 25.59, 85.14], ["Gaya", 24.8, 85.0], ["Ranchi", 23.34, 85.31], ["Jamshedpur", 22.8, 86.2],
  ["Lucknow", 26.85, 80.95], ["Kanpur", 26.45, 80.35], ["Varanasi|Banaras", 25.32, 83.01], ["Prayagraj|Allahabad", 25.44, 81.85], ["Agra", 27.18, 78.02],
  ["Noida", 28.54, 77.39], ["Ghaziabad", 28.67, 77.45], ["Meerut", 28.98, 77.71], ["Gurugram|Gurgaon", 28.46, 77.03], ["Faridabad", 28.41, 77.31],
  ["Chandigarh", 30.73, 76.78], ["Ludhiana", 30.9, 75.86], ["Amritsar", 31.63, 74.87], ["Jalandhar", 31.33, 75.58],
  ["Jaipur", 26.91, 75.79], ["Jodhpur", 26.24, 73.02], ["Udaipur", 24.59, 73.71], ["Kota", 25.18, 75.84],
  ["Ahmedabad", 23.02, 72.57], ["Surat", 21.17, 72.83], ["Vadodara|Baroda", 22.31, 73.18], ["Rajkot", 22.3, 70.8], ["Gandhinagar", 23.22, 72.65],
  ["Bhopal", 23.26, 77.41], ["Indore", 22.72, 75.86], ["Gwalior", 26.22, 78.18], ["Jabalpur", 23.18, 79.99], ["Raipur", 21.25, 81.63], ["Bilaspur", 22.08, 82.14],
  ["Dehradun", 30.32, 78.03], ["Haridwar", 29.95, 78.16], ["Shimla", 31.1, 77.17], ["Srinagar", 34.08, 74.8], ["Jammu", 32.73, 74.86],
  ["Guwahati", 26.14, 91.74], ["Imphal", 24.82, 93.94], ["Shillong", 25.58, 91.89], ["Panaji|Panjim", 15.5, 73.83], ["Puducherry|Pondicherry", 11.94, 79.81],
  // World
  ["London", 51.51, -0.13], ["Paris", 48.86, 2.35], ["Berlin", 52.52, 13.4], ["New York", 40.71, -74.01], ["San Francisco", 37.77, -122.42], ["Los Angeles", 34.05, -118.24],
  ["Chicago", 41.88, -87.63], ["Toronto", 43.65, -79.38], ["Mexico City", 19.43, -99.13], ["Sao Paulo", -23.55, -46.63], ["Dubai", 25.2, 55.27], ["Singapore", 1.35, 103.82],
  ["Sydney", -33.87, 151.21], ["Melbourne", -37.81, 144.96], ["Tokyo", 35.68, 139.69], ["Bangkok", 13.76, 100.5], ["Jakarta", -6.21, 106.85], ["Manila", 14.6, 120.98],
  ["Kathmandu", 27.72, 85.32], ["Dhaka", 23.81, 90.41], ["Colombo", 6.93, 79.86], ["Karachi", 24.86, 67.01], ["Nairobi", -1.29, 36.82], ["Kampala", 0.35, 32.58],
  ["Lagos", 6.52, 3.38], ["Accra", 5.6, -0.19], ["Cape Town", -33.92, 18.42], ["Johannesburg", -26.2, 28.05],
]);

const IN_STATE = table([
  ["Andhra Pradesh", 15.9, 79.7], ["Arunachal Pradesh", 28.2, 94.7], ["Assam", 26.2, 92.9], ["Bihar", 25.1, 85.3], ["Chhattisgarh", 21.3, 81.9], ["Goa", 15.3, 74.1],
  ["Gujarat", 22.3, 71.7], ["Haryana", 29.1, 76.1], ["Himachal Pradesh", 31.9, 77.2], ["Jharkhand", 23.6, 85.3], ["Karnataka", 15.3, 75.7], ["Kerala", 10.5, 76.4],
  ["Madhya Pradesh", 23.5, 78.6], ["Maharashtra", 19.5, 76.0], ["Manipur", 24.8, 93.9], ["Meghalaya", 25.5, 91.4], ["Mizoram", 23.2, 92.8], ["Nagaland", 26.1, 94.5],
  ["Odisha|Orissa", 20.5, 84.4], ["Punjab", 31.0, 75.3], ["Rajasthan", 26.6, 73.9], ["Sikkim", 27.6, 88.5], ["Tamil Nadu", 11.1, 78.4], ["Telangana", 17.9, 79.1],
  ["Tripura", 23.8, 91.7], ["Uttar Pradesh", 26.8, 80.5], ["Uttarakhand|Uttaranchal", 30.1, 79.2], ["West Bengal", 23.0, 87.9], ["Delhi|NCT of Delhi", 28.6, 77.2],
  ["Jammu and Kashmir|Jammu & Kashmir", 33.8, 76.6], ["Ladakh", 34.2, 77.6], ["Chandigarh", 30.7, 76.8], ["Puducherry", 11.9, 79.8],
]);

const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; };

export function ngoLatLng(ngo, countryCode) {
  const lat = Number(ngo.latitude ?? ngo.lat), lng = Number(ngo.longitude ?? ngo.lng ?? ngo.lon);
  if (ngo.latitude != null || ngo.lat != null) { if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return [lat, lng]; }
  const city = CITY.get(norm(ngo.city));
  if (city) return city;
  if (countryCode === "IN") { const st = IN_STATE.get(norm(ngo.state)); if (st) return st; }
  const base = COUNTRY_POINT[countryCode] || [20, 0];
  const a = hash(`${ngo.id}a`) * Math.PI * 2, r = 0.6 + hash(`${ngo.id}b`) * 1.8;
  return [base[0] + Math.sin(a) * r, base[1] + Math.cos(a) * r];
}
