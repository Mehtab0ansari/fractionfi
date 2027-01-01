<div align="center">

# FractionFi

**Back your favorite place. Earn FRACT points as venues get busier.**

[![Live App](https://img.shields.io/badge/Live_App-fractionfi.tech-C98A4B?style=for-the-badge&labelColor=16161B)](https://fractionfi.tech)
[![Network](https://img.shields.io/badge/Base_Sepolia-84532-2563EB?style=for-the-badge&labelColor=16161B)](https://sepolia.basescan.org)
[![Status](https://img.shields.io/badge/Ecosystem-Loyalty_Passes-C98A4B?style=for-the-badge&labelColor=16161B)](https://fractionfi.tech)

[Live App](https://fractionfi.tech) • [Pitch Deck](https://docs.google.com/presentation/d/17C2WvTVilCPOU79mnQLQyP95hW2-YAMoCumzgSQyuO4) • [Founder Video](https://youtu.be/gw45HjtbAQo)

</div>

---

## Overview

FractionFi is a decentralized platform where anyone can back RWAs, businesses, and their favorite places—including restaurants, hotels, Airbnbs, water parks, clubs, and experiences.

Everyday people love supporting real world places, yet global and local restrictions keep them from participating in the growth of the businesses they frequent. FractionFi bridges that gap by turning real world venue activity into an accessible loyalty and membership ecosystem.

---

## How It Works

```mermaid
flowchart LR
    A[Member / Backer] -->|Buy Pass| B[Loyalty Pass]
    B -->|Back Real World Venue| C[Venue Activity]
    C -->|Variable Activity Rewards| D[FRACT Balance]
    D -->|Redeem in the Ecosystem| E[Stays, Dining & Experiences]
```

1. **Buy Pass:** Browse verified real world venues and purchase Loyalty Passes.
2. **Earn FRACT:** As backed venues get busier, members earn variable activity rewards in **FRACT** points along with booking bonuses.
3. **Redeem in the Ecosystem:** Use your **FRACT Balance** across stays, dining, experiences, and partner venues.

---

## Architecture & Security

- **Frontend (`web/`):** Next.js, React, Thirdweb SDK
- **Smart Contracts (`contracts/`):** Solidity, Hardhat, OpenZeppelin on Base Sepolia (`chainId: 84532`)
- **Custody & Agreements:** Backed by licensed third party custodians, smart contracts, and enforceable commercial loyalty agreements

---

<details>
<summary><strong>Quick Start & Deployed Contracts (Click to expand)</strong></summary>

### 1. Run the Web App (`web/`)

```bash
cd web
npm install
cp .env.example .env.local
# Add your NEXT_PUBLIC_THIRDWEB_CLIENT_ID to .env.local
npm run dev
```

Open `http://localhost:3000` in your browser.

### 2. Smart Contracts (`contracts/`)

Deployed on **Base Sepolia** (`chainId: 84532`):

| Contract | Address |
| --- | --- |
| `TestnetUSDC` | `0xE9cAb145F0589f7d0bF626198B6Bae5de2BF0425` |
| `FractionPoints (FRACT)` | `0x46900d70e9eA0F396276207A251677bb6C32AF0C` |
| `FractionProtocol` | `0xC51E6e07f4Be18BAA2A5AD6b165b52042D18e28a` |

Run local Hardhat tests:

```bash
cd contracts
npm install
npx hardhat test
```

</details>

---

## Team & Links

- **Founder:** MD Mehtab Ansari ([Telegram](https://t.me/Ansari2004))
- **Co-Founder (Product & Tech):** Vedant Anand
- **CMO:** Khushi Khowal
- **Head of AI & Design:** Alok
- **Legal Head:** Adv. Keshav Agarwal
