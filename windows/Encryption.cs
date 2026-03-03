using System;
using System.Security.Cryptography;
using System.Text.Json;

namespace OpenClawScreenControl
{
    public class EncryptionManager
    {
        private byte[] sessionKey;
        private Random random = new Random();
        
        public EncryptionManager()
        {
            // Generate ephemeral session key (256-bit / 32 bytes)
            sessionKey = new byte[32];
            using (var rng = new RNGCryptoServiceProvider())
            {
                rng.GetBytes(sessionKey);
            }
        }
        
        public EncryptedFrame EncryptFrame(byte[] frameData)
        {
            try
            {
                // Generate random nonce (IV) for each frame
                byte[] nonce = new byte[12]; // 96-bit nonce for GCM
                using (var rng = new RNGCryptoServiceProvider())
                {
                    rng.GetBytes(nonce);
                }
                
                // Encrypt using AES-GCM
                using (var aes = new AesGcm(sessionKey))
                {
                    byte[] ciphertext = new byte[frameData.Length];
                    byte[] tag = new byte[16]; // 128-bit authentication tag
                    
                    aes.Encrypt(nonce, frameData, ciphertext, tag);
                    
                    // Combine ciphertext + tag + nonce
                    byte[] encryptedData = new byte[ciphertext.Length + tag.Length + nonce.Length];
                    Buffer.BlockCopy(ciphertext, 0, encryptedData, 0, ciphertext.Length);
                    Buffer.BlockCopy(tag, 0, encryptedData, ciphertext.Length, tag.Length);
                    Buffer.BlockCopy(nonce, 0, encryptedData, ciphertext.Length + tag.Length, nonce.Length);
                    
                    return new EncryptedFrame
                    {
                        Data = encryptedData,
                        Timestamp = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
                        FrameSize = (uint)frameData.Length
                    };
                }
            }
            catch (Exception ex)
            {
                throw new Exception($"Encryption failed: {ex.Message}");
            }
        }
        
        public byte[] DecryptFrame(EncryptedFrame encryptedFrame)
        {
            try
            {
                byte[] encryptedData = encryptedFrame.Data;
                
                // Extract components
                const int tagSize = 16;
                const int nonceSize = 12;
                int ciphertextLength = encryptedData.Length - tagSize - nonceSize;
                
                byte[] ciphertext = new byte[ciphertextLength];
                byte[] tag = new byte[tagSize];
                byte[] nonce = new byte[nonceSize];
                
                Buffer.BlockCopy(encryptedData, 0, ciphertext, 0, ciphertextLength);
                Buffer.BlockCopy(encryptedData, ciphertextLength, tag, 0, tagSize);
                Buffer.BlockCopy(encryptedData, ciphertextLength + tagSize, nonce, 0, nonceSize);
                
                // Decrypt using AES-GCM
                using (var aes = new AesGcm(sessionKey))
                {
                    byte[] plaintext = new byte[ciphertext.Length];
                    aes.Decrypt(nonce, ciphertext, tag, plaintext);
                    return plaintext;
                }
            }
            catch (Exception ex)
            {
                throw new Exception($"Decryption failed: {ex.Message}");
            }
        }
        
        public string GetSessionPublicKey()
        {
            return Convert.ToBase64String(sessionKey);
        }
        
        public void SetSessionKey(string keyData)
        {
            try
            {
                byte[] keyBytes = Convert.FromBase64String(keyData);
                if (keyBytes.Length != 32)
                    throw new Exception("Invalid key size: must be 256 bits (32 bytes)");
                
                this.sessionKey = keyBytes;
            }
            catch (Exception ex)
            {
                throw new Exception($"Failed to set session key: {ex.Message}");
            }
        }
    }
    
    public class EncryptedFrame
    {
        public byte[] Data { get; set; }
        public long Timestamp { get; set; }
        public uint FrameSize { get; set; }
        
        public string ToJson()
        {
            var options = new JsonSerializerOptions
            {
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            return JsonSerializer.Serialize(new
            {
                data = Convert.ToBase64String(Data),
                timestamp = Timestamp,
                frameSize = FrameSize
            }, options);
        }
    }
}
