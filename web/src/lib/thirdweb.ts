import { createThirdwebClient } from "thirdweb";
import { baseSepolia } from "thirdweb/chains";
import { inAppWallet } from "thirdweb/wallets";

const clientId =
  process.env.NEXT_PUBLIC_THIRDWEB_CLIENT_ID || "placeholder-client-id";

export const thirdwebClient = createThirdwebClient({ clientId });

export const ACTIVE_CHAIN = baseSepolia;

export const wallets = [
  inAppWallet({
    auth: {
      options: ["google", "email"],
    },
  }),
];
