/** All 64 districts of Bangladesh (major alumni hubs first, then alphabetical) for Network location filtering. */
export const BD_DISTRICTS = [
  "Dhaka",
  "Chattogram",
  "Sylhet",
  "Cumilla",
  "Rajshahi",
  "Khulna",
  "Barishal",
  "Rangpur",
  "Mymensingh",
  "Cox's Bazar",
  "Gazipur",
  "Narayanganj",
  "Bogura",
  "Feni",
  "Noakhali",
  "Brahmanbaria",
  "Chandpur",
  "Lakshmipur",
  "Bagerhat",
  "Bandarban",
  "Barguna",
  "Bhola",
  "Chuadanga",
  "Dinajpur",
  "Faridpur",
  "Gaibandha",
  "Gopalganj",
  "Habiganj",
  "Jamalpur",
  "Jashore",
  "Jhalokati",
  "Jhenaidah",
  "Joypurhat",
  "Khagrachhari",
  "Kishoreganj",
  "Kurigram",
  "Kushtia",
  "Lalmonirhat",
  "Madaripur",
  "Magura",
  "Manikganj",
  "Meherpur",
  "Moulvibazar",
  "Munshiganj",
  "Naogaon",
  "Narail",
  "Narsingdi",
  "Natore",
  "Nawabganj",
  "Netrokona",
  "Nilphamari",
  "Pabna",
  "Panchagarh",
  "Patuakhali",
  "Pirojpur",
  "Rajbari",
  "Rangamati",
  "Satkhira",
  "Shariatpur",
  "Sherpur",
  "Sirajganj",
  "Sunamganj",
  "Tangail",
  "Thakurgaon",
] as const;

export const TOP_DISTRICTS = [
  "Dhaka",
  "Chattogram",
  "Sylhet",
  "Cumilla",
  "Rajshahi",
  "Khulna",
  "Cox's Bazar",
  "Gazipur",
  "Narayanganj",
  "Feni",
  "Noakhali",
  "Mymensingh",
] as const;

export const ALUMNI_BATCHES = Array.from({ length: 26 }, (_, i) => String(65 - i));

/** Merges DB-returned options with fallback presets, preserving order and deduplicating case-insensitively. */
export function mergeChoices(dbValues: string[], presets: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const val of [...dbValues, ...presets]) {
    const trimmed = val.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}
