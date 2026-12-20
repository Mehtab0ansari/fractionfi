import { getContract, getContractEvents, prepareEvent, readContract } from "thirdweb";
import { thirdwebClient, ACTIVE_CHAIN } from "@/lib/thirdweb";

export const USDC_ADDRESS =
  process.env.NEXT_PUBLIC_USDC_ADDRESS || "0x308d7b127C4C1699fcf53C9914c714d5D6c0043f";
export const FRACT_ADDRESS =
  process.env.NEXT_PUBLIC_FRACT_ADDRESS || "0x14569360e9D36D30C5B59d3bDf0cF8A16E9f357d";
export const PROTOCOL_ADDRESS =
  process.env.NEXT_PUBLIC_PROTOCOL_ADDRESS || "0x4c7Cf4Ef90D7D4e1BD40a3250D53db6953B18542";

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

export interface OnChainVenueSnapshot {
  onChainId: number;
  active: boolean;
  maxSupply: number;
  sold: number;
  distributionBps: number;
  pendingPoolFract: number;
  userPasses: number;
}

export interface OnChainActivityItem {
  id: string;
  type: "BOOKING" | "DISTRIBUTED" | "PASS_BOUGHT";
  venueId: number;
  amountFract: number;
  detail: string;
  txHash: string;
  blockNumber: number;
}

const E18 = BigInt("1000000000000000000");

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
    fract: Number(rawFract / E18),
  };
}

export async function fetchOnChainVenueSnapshot(
  onChainId: number,
  walletAddress?: string
): Promise<OnChainVenueSnapshot> {
  const [venueTuple, userBal] = await Promise.all([
    readContract({
      contract: protocolContract,
      method:
        "function venues(uint256 venueId) view returns (bool active, uint256 maxSupply, uint256 sold, uint16 distributionBps, uint256 pendingPoolFract)",
      params: [BigInt(onChainId)],
    }),
    walletAddress
      ? readContract({
          contract: protocolContract,
          method:
            "function passBalance(uint256 venueId, address holder) view returns (uint256)",
          params: [BigInt(onChainId), walletAddress],
        })
      : Promise.resolve(BigInt(0)),
  ]);

  return {
    onChainId,
    active: Boolean(venueTuple[0]),
    maxSupply: Number(venueTuple[1]),
    sold: Number(venueTuple[2]),
    distributionBps: Number(venueTuple[3]),
    pendingPoolFract: Number(venueTuple[4]) / 1e18,
    userPasses: Number(userBal),
  };
}

export async function fetchOnChainActivity(): Promise<OnChainActivityItem[]> {
  const bookingEv = prepareEvent({
    signature:
      "event BookingConfirmed(address indexed guest, uint256 indexed venueId, uint256 startDate, uint256 nights, string payAsset, uint256 poolAdded)",
  });
  const distEv = prepareEvent({
    signature:
      "event PoolDistributed(uint256 indexed venueId, uint256 totalFractDistributed, uint256 holderCount)",
  });
  const passEv = prepareEvent({
    signature:
      "event PassPurchased(address indexed buyer, uint256 indexed venueId, uint256 qty, string payAsset)",
  });

  const [bLogs, dLogs, pLogs] = await Promise.all([
    getContractEvents({ contract: protocolContract, events: [bookingEv] }).catch(() => []),
    getContractEvents({ contract: protocolContract, events: [distEv] }).catch(() => []),
    getContractEvents({ contract: protocolContract, events: [passEv] }).catch(() => []),
  ]);

  const items: OnChainActivityItem[] = [];

  for (const l of bLogs) {
    const args = l.args as {
      venueId: bigint;
      nights: bigint;
      payAsset: string;
      poolAdded: bigint;
    };
    const pool = Number(args.poolAdded) / 1e18;
    items.push({
      id: `bk-${l.transactionHash}-${l.logIndex}`,
      type: "BOOKING",
      venueId: Number(args.venueId),
      amountFract: Number(pool.toFixed(4)),
      detail: `${Number(args.nights)} night${Number(args.nights) > 1 ? "s" : ""} · ${args.payAsset}`,
      txHash: l.transactionHash,
      blockNumber: Number(l.blockNumber || 0),
    });
  }

  for (const l of dLogs) {
    const args = l.args as {
      venueId: bigint;
      totalFractDistributed: bigint;
      holderCount: bigint;
    };
    const dist = Number(args.totalFractDistributed) / 1e18;
    items.push({
      id: `dist-${l.transactionHash}-${l.logIndex}`,
      type: "DISTRIBUTED",
      venueId: Number(args.venueId),
      amountFract: Number(dist.toFixed(4)),
      detail: `Distributed to ${Number(args.holderCount)} holder${Number(args.holderCount) === 1 ? "" : "s"}`,
      txHash: l.transactionHash,
      blockNumber: Number(l.blockNumber || 0),
    });
  }

  for (const l of pLogs) {
    const args = l.args as {
      venueId: bigint;
      qty: bigint;
      payAsset: string;
    };
    items.push({
      id: `pass-${l.transactionHash}-${l.logIndex}`,
      type: "PASS_BOUGHT",
      venueId: Number(args.venueId),
      amountFract: 0,
      detail: `${Number(args.qty)} pass${Number(args.qty) > 1 ? "es" : ""} · ${args.payAsset}`,
      txHash: l.transactionHash,
      blockNumber: Number(l.blockNumber || 0),
    });
  }

  return items.sort((a, b) => b.blockNumber - a.blockNumber).slice(0, 30);
}
