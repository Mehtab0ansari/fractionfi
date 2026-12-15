# fractionfi — On-Chain Loyalty & Venue Marketplace (Base Sepolia)

## 1. Run the Web App (`web/`)
```bash
cd web
npm install
cp .env.example .env.local
# Add your NEXT_PUBLIC_THIRDWEB_CLIENT_ID to .env.local
npm run dev
```
Open `http://localhost:3000`.

## 2. Smart Contracts (`contracts/`)
Deployed on Base Sepolia (`chainId: 84532`):
- `TestnetUSDC`: `0xE9cAb145F0589f7d0bF626198B6Bae5de2BF0425`
- `FractionPoints (FRACT)`: `0x46900d70e9eA0F396276207A251677bb6C32AF0C`
- `FractionProtocol`: `0xC51E6e07f4Be18BAA2A5AD6b165b52042D18e28a`

Run local Hardhat tests:
```bash
cd contracts
npm install
npx hardhat test
```
