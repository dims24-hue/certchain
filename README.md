# CertChain: Registri Sertifikat On-chain

Tugas 7 IF219 Teknologi Blockchain (ITTS). Smart contract Solidity + web dApp dengan **MetaMask**.
Tidak ada server yang memegang kunci: kunci privat tetap di wallet pemiliknya, dan kontrak sendiri yang menolak aksi tidak sah.

**Anggota kelompok:** DIMAS SETYA AJI DAN
                      YUSUF ASHARI

## Cara kerja
```
Browser (public/index.html) ──ethers.js──▶ MetaMask (tanda tangan) ──▶ Smart contract (Sepolia / lokal)
        │ baca status tanpa wallet lewat RPC publik
        └ hash keccak256 file dihitung di browser, file tidak diunggah
```
- On-chain hanya: hash dokumen, penerbit, pemegang (alamat), waktu, status, hash alasan. PDF, nama, NIM tetap off-chain.
- Verifikasi dan riwayat terbuka untuk siapa saja (tanpa wallet, tanpa biaya).
- Terbitkan hanya oleh issuer terdaftar. Cabut hanya oleh admin atau issuer penerbitnya. Kelola issuer hanya admin.
  Semua ditegakkan di **kontrak**, bukan di web, sehingga tidak ada kode akses yang bisa ditebak.

## Biaya
Semua gratis: MetaMask, GitHub, Vercel (paket Hobby), RPC publik Sepolia, dan ETH testnet dari faucet (tanpa nilai uang).
**Jangan deploy ke Ethereum mainnet** (memakai uang asli). Syarat faucet dan batas paket gratis bisa berubah, cek langsung.

## Rahasia
Tidak ada rahasia di server maupun di repo. Variabel Vercel hanya data publik (alamat contract, chain id, RPC publik).
Alamat wallet dan contract bersifat publik di blockchain. Yang tetap wajib dijaga: **seed phrase / private key MetaMask**
dan, jika memakai deploy lewat Hardhat, `ADMIN_PRIVATE_KEY` di `.env` (diabaikan git). Jalankan `npm run check:secrets` sebelum push.

## Jalankan lokal
```bash
npm install --legacy-peer-deps
npm test                  # 15 tes
npm run node              # terminal 1: node lokal chainId 31337 (biarkan terbuka)
npm run deploy            # terminal 2: deploy + transaksi demo + tulis public/config.json
npm run web               # terminal 2: buka http://localhost:3000
```
Di MetaMask impor private key akun #0 (admin) dan #1 (issuer) yang dicetak `npm run node`. Kunci itu publik dan hanya
untuk jaringan lokal. Web akan menambahkan jaringan "Hardhat Local" otomatis.

## Deploy online: Sepolia + Vercel

### 1. Deploy kontrak ke Sepolia (pilih salah satu)
**A. Lewat Remix + MetaMask (disarankan, tanpa kunci di komputer)**
1. Buka remix.ethereum.org, buat file `CertificateRegistry.sol`, tempel isi `contracts/CertificateRegistry.sol`.
2. Compiler 0.8.24, Compile.
3. *Deploy & Run*: Environment **Injected Provider - MetaMask**, jaringan Sepolia, pilih akun admin, Deploy.
4. Catat alamat kontrak dan nomor blok transaksi deploy (dari Etherscan Sepolia).

**B. Lewat Hardhat** (butuh kunci testnet sekali pakai di `.env`)
```bash
npm run keygen            # cetak 1 wallet baru; salin ke .env; isi ETH faucet ke alamatnya
npm run deploy:sepolia    # mencetak CONTRACT_ADDRESS dan DEPLOY_BLOCK
```

### 2. Push ke GitHub
```bash
git init
git add .
npm run check:secrets          # harus: "Aman"
git status                     # pastikan .env dan public/config.json TIDAK muncul
git commit -m "CertChain: registri sertifikat on-chain"
git branch -M main
git remote add origin https://github.com/USERNAME/NAMA-REPO.git
git push -u origin main
```

### 3. Deploy web di Vercel
*Add New Project* → impor repo. Framework preset **Other**. Environment Variables (semua publik):

| Nama | Isi |
|---|---|
| `CONTRACT_ADDRESS` | alamat kontrak dari langkah 1 |
| `DEPLOY_BLOCK` | nomor blok deploy |
| `CHAIN_ID` | `11155111` |
| `PUBLIC_RPC_URL` | `https://ethereum-sepolia-rpc.publicnode.com` (RPC publik tanpa API key) |

Klik Deploy. Saat build, `npm run build` membuat `config.json` dan `abi.json` dari variabel tersebut.
Jika memakai RPC dengan API key, jangan taruh di `PUBLIC_RPC_URL` karena terlihat oleh semua pengunjung.

### 4. Pakai
Buka URL Vercel. Admin menghubungkan MetaMask (Sepolia) dan menambah issuer lewat tab Admin.
Issuer menerbitkan sertifikat. Siapa saja bisa memverifikasi tanpa wallet.

## Struktur
```
contracts/CertificateRegistry.sol   smart contract
test/CertificateRegistry.test.js    15 skenario uji
scripts/deploy.js                   deploy lokal / Sepolia
scripts/gen-config.js               buat public/config.json + abi.json (build Vercel)
scripts/keygen.js                   opsional: wallet testnet sekali pakai
scripts/check-secrets.js            pemeriksaan sebelum push
public/index.html                   web dApp (ethers.js lokal di public/vendor)
abi/CertificateRegistry.json        ABI publik
```

## Fungsi kontrak
| Fungsi | Siapa | Efek |
|---|---|---|
| `addIssuer` / `removeIssuer` | Admin | Kelola penerbit |
| `issueCertificate` | Issuer | None → Active, event `CertificateIssued` |
| `revokeCertificate` | Admin, atau issuer penerbitnya | Active → Revoked, event `CertificateRevoked` |
| `verifyCertificate`, `getCertificate`, `matchesDocument` | Publik (view) | Cek status dan hash dokumen |
| `pause` / `unpause`, `transferAdmin` | Admin | Darurat dan ganti admin |

## Keterbatasan
- Admin tunggal. Untuk produksi gunakan multisig atau role-based access control.
- Hanya testnet, belum diaudit. Hash menjamin integritas dokumen, bukan kebenaran isinya.
- Alamat pemegang bersifat pseudonim tetapi bisa dikaitkan ke seseorang.
- Riwayat dibaca dari RPC publik dan dibatasi ±200.000 blok terakhir.

Lisensi: MIT.
