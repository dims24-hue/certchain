// Membuat public/config.json + public/abi.json (keduanya diabaikan git).
// Dipakai saat build di Vercel (dari environment variable) dan oleh scripts/deploy.js (lokal).
const fs = require("fs");
const path = require("path");
const pub = path.join(__dirname, "../public");

function writeConfig(cfg) {
  if (!/^0x[0-9a-fA-F]{40}$/.test(cfg.address || "")) throw new Error("CONTRACT_ADDRESS tidak valid atau belum diisi");
  fs.mkdirSync(pub, { recursive: true });
  fs.writeFileSync(path.join(pub, "config.json"), JSON.stringify(cfg, null, 2));
  fs.copyFileSync(path.join(__dirname, "../abi/CertificateRegistry.json"), path.join(pub, "abi.json"));
}
module.exports = { writeConfig };

if (require.main === module) {
  // Hanya berisi data publik (tanpa kunci). RPC_URL harus RPC publik tanpa API key.
  const e = process.env;
  const chainId = Number(e.CHAIN_ID || 11155111);
  writeConfig({
    address: e.CONTRACT_ADDRESS,
    chainId,
    chainName: e.CHAIN_NAME || (chainId === 11155111 ? "Sepolia" : "Chain " + chainId),
    rpc: e.PUBLIC_RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com",
    deployBlock: Number(e.DEPLOY_BLOCK || 0),
  });
  console.log("config.json dan abi.json dibuat untuk chainId", chainId);
}
