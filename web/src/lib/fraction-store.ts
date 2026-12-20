export interface Venue {
  id: string;
  onChainId: number;
  name: string;
  category: "Hotels" | "Airbnbs" | "Restaurants" | "Experiences";
  country: string;
  city: string;
  address?: string;
  perk: string;
  bookingCostUnit: number; // 1 FRACT or 1 USDC per night
  distributionBps: number; // e.g. 2000 = 20%
  maxSupply: number;
  estPtsPerMonth: number;
  lat: number;
  lng: number;
  status: "Active" | "Review";
  backers: number;
  pendingPoolFract: number;
  img: string;
}

export interface PassListing {
  id: string;
  venueId: string;
  seller: string;
  qtyRemaining: number;
  priceUsdc: number; // can be < 1 USDC (e.g. 0.50)
  createdAt: string;
}

export interface Booking {
  id: string;
  wallet: string;
  venueId: string;
  venueName: string;
  startDate: string;
  nights: number;
  bookedDates: string[];
  payAsset: "FRACT" | "USDC";
  totalCost: number;
  poolShare: number;
  createdAt: string;
}

export interface Manufacturer {
  id: string;
  name: string;
  country: string;
  specialty: string;
  moq: string;
  leadTime: string;
  votes: number;
  status: "Approved" | "Pending";
}

export const DEFAULT_VENUES: Venue[] = [
  {
    id: "casa-solari",
    onChainId: 1,
    name: "Casa Solari Residence",
    category: "Airbnbs",
    country: "India",
    city: "Assagao, Goa",
    perk: "Complimentary weekend nights & private chef dining",
    bookingCostUnit: 1,
    distributionBps: 2000,
    maxSupply: 500,
    estPtsPerMonth: 18,
    lat: 15.59,
    lng: 73.77,
    status: "Active",
    backers: 0,
    pendingPoolFract: 0,
    img: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "uluwatu-villa",
    onChainId: 2,
    name: "Uluwatu Cliff House",
    category: "Hotels",
    country: "Indonesia",
    city: "Uluwatu, Bali",
    perk: "Priority oceanfront suites & sunset deck access",
    bookingCostUnit: 1,
    distributionBps: 2500,
    maxSupply: 400,
    estPtsPerMonth: 24,
    lat: -8.82,
    lng: 115.08,
    status: "Active",
    backers: 0,
    pendingPoolFract: 0,
    img: "https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "kissa-roastery",
    onChainId: 3,
    name: "Kissa Roastery & Bar",
    category: "Restaurants",
    country: "India",
    city: "Bandra, Mumbai",
    perk: "Monthly tasting credits & vinyl room table holds",
    bookingCostUnit: 1,
    distributionBps: 1500,
    maxSupply: 1000,
    estPtsPerMonth: 12,
    lat: 19.06,
    lng: 72.83,
    status: "Active",
    backers: 0,
    pendingPoolFract: 0,
    img: "https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "solace-bathhouse",
    onChainId: 4,
    name: "Solace Thermal Club",
    category: "Experiences",
    country: "Portugal",
    city: "Comporta, Lisbon",
    perk: "Unlimited cedar sauna, cold plunge & guest passes",
    bookingCostUnit: 1,
    distributionBps: 2000,
    maxSupply: 600,
    estPtsPerMonth: 15,
    lat: 38.38,
    lng: -8.78,
    status: "Active",
    backers: 0,
    pendingPoolFract: 0,
    img: "https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "kuro-hotel",
    onChainId: 5,
    name: "Hotel Kuro Kyoto",
    category: "Hotels",
    country: "Japan",
    city: "Higashiyama, Kyoto",
    perk: "Late checkout, tea ceremony access & suite upgrades",
    bookingCostUnit: 1,
    distributionBps: 2000,
    maxSupply: 350,
    estPtsPerMonth: 22,
    lat: 35.0,
    lng: 135.78,
    status: "Active",
    backers: 0,
    pendingPoolFract: 0,
    img: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "dune-atelier",
    onChainId: 6,
    name: "Alserkal Rooftop Dining",
    category: "Restaurants",
    country: "UAE",
    city: "Dubai",
    perk: "Chef counter priority & private gallery evenings",
    bookingCostUnit: 1,
    distributionBps: 1500,
    maxSupply: 450,
    estPtsPerMonth: 16,
    lat: 25.14,
    lng: 55.22,
    status: "Review",
    backers: 0,
    pendingPoolFract: 0,
    img: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80",
  },
];

