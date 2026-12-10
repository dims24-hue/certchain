// Deploy CertificateRegistry. Tidak ada kunci/alamat yang ditulis ke file yang di-commit.
//  - localhost : akun bawaan node, isi data demo, tulis public/config.json (diabaikan git)
//  - sepolia   : ADMIN_PRIVATE_KEY dari .env (kunci testnet sekali pakai), cetak nilai untuk env Vercel
const { ethers, artifacts, network } = require("hardhat");
const fs = require("fs");
const path = require("path");
const { writeConfig } = require("./gen-config");

async function main() {
  const local = network.name === "localhost" || network.name === "hardhat";
  const signers = await ethers.getSigners();
  const reg = await (await ethers.getContractFactory("CertificateRegistry")).deploy();
  const receipt = await reg.deploymentTransaction().wait();
  const address = await reg.getAddress();
  const chainId = Number((await ethers.provider.getNetwork()).chainId);
  console.log("CertificateRegistry deployed:", address, "| network:", network.name, "| block:", receipt.blockNumber);

  const artifact = await artifacts.readArtifact("CertificateRegistry");
  fs.writeFileSync(path.join(__dirname, "../abi/CertificateRegistry.json"), JSON.stringify(artifact.abi, null, 2));

  if (local) {
    const [admin, issuer, owner] = signers;
    const tx1 = await reg.addIssuer(issuer.address); await tx1.wait();
    console.log("1) addIssuer        tx:", tx1.hash);
    const id1 = ethers.id("CERT-2026-001"), id2 = ethers.id("CERT-2026-002");
    const tx2 = await reg.connect(issuer).issueCertificate(id1, ethers.id("contoh-pdf-1"), owner.address); await tx2.wait();
    console.log("2) issueCertificate tx:", tx2.hash);
    await (await reg.connect(issuer).issueCertificate(id2, ethers.id("contoh-pdf-2"), owner.address)).wait();
    const [valid, status] = await reg.verifyCertificate(id1);
    console.log("3) verifyCertificate (call): valid =", valid, "status =", status.toString());
    const tx3 = await reg.connect(issuer).revokeCertificate(id2, ethers.id("contoh alasan")); await tx3.wait();
    console.log("4) revokeCertificate tx:", tx3.hash);
    try { await reg.connect(owner).issueCertificate(ethers.id("X"), ethers.id("x"), owner.address); }
    catch (e) { console.log("5) unauthorized issue -> REVERT:", e.message.match(/'([^']+)'/)?.[1] || e.shortMessage); }
    writeConfig({ address, chainId, chainName: "Hardhat Local", rpc: "http://127.0.0.1:8545", deployBlock: 0 });
    console.log("\nTulis public/config.json (diabaikan git).");
    console.log("Di MetaMask impor akun #0 sebagai admin, akun #1 sebagai issuer (lihat keluaran `npm run node`).");
  } else {
    console.log("Admin kontrak:", signers[0].address);
    if (process.env.ISSUER_ADDRESS) {
      const tx = await reg.addIssuer(process.env.ISSUER_ADDRESS); await tx.wait();
      console.log("addIssuer", process.env.ISSUER_ADDRESS, "tx:", tx.hash);
    } else console.log("ISSUER_ADDRESS kosong: tambahkan issuer nanti lewat tab Admin di web.");
    console.log("\nSet di Vercel (Settings > Environment Variables). Tidak ada kunci privat di sini:");
    console.log("  CONTRACT_ADDRESS=" + address);
    console.log("  DEPLOY_BLOCK=" + receipt.blockNumber);
    console.log("  CHAIN_ID=" + chainId);
    console.log("  PUBLIC_RPC_URL=https://ethereum-sepolia-rpc.publicnode.com   (RPC publik tanpa API key)");
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
