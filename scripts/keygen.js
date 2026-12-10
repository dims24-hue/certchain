// OPSIONAL: buat 1 wallet testnet sekali pakai untuk deploy lewat Hardhat. Hanya dicetak, tidak ditulis ke file.
// Cara lebih aman tanpa kunci apa pun di komputer: deploy lewat Remix + MetaMask (lihat README).
const { ethers } = require("ethers");
const w = ethers.Wallet.createRandom();
console.log(`# Salin ke file .env (JANGAN di-commit). Wallet testnet sekali pakai, jangan diisi uang asli.
RPC_URL=https://ethereum-sepolia-rpc.publicnode.com
ADMIN_PRIVATE_KEY=${w.privateKey}

# Alamat ini perlu ETH testnet dari faucet (alamat bukan rahasia):
#   ${w.address}`);
