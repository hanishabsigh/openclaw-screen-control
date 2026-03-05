import { generateKeyPair, bytesToBase64, base64ToBytes, encryptSymmetric, decryptSymmetric } from '@/lib/encryption';

/**
 * WebSocket handler for encrypted screen control
 * 
 * Protocol:
 * 1. Client connects
 * 2. Server sends its public key
 * 3. Client sends its public key
 * 4. Both derive shared session key
 * 5. All messages are encrypted with symmetric key
 */
export async function GET(request: Request) {
  // Generate server-side encryption keys
  const serverKeys = generateKeyPair();
  let clientPublicKey: Uint8Array | null = null;
  let sessionKey: Uint8Array | null = null;

  try {
    const { socket } = await request.upgrade?.() ?? {};
    
    if (!socket) {
      return new Response("WebSocket upgrade failed", { status: 400 });
    }

    socket.accept();

    // Step 1: Send server public key to client
    const initMessage = JSON.stringify({
      type: 'init',
      publicKey: bytesToBase64(serverKeys.publicKey),
      timestamp: Date.now(),
    });

    socket.send(initMessage);
    console.log('[Encryption] Sent server public key to client');

    /**
     * Message handler for encrypted WebSocket communication
     */
    socket.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);

        // Handle key exchange (unencrypted)
        if (message.type === 'keyExchange' && !clientPublicKey) {
          clientPublicKey = base64ToBytes(message.publicKey);
          console.log('[Encryption] Received client public key');

          // Derive shared session key (simplified - in prod use proper ECDH)
          // Using client's public key as base for session key derivation
          sessionKey = clientPublicKey.slice(0, 32);

          const ackMessage = JSON.stringify({
            type: 'keyExchangeAck',
            timestamp: Date.now(),
          });
          socket.send(ackMessage);
          console.log('[Encryption] Session key established');
          return;
        }

        // Handle encrypted messages
        if (message.type === 'encrypted' && sessionKey) {
          const ciphertext = new Uint8Array(Buffer.from(message.ciphertext, 'base64'));
          const nonce = new Uint8Array(Buffer.from(message.nonce, 'base64'));

          const decrypted = decryptSymmetric(ciphertext, nonce, sessionKey);
          const decryptedMessage = JSON.parse(new TextDecoder().decode(decrypted));

          console.log('[Encryption] Decrypted command:', decryptedMessage.command);

          // Route commands to OpenClaw nodes here
          // TODO: Implement OpenClaw node integration
          
          // Send encrypted ACK
          const ackData = JSON.stringify({
            type: 'commandAck',
            commandId: decryptedMessage.id,
            status: 'received',
          });

          const ackBytes = new TextEncoder().encode(ackData);
          const { ciphertext: encryptedAck, nonce: ackNonce } = encryptSymmetric(
            ackBytes,
            sessionKey
          );

          const response = JSON.stringify({
            type: 'encrypted',
            ciphertext: Buffer.from(encryptedAck).toString('base64'),
            nonce: Buffer.from(ackNonce).toString('base64'),
          });

          socket.send(response);
          return;
        }

        console.warn('[Encryption] Unknown message type:', message.type);
      } catch (error) {
        console.error('[Encryption] Error processing message:', error);
        const errorMsg = JSON.stringify({
          type: 'error',
          message: error instanceof Error ? error.message : 'Unknown error',
        });
        socket.send(errorMsg);
      }
    };

    socket.onerror = (error) => {
      console.error('[Encryption] WebSocket error:', error);
    };

    socket.onclose = () => {
      console.log('[Encryption] WebSocket closed');
      sessionKey = null;
      clientPublicKey = null;
    };

    return new Response(null, { status: 101 });
  } catch (error) {
    console.error('[Encryption] Fatal error:', error);
    return new Response(
      JSON.stringify({ error: 'WebSocket setup failed' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
