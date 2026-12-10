// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title CertificateRegistry
/// @notice Registri sertifikat: issue, revoke, verify. Data pribadi TIDAK disimpan on-chain,
///         hanya hash dokumen, alamat, timestamp, dan status.
contract CertificateRegistry {
    enum Status { None, Active, Revoked }

    struct Certificate {
        bytes32 docHash;      // hash PDF sertifikat (SHA-256/keccak256), PDF disimpan off-chain
        address issuer;       // penerbit
        address owner;        // pemegang sertifikat
        uint64  issuedAt;
        uint64  revokedAt;
        bytes32 reasonHash;   // hash alasan pencabutan (alasan rinci off-chain)
        Status  status;
    }

    address public admin;
    bool public paused;
    uint256 public totalIssued;

    mapping(address => bool) public isIssuer;
    mapping(bytes32 => Certificate) private certificates;

    event IssuerAdded(address indexed issuer, address indexed by);
    event IssuerRemoved(address indexed issuer, address indexed by);
    event CertificateIssued(bytes32 indexed certId, address indexed issuer, address indexed owner, bytes32 docHash);
    event CertificateRevoked(bytes32 indexed certId, address indexed revokedBy, bytes32 reasonHash);
    event AdminTransferred(address indexed oldAdmin, address indexed newAdmin);
    event Paused(address indexed by);
    event Unpaused(address indexed by);

    modifier onlyAdmin() {
        require(msg.sender == admin, "not admin");
        _;
    }
    modifier onlyIssuer() {
        require(isIssuer[msg.sender], "not issuer");
        _;
    }
    modifier whenNotPaused() {
        require(!paused, "paused");
        _;
    }

    constructor() {
        admin = msg.sender;
        emit AdminTransferred(address(0), msg.sender);
    }

    // ---------- Administrasi ----------

    function addIssuer(address issuer) external onlyAdmin {
        require(issuer != address(0), "zero address");
        require(!isIssuer[issuer], "already issuer");
        isIssuer[issuer] = true;
        emit IssuerAdded(issuer, msg.sender);
    }

    function removeIssuer(address issuer) external onlyAdmin {
        require(isIssuer[issuer], "not an issuer");
        isIssuer[issuer] = false;
        emit IssuerRemoved(issuer, msg.sender);
    }

    function transferAdmin(address newAdmin) external onlyAdmin {
        require(newAdmin != address(0), "zero address");
        emit AdminTransferred(admin, newAdmin);
        admin = newAdmin;
    }

    function pause() external onlyAdmin {
        require(!paused, "already paused");
        paused = true;
        emit Paused(msg.sender);
    }

    function unpause() external onlyAdmin {
        require(paused, "not paused");
        paused = false;
        emit Unpaused(msg.sender);
    }

    // ---------- Aksi bisnis ----------

    function issueCertificate(bytes32 certId, bytes32 docHash, address owner)
        external onlyIssuer whenNotPaused
    {
        require(certId != bytes32(0), "empty certId");
        require(docHash != bytes32(0), "empty docHash");
        require(owner != address(0), "zero owner");
        require(certificates[certId].status == Status.None, "already exists");

        certificates[certId] = Certificate({
            docHash: docHash,
            issuer: msg.sender,
            owner: owner,
            issuedAt: uint64(block.timestamp),
            revokedAt: 0,
            reasonHash: bytes32(0),
            status: Status.Active
        });
        totalIssued += 1;
        emit CertificateIssued(certId, msg.sender, owner, docHash);
    }

    /// @notice Admin boleh mencabut sertifikat apa pun; issuer hanya yang ia terbitkan sendiri.
    function revokeCertificate(bytes32 certId, bytes32 reasonHash) external whenNotPaused {
        Certificate storage c = certificates[certId];
        require(c.status != Status.None, "not found");
        require(c.status == Status.Active, "already revoked");
        require(
            msg.sender == admin || (isIssuer[msg.sender] && c.issuer == msg.sender),
            "not authorized"
        );
        c.status = Status.Revoked;
        c.revokedAt = uint64(block.timestamp);
        c.reasonHash = reasonHash;
        emit CertificateRevoked(certId, msg.sender, reasonHash);
    }

    // ---------- Baca (gratis, tanpa gas) ----------

    function verifyCertificate(bytes32 certId) external view returns (bool valid, Status status) {
        status = certificates[certId].status;
        valid = status == Status.Active;
    }

    function getCertificate(bytes32 certId) external view returns (Certificate memory) {
        require(certificates[certId].status != Status.None, "not found");
        return certificates[certId];
    }

    /// @notice Cek apakah dokumen yang diunggah cocok dengan hash on-chain.
    function matchesDocument(bytes32 certId, bytes32 docHash) external view returns (bool) {
        Certificate storage c = certificates[certId];
        return c.status == Status.Active && c.docHash == docHash;
    }
}
