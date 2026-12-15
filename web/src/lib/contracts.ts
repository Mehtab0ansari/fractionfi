import { getContract, readContract } from "thirdweb";
import { thirdwebClient, ACTIVE_CHAIN } from "@/lib/thirdweb";

export const USDC_ADDRESS =
  process.env.NEXT_PUBLIC_USDC_ADDRESS || "0xE9cAb145F0589f7d0bF626198B6Bae5de2BF0425";
export const FRACT_ADDRESS =
  process.env.NEXT_PUBLIC_FRACT_ADDRESS || "0x46900d70e9eA0F396276207A251677bb6C32AF0C";
export const PROTOCOL_ADDRESS =
  process.env.NEXT_PUBLIC_PROTOCOL_ADDRESS || "0xC51E6e07f4Be18BAA2A5AD6b165b52042D18e28a";

export const usdcContract = getContract({
  client: thirdwebClient,
  chain: ACTIVE_CHAIN,
  address: USDC_ADDRESS,
});

export const fractContract = getContract({
  client: thirdwebClient,
  chain: ACTIVE_CHAIN,
  address: FRACT_ADDRESS,
});

export const protocolContract = getContract({
  client: thirdwebClient,
  chain: ACTIVE_CHAIN,
  address: PROTOCOL_ADDRESS,
});

export async function fetchOnChainBalances(address: string): Promise<{
  usdc: number;
  fract: number;
}> {
  const [rawUsdc, rawFract] = await Promise.all([
    readContract({
      contract: usdcContract,
      method: "function balanceOf(address owner) view returns (uint256)",
      params: [address],
    }),
    readContract({
      contract: fractContract,
      method: "function balanceOf(address owner) view returns (uint256)",
      params: [address],
    }),
  ]);
  return {
    usdc: Number(rawUsdc) / 1_000_000,
    fract: Number(rawFract / BigInt("1000000000000000000")),
  };
}