export const DEFAULT_MANUFACTURERS: Manufacturer[] = [
  {
    id: "mfg-1",
    name: "Kuroda Carbon Atelier",
    country: "Japan",
    specialty: "Aerospace Matte Carbon Shell & Anodized Gold Hardware",
    moq: "250 Units",
    leadTime: "28 Days",
    votes: 428,
    status: "Approved",
  },
  {
    id: "mfg-2",
    name: "Veloce Technical Works",
    country: "Italy",
    specialty: "Recycled Polyamide Molding & Magnetic Acoustic Vents",
    moq: "400 Units",
    leadTime: "34 Days",
    votes: 312,
    status: "Approved",
  },
  {
    id: "mfg-3",
    name: "Shenzhen Precision Lab",
    country: "China",
    specialty: "CNC Brushed Titanium Trim & High-Volume Assembly",
    moq: "500 Units",
    leadTime: "21 Days",
    votes: 195,
    status: "Pending",
  },
];

export function getWalletPoints(address?: string): number {
  if (typeof window === "undefined" || !address) return 0;
  const key = `fraction_pts_${address.toLowerCase()}`;
  const raw = localStorage.getItem(key);
  if (raw !== null) return Number(raw);
  localStorage.setItem(key, "0");
  return 0;
}

export function setWalletPoints(address: string, pts: number): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(`fraction_pts_${address.toLowerCase()}`, String(Math.max(0, Number(pts.toFixed(4)))));
}

export function getWalletUsdc(address?: string): number {
  if (typeof window === "undefined" || !address) return 0;
  const key = `fraction_usdc_${address.toLowerCase()}`;
  const raw = localStorage.getItem(key);
  if (raw !== null) return Number(raw);
  localStorage.setItem(key, "0");
  return 0;
}

export function setWalletUsdc(address: string, usdc: number): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(`fraction_usdc_${address.toLowerCase()}`, String(Math.max(0, Number(usdc.toFixed(4)))));
}

export function getVenues(): Venue[] {
  if (typeof window === "undefined") return DEFAULT_VENUES;
  const raw = localStorage.getItem("fraction_venues_v4");
  if (raw) return JSON.parse(raw);
  localStorage.setItem("fraction_venues_v4", JSON.stringify(DEFAULT_VENUES));
  return DEFAULT_VENUES;
}

export function saveVenues(venues: Venue[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem("fraction_venues_v4", JSON.stringify(venues));
}

export function getWalletPassMap(address?: string): Record<string, number> {
  if (typeof window === "undefined" || !address) return {};
  const raw = localStorage.getItem(`fraction_passmap_${address.toLowerCase()}`);
  return raw ? JSON.parse(raw) : {};
}

export function setWalletPassMap(address: string, map: Record<string, number>): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(`fraction_passmap_${address.toLowerCase()}`, JSON.stringify(map));
}

export function getAllPassHolders(venueId: string): { address: string; count: number }[] {
  if (typeof window === "undefined") return [];
  const res: { address: string; count: number }[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith("fraction_passmap_")) {
      const addr = k.replace("fraction_passmap_", "");
      const map = JSON.parse(localStorage.getItem(k) || "{}") as Record<string, number>;
      if ((map[venueId] || 0) > 0) {
        res.push({ address: addr, count: map[venueId] });
      }
    }
  }
  return res;
}

export function getPassListings(): PassListing[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem("fraction_listings_v1");
  return raw ? JSON.parse(raw) : [];
}

export function savePassListings(list: PassListing[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem("fraction_listings_v1", JSON.stringify(list));
}

export function getBookings(): Booking[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem("fraction_bookings_v2");
  return raw ? JSON.parse(raw) : [];
}

export function saveBooking(b: Booking): void {
  const cur = getBookings();
  localStorage.setItem("fraction_bookings_v2", JSON.stringify([b, ...cur]));
}

export function getBookedDatesForVenue(venueId: string): string[] {
  return getBookings()
    .filter((b) => b.venueId === venueId)
    .flatMap((b) => b.bookedDates);
}

export function getManufacturers(): Manufacturer[] {
  if (typeof window === "undefined") return DEFAULT_MANUFACTURERS;
  const raw = localStorage.getItem("fraction_mfg_v2");
  if (raw) return JSON.parse(raw);
  localStorage.setItem("fraction_mfg_v2", JSON.stringify(DEFAULT_MANUFACTURERS));
  return DEFAULT_MANUFACTURERS;
}

export function saveManufacturers(list: Manufacturer[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem("fraction_mfg_v2", JSON.stringify(list));
}
