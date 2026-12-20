const { ethers } = require("hardhat");
async function main() {
  const TARGET = "0x0a24770458F9b3B4Cc253A250cfA20489472F379";
  const FRACT = "0x14569360e9D36D30C5B59d3bDf0cF8A16E9f357d";
  const PROTOCOL = "0x4c7Cf4Ef90D7D4e1BD40a3250D53db6953B18542";
  const fract = await ethers.getContractAt("FractionPoints", FRACT);
  const protocol = await ethers.getContractAt("FractionProtocol", PROTOCOL);
  const tx1 = await fract.setMinter(TARGET, true);
  await tx1.wait();
  console.log("MINTER_GRANTED:", tx1.hash);
  const tx2 = await protocol.setAdmin(TARGET, true);
  await tx2.wait();
  console.log("ADMIN_GRANTED:", tx2.hash);
}
main().catch((e) => { console.error(e); process.exit(1); });
