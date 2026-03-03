import Foundation
import CryptoKit

class EncryptionManager {
    private var sessionKey: SymmetricKey?
    private var nonce: AES.GCM.Nonce?
    
    init() {
        // Generate ephemeral session key
        self.sessionKey = SymmetricKey(size: .bits256)
        self.nonce = try? AES.GCM.Nonce(withUnsafeBytes: Data((0..<12).map { _ in UInt8.random(in: 0...255) }))
    }
    
    // MARK: - Public Methods
    
    func encryptFrame(_ frameData: Data) throws -> EncryptedFrame {
        guard let key = sessionKey else {
            throw EncryptionError.noSessionKey
        }
        
        // Generate a new nonce for each frame (random IV)
        let frameNonce = try AES.GCM.Nonce(withUnsafeBytes: Data((0..<12).map { _ in UInt8.random(in: 0...255) }))
        
        // Encrypt the frame
        let sealedBox = try AES.GCM.seal(frameData, using: key, nonce: frameNonce)
        
        // Combine ciphertext + nonce + tag
        let encryptedData = sealedBox.ciphertext + sealedBox.tag + frameNonce.withUnsafeBytes { Data($0) }
        
        return EncryptedFrame(
            data: encryptedData,
            timestamp: Date(),
            frameSize: UInt32(frameData.count)
        )
    }
    
    func decryptFrame(_ encryptedData: Data) throws -> Data {
        guard let key = sessionKey else {
            throw EncryptionError.noSessionKey
        }
        
        // Extract components
        guard encryptedData.count > 28 else {
            throw EncryptionError.invalidDataSize
        }
        
        let tagSize = 16
        let nonceSize = 12
        let ciphertextEndIndex = encryptedData.count - tagSize - nonceSize
        
        let ciphertext = Data(encryptedData[0..<ciphertextEndIndex])
        let tag = Data(encryptedData[ciphertextEndIndex..<(ciphertextEndIndex + tagSize)])
        let nonceData = Data(encryptedData[(ciphertextEndIndex + tagSize)...])
        
        let nonce = try AES.GCM.Nonce(data: nonceData)
        let sealedBox = try AES.GCM.SealedBox(nonce: nonce, ciphertext: ciphertext, tag: tag)
        
        return try AES.GCM.open(sealedBox, using: key)
    }
    
    // MARK: - Key Management
    
    func getSessionPublicKey() -> String {
        // Return Base64-encoded session key for secure handshake
        guard let key = sessionKey else { return "" }
        return Data(key.withUnsafeBytes { Data($0) }).base64EncodedString()
    }
    
    func setSessionKey(_ keyData: Data) throws {
        guard keyData.count == 32 else {
            throw EncryptionError.invalidKeySize
        }
        self.sessionKey = SymmetricKey(data: keyData)
    }
}

// MARK: - Models

struct EncryptedFrame: Codable {
    let data: Data
    let timestamp: Date
    let frameSize: UInt32
    
    enum CodingKeys: String, CodingKey {
        case data, timestamp, frameSize
    }
    
    func encode(to encoder: Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(data.base64EncodedString(), forKey: .data)
        try container.encode(timestamp, forKey: .timestamp)
        try container.encode(frameSize, forKey: .frameSize)
    }
    
    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let dataString = try container.decode(String.self, forKey: .data)
        self.data = Data(base64Encoded: dataString) ?? Data()
        self.timestamp = try container.decode(Date.self, forKey: .timestamp)
        self.frameSize = try container.decode(UInt32.self, forKey: .frameSize)
    }
    
    init(data: Data, timestamp: Date, frameSize: UInt32) {
        self.data = data
        self.timestamp = timestamp
        self.frameSize = frameSize
    }
}

// MARK: - Error Handling

enum EncryptionError: Error {
    case noSessionKey
    case invalidDataSize
    case invalidKeySize
    case encryptionFailed(String)
    case decryptionFailed(String)
}
