const { expect } = require("chai");
const { ethers } = require("hardhat");

const id = (s) => ethers.id(s);                // keccak256 -> bytes32
const Status = { None: 0n, Active: 1n, Revoked: 2n };

describe("CertificateRegistry", () => {
  let reg, admin, issuer, other, owner;
  const CERT = id("CERT-2026-001");
  const HASH = id("isi-pdf-sertifikat");
  const REASON = id("salah input nama");

  beforeEach(async () => {
    [admin, issuer, other, owner] = await ethers.getSigners();
    reg = await (await ethers.getContractFactory("CertificateRegistry")).deploy();
    await reg.waitForDeployment();
    await reg.addIssuer(issuer.address);
  });

  // ---- Normal ----
  it("T1 deploy: admin terinisialisasi", async () => {
    expect(await reg.admin()).to.equal(admin.address);
    expect(await reg.paused()).to.equal(false);
  });

  it("T2 admin menambah issuer + event IssuerAdded", async () => {
    await expect(reg.addIssuer(other.address))
      .to.emit(reg, "IssuerAdded").withArgs(other.address, admin.address);
    expect(await reg.isIssuer(other.address)).to.equal(true);
  });

  it("T3 issuer menerbitkan sertifikat valid: state tersimpan + event", async () => {
    await expect(reg.connect(issuer).issueCertificate(CERT, HASH, owner.address))
      .to.emit(reg, "CertificateIssued").withArgs(CERT, issuer.address, owner.address, HASH);
    const c = await reg.getCertificate(CERT);
    expect(c.docHash).to.equal(HASH);
    expect(c.issuer).to.equal(issuer.address);
    expect(c.owner).to.equal(owner.address);
    expect(c.status).to.equal(Status.Active);
    expect(await reg.totalIssued()).to.equal(1n);
  });

  it("T4 verifikasi sertifikat aktif -> valid=true", async () => {
    await reg.connect(issuer).issueCertificate(CERT, HASH, owner.address);
    const [valid, status] = await reg.verifyCertificate(CERT);
    expect(valid).to.equal(true);
    expect(status).to.equal(Status.Active);
    expect(await reg.matchesDocument(CERT, HASH)).to.equal(true);
    expect(await reg.matchesDocument(CERT, id("dokumen palsu"))).to.equal(false);
  });

  it("T5 issuer mencabut sertifikatnya: Revoked + event", async () => {
    await reg.connect(issuer).issueCertificate(CERT, HASH, owner.address);
    await expect(reg.connect(issuer).revokeCertificate(CERT, REASON))
      .to.emit(reg, "CertificateRevoked").withArgs(CERT, issuer.address, REASON);
    const [valid, status] = await reg.verifyCertificate(CERT);
    expect(valid).to.equal(false);
    expect(status).to.equal(Status.Revoked);
  });

  it("T6 admin boleh mencabut sertifikat issuer mana pun", async () => {
    await reg.connect(issuer).issueCertificate(CERT, HASH, owner.address);
    await expect(reg.revokeCertificate(CERT, REASON)).to.emit(reg, "CertificateRevoked");
  });

  // ---- Gagal / keamanan ----
  it("F1 user biasa tidak bisa menerbitkan -> 'not issuer'", async () => {
    await expect(reg.connect(other).issueCertificate(CERT, HASH, owner.address))
      .to.be.revertedWith("not issuer");
  });

  it("F2 non-admin tidak bisa addIssuer -> 'not admin'", async () => {
    await expect(reg.connect(other).addIssuer(other.address)).to.be.revertedWith("not admin");
  });

  it("F3 certId duplikat ditolak -> 'already exists'", async () => {
    await reg.connect(issuer).issueCertificate(CERT, HASH, owner.address);
    await expect(reg.connect(issuer).issueCertificate(CERT, HASH, owner.address))
      .to.be.revertedWith("already exists");
  });

  it("F4 input kosong ditolak (certId, docHash, owner)", async () => {
    const z = ethers.ZeroHash;
    await expect(reg.connect(issuer).issueCertificate(z, HASH, owner.address)).to.be.revertedWith("empty certId");
    await expect(reg.connect(issuer).issueCertificate(CERT, z, owner.address)).to.be.revertedWith("empty docHash");
    await expect(reg.connect(issuer).issueCertificate(CERT, HASH, ethers.ZeroAddress)).to.be.revertedWith("zero owner");
  });

  it("F5 revoke dua kali ditolak -> 'already revoked'", async () => {
    await reg.connect(issuer).issueCertificate(CERT, HASH, owner.address);
    await reg.connect(issuer).revokeCertificate(CERT, REASON);
    await expect(reg.connect(issuer).revokeCertificate(CERT, REASON)).to.be.revertedWith("already revoked");
  });

  it("F6 issuer lain tidak bisa mencabut sertifikat orang lain -> 'not authorized'", async () => {
    await reg.addIssuer(other.address);
    await reg.connect(issuer).issueCertificate(CERT, HASH, owner.address);
    await expect(reg.connect(other).revokeCertificate(CERT, REASON)).to.be.revertedWith("not authorized");
  });

  it("F7 revoke sertifikat tak terdaftar ditolak -> 'not found'; verify -> None", async () => {
    await expect(reg.revokeCertificate(id("x"), REASON)).to.be.revertedWith("not found");
    const [valid, status] = await reg.verifyCertificate(id("x"));
    expect(valid).to.equal(false);
    expect(status).to.equal(Status.None);
  });

  it("F8 issuer yang dihapus tidak bisa menerbitkan lagi", async () => {
    await reg.removeIssuer(issuer.address);
    await expect(reg.connect(issuer).issueCertificate(CERT, HASH, owner.address))
      .to.be.revertedWith("not issuer");
  });

  it("F9 saat paused, issue ditolak; setelah unpause berjalan", async () => {
    await reg.pause();
    await expect(reg.connect(issuer).issueCertificate(CERT, HASH, owner.address)).to.be.revertedWith("paused");
    await reg.unpause();
    await expect(reg.connect(issuer).issueCertificate(CERT, HASH, owner.address)).to.emit(reg, "CertificateIssued");
  });
});
