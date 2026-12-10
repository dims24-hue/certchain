// Pemeriksaan sederhana sebelum push: cari file .env dan pola kunci/kode rahasia di file yang akan di-commit.
const { execSync } = require("child_process");
const fs = require("fs");
let files;
try { files = execSync("git ls-files --cached --others --exclude-standard", { encoding: "utf8" }).split("\n").filter(Boolean); }
catch { console.log("Bukan repo git. Jalankan setelah git init."); process.exit(0); }
const problems = [];
for (const f of files) {
  if (f === "scripts/check-secrets.js") continue;
  if (/(^|\/)\.env(\.[^/]*)?$/.test(f) && !f.endsWith(".example")) problems.push(`${f}: file env ikut ter-track`);
  if (!fs.existsSync(f) || fs.statSync(f).size > 2e6 || /\.(png|jpg|zip|docx|pdf)$/i.test(f)) continue;
  fs.readFileSync(f, "utf8").split("\n").forEach((line, n) => {
    if (/(PRIVATE_KEY|MNEMONIC|SEED)\s*[=:]\s*["']?(0x)?[0-9a-fA-F]{64}/.test(line)) problems.push(`${f}:${n + 1}: private key`);
    const m = line.match(/(PASSWORD|SECRET|TOKEN)\s*=\s*([^\s#]{6,})/);
    if (m && !f.endsWith(".example") && !/^[`"']?(\$|<|process\.env|\.\.\.)/.test(m[2])) problems.push(`${f}:${n + 1}: nilai rahasia`);
    if (/https?:\/\/[^\s"']*(alchemy|infura|quiknode)[^\s"']*\/[A-Za-z0-9_-]{20,}/.test(line)) problems.push(`${f}:${n + 1}: URL RPC berisi API key`);
  });
}
if (problems.length) { console.error("DITEMUKAN (jangan push):\n- " + problems.join("\n- ")); process.exit(1); }
console.log(`Aman: ${files.length} file diperiksa, tidak ada secret terdeteksi.`);
