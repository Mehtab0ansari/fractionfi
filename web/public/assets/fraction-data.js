// Shared Fraction Protocol, Marketplace & DAO Data Store
window.FRACTION_DATA = {
  team: [
    {
      id: "01",
      name: "MD Mehtab Ansari",
      role: "Founder · Product & Growth",
      company: "Fraction Protocol",
      bio: "Leads product direction, venue partnerships, and privacy-first loyalty architecture across global hospitality markets.",
      img: "./assets/team_1.png"
    },
    {
      id: "02",
      name: "Vedant Anand",
      role: "Co-Founder & CTO · Product & Tech",
      company: "Co-Founder GetBags · x402 Contributor",
      bio: "Full-stack Web3 architect. Co-founder of GetBags, x402 contributor, and multi-time hackathon winner including ETHGlobal Mumbai 2026.",
      img: "./assets/team_2.png"
    },
    {
      id: "03",
      name: "Khushi Khowal",
      role: "CMO · Community Growth",
      company: "Fraction Ecosystem",
      bio: "Drives creator communities, local cultural pop-ups, and member pass adoption across cafes, clubs, and retreats.",
      img: "./assets/team_3.png"
    },
    {
      id: "04",
      name: "Alok",
      role: "Head of AI & Design",
      company: "Fraction Studio",
      bio: "Crafts the visual design system, editorial motion choreography, and AI-assisted venue discovery interfaces.",
      img: "./assets/team_4.png"
    },
    {
      id: "05",
      name: "Adv. Keshav Agarwal",
      role: "Legal Head",
      company: "Compliance & SPV Structuring",
      bio: "Structures enforceable partner loyalty agreements, escrow custody frameworks, and jurisdiction-ready member passes.",
      img: "./assets/team_5.png"
    }
  ],

  defaultVenues: [
    {
      id: "casa-solari",
      name: "Casa Solari Residence",
      category: "Airbnbs",
      country: "India",
      city: "Assagao, Goa",
      perk: "Complimentary weekend nights & private chef dining",
      passTier: "250 PTS / MO",
      ratePts: 420,
      status: "Active",
      backers: 318,
      img: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80"
    },
    {
      id: "uluwatu-villa",
      name: "Uluwatu Cliff House",
      category: "Hotels",
      country: "Indonesia",
      city: "Uluwatu, Bali",
      perk: "Priority oceanfront suites & sunset deck access",
      passTier: "400 PTS / MO",
      ratePts: 650,
      status: "Active",
      backers: 512,
      img: "https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=900&q=80"
    },
    {
      id: "kissa-roastery",
      name: "Kissa Roastery & Bar",
      category: "Restaurants",
      country: "India",
      city: "Bandra, Mumbai",
      perk: "Monthly tasting credits & vinyl room table holds",
      passTier: "120 PTS / MO",
      ratePts: 140,
      status: "Active",
      backers: 740,
      img: "https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=900&q=80"
    },
    {
      id: "solace-bathhouse",
      name: "Solace Thermal Club",
      category: "Experiences",
      country: "Portugal",
      city: "Comporta, Lisbon",
      perk: "Unlimited cedar sauna, cold plunge & guest passes",
      passTier: "180 PTS / MO",
      ratePts: 210,
      status: "Active",
      backers: 290,
      img: "https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=900&q=80"
    },
    {
      id: "kuro-hotel",
      name: "Hotel Kuro Kyoto",
      category: "Hotels",
      country: "Japan",
      city: "Higashiyama, Kyoto",
      perk: "Late checkout, tea ceremony access & suite upgrades",
      passTier: "350 PTS / MO",
      ratePts: 540,
      status: "Active",
      backers: 415,
      img: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80"
    },
    {
      id: "dune-atelier",
      name: "Alserkal Rooftop Dining",
      category: "Restaurants",
      country: "UAE",
      city: "Dubai",
      perk: "Chef counter priority & private gallery evenings",
      passTier: "300 PTS / MO",
      ratePts: 360,
      status: "Review",
      backers: 164,
      img: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80"
    }
  ],

  defaultManufacturers: [
    {
      id: "mfg-1",
      name: "Kuroda Carbon Atelier",
      country: "Japan",
      specialty: "Aerospace Matte Carbon Shell & Anodized Gold Hardware",
      moq: "250 Units",
      leadTime: "28 Days",
      votes: 428,
      status: "Approved"
    },
    {
      id: "mfg-2",
      name: "Veloce Technical Works",
      country: "Italy",
      specialty: "Recycled Polyamide Molding & Magnetic Acoustic Vents",
      moq: "400 Units",
      leadTime: "34 Days",
      votes: 312,
      status: "Approved"
    },
    {
      id: "mfg-3",
      name: "Shenzhen Precision Lab",
      country: "China",
      specialty: "CNC Brushed Titanium Trim & High-Volume Assembly",
      moq: "500 Units",
      leadTime: "21 Days",
      votes: 195,
      status: "Pending"
    }
  ]
};

window.FractionStore = {
  getVenues() {
    const raw = localStorage.getItem('fraction_venues_v1');
    if (raw) return JSON.parse(raw);
    localStorage.setItem('fraction_venues_v1', JSON.stringify(window.FRACTION_DATA.defaultVenues));
    return window.FRACTION_DATA.defaultVenues;
  },
  saveVenues(list) {
    localStorage.setItem('fraction_venues_v1', JSON.stringify(list));
  },
  getManufacturers() {
    const raw = localStorage.getItem('fraction_mfg_v1');
    if (raw) return JSON.parse(raw);
    localStorage.setItem('fraction_mfg_v1', JSON.stringify(window.FRACTION_DATA.defaultManufacturers));
    return window.FRACTION_DATA.defaultManufacturers;
  },
  saveManufacturers(list) {
    localStorage.setItem('fraction_mfg_v1', JSON.stringify(list));
  },
  getWalletPts() {
    const val = localStorage.getItem('fraction_wallet_pts');
    return val ? Number(val) : 3400;
  },
  setWalletPts(val) {
    localStorage.setItem('fraction_wallet_pts', String(val));
  }
};
