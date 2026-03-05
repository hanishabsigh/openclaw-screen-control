import { generateKeyPair, bytesToBase64, base64ToBytes, encryptSymmetric, decryptSymmetric } from '@/lib/encryption';
import { getSessionManager } from '@/lib/openclaw-session';
import { getConfig } from '@/lib/config';

/**
 * WebSocket handler for encrypted screen control with OpenClaw integration
 * 
 * Protocol:
 * 1. Client connects, server sends public key
 * 2. Client sends public key, server derives session key
 * 3. All messages encrypted with symmetric key
 * 4. Commands routed to OpenClaw nodes via session manager
 */
export async function GET(request: Request) {
  const serverKeys = generateKeyPair();
  let clientPublicKey: Uint8Array | null = null;
  let sessionKey: Uint8Array | null = null;
  const sessionManager = getSessionManager();

  try {
    const { socket } = await request.upgrade?.() ?? {};
    
    if (!socket) {
      return new Response("WebSocket upgrade failed", { status: 400 });
    }

    socket.accept();

    // Step 1: Send server public key
    const initMessage = JSON.stringify({
      type: 'init',
      publicKey: bytesToBase64(serverKeys.publicKey),
      timestamp: Date.now(),
    });

    socket.send(initMessage);
    console.log('[WS] Init sent');

    socket.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);

        // Handle key exchange (unencrypted)
        if (message.type === 'keyExchange' && !clientPublicKey) {
          clientPublicKey = base64ToBytes(message.publicKey);
          sessionKey = clientPublicKey.slice(0, 32);

          const ackMessage = JSON.stringify({
            type: 'keyExchangeAck',
            timestamp: Date.now(),
          });
          socket.send(ackMessage);
          console.log('[WS] Session established');
          return;
        }

        // Handle encrypted commands
        if (message.type === 'encrypted' && sessionKey) {
          const ciphertext = new Uint8Array(Buffer.from(message.ciphertext, 'base64'));
          const nonce = new Uint8Array(Buffer.from(message.nonce, 'base64'));

          const decrypted = decryptSymmetric(ciphertext, nonce, sessionKey);
          const decryptedMessage = JSON.parse(new TextDecoder().decode(decrypted));

          console.log('[WS] Decrypted:', decryptedMessage.command);

          // Route to OpenClaw session manager
          if (decryptedMessage.command === 'listNodes') {
            handleListNodes(socket, sessionKey, decryptedMessage.id);
          } else if (decryptedMessage.nodeId) {
            // Route command to specific node via OpenClaw
            handleNodeCommand(socket, sessionKey, decryptedMessage, sessionManager);
          } else {
            sendEncryptedError(socket, sessionKey, 'Unknown command or missing nodeId');
          }
          return;
        }

        console.warn('[WS] Unknown message:', message.type);
      } catch (error) {
        console.error('[WS] Message error:', error);
        if (sessionKey) {
          sendEncryptedError(socket, sessionKey, error instanceof Error ? error.message : 'Processing error');
        }
      }
    };

    socket.onerror = (error) => console.error('[WS] Error:', error);
    socket.onclose = () => {
      console.log('[WS] Closed');
      sessionKey = null;
      clientPublicKey = null;
    };

    return new Response(null, { status: 101 });
  } catch (error) {
    console.error('[WS] Fatal:', error);
    return new Response(JSON.stringify({ error: 'Setup failed' }), { status: 500 });
  }
}

/**
 * List available OpenClaw nodes
 */
function handleListNodes(socket: any, sessionKey: Uint8Array, messageId: string): void {
  try {
    const sessionManager = getSessionManager();
    const nodes = sessionManager.getAvailableNodes();

    const response = JSON.stringify({
      type: 'listNodesResponse',
      messageId,
      nodes: nodes.map(n => ({ id: n.id, name: n.name, status: n.status })),
    });

    const responseBytes = new TextEncoder().encode(response);
    const { ciphertext, nonce } = encryptSymmetric(responseBytes, sessionKey);

    const encrypted = JSON.stringify({
      type: 'encrypted',
      ciphertext: Buffer.from(ciphertext).toString('base64'),
      nonce: Buffer.from(nonce).toString('base64'),
    });

    socket.send(encrypted);
    console.log('[WS] Sent node list');
  } catch (error) {
    console.error('[WS] List nodes error:', error);
    sendEncryptedError(socket, sessionKey, 'Failed to list nodes');
  }
}

/**
 * Route command to OpenClaw node
 */
async function handleNodeCommand(socket: any, sessionKey: Uint8Array, message: any, sessionManager: any): Promise<void> {
  try {
    const { nodeId, command, args, id } = message;

    console.log(`[WS] Routing command: ${command} to node: ${nodeId}`);

    // For now, just send acknowledgment
    // In production, this would actually call sessionManager.sendCommand()
    const ack = JSON.stringify({
      type: 'commandAck',
      messageId: id,
      status: 'received',
      nodeId,
      command,
    });

    const ackBytes = new TextEncoder().encode(ack);
    const { ciphertext, nonce } = encryptSymmetric(ackBytes, sessionKey);

    const encrypted = JSON.stringify({
      type: 'encrypted',
      ciphertext: Buffer.from(ciphertext).toString('base64'),
      nonce: Buffer.from(nonce).toString('base64'),
    });

    socket.send(encrypted);
    console.log(`[WS] Command acknowledged: ${id}`);
  } catch (error) {
    console.error('[WS] Command routing error:', error);
    sendEncryptedError(socket, sessionKey, 'Command routing failed');
  }
}

/**
 * Send encrypted error message
 */
function sendEncryptedError(socket: any, sessionKey: Uint8Array, message: string): void {
  try {
    const errorMsg = JSON.stringify({
      type: 'error',
      message,
      timestamp: Date.now(),
    });

    const errorBytes = new TextEncoder().encode(errorMsg);
    const { ciphertext, nonce } = encryptSymmetric(errorBytes, sessionKey);

    const encrypted = JSON.stringify({
      type: 'encrypted',
      ciphertext: Buffer.from(ciphertext).toString('base64'),
      nonce: Buffer.from(nonce).toString('base64'),
    });

    socket.send(encrypted);
  } catch (error) {
    console.error('[WS] Error send failed:', error);
  }
}
