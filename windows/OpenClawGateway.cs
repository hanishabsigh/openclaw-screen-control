using System;
using System.IO;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace OpenClawScreenControl
{
    public class OpenClawGateway
    {
        private ClientWebSocket webSocket;
        private string sessionToken;
        private Uri gatewayUrl;
        private bool isConnected = false;
        private bool isAuthenticating = false;
        
        public bool IsAuthenticated => !string.IsNullOrEmpty(sessionToken) && isConnected;
        
        public OpenClawGateway()
        {
            LoadCredentials();
        }
        
        private void LoadCredentials()
        {
            // Load from environment
            sessionToken = Environment.GetEnvironmentVariable("OPENCLAW_SESSION_TOKEN");
            
            if (string.IsNullOrEmpty(sessionToken))
            {
                // Try to read from config file
                string configPath = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
                    ".openclaw",
                    "config.json"
                );
                
                if (File.Exists(configPath))
                {
                    try
                    {
                        string configJson = File.ReadAllText(configPath);
                        using (JsonDocument doc = JsonDocument.Parse(configJson))
                        {
                            if (doc.RootElement.TryGetProperty("session_token", out var tokenElement))
                            {
                                sessionToken = tokenElement.GetString();
                            }
                        }
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine($"⚠️  Failed to load config: {ex.Message}");
                    }
                }
            }
            
            // Set default gateway URL
            gatewayUrl = new Uri("ws://127.0.0.1:8545/screen-control");
        }
        
        public void Authenticate(Action<bool> callback)
        {
            if (isAuthenticating || IsAuthenticated)
            {
                callback(IsAuthenticated);
                return;
            }
            
            isAuthenticating = true;
            
            Task.Run(async () =>
            {
                try
                {
                    webSocket = new ClientWebSocket();
                    
                    // Create authentication header
                    if (!string.IsNullOrEmpty(sessionToken))
                    {
                        webSocket.Options.SetRequestHeader(
                            "Authorization",
                            $"Bearer {sessionToken}"
                        );
                    }
                    
                    // Connect to gateway
                    using (var cts = new CancellationTokenSource(TimeSpan.FromSeconds(10)))
                    {
                        await webSocket.ConnectAsync(gatewayUrl, cts.Token);
                    }
                    
                    isConnected = true;
                    Console.WriteLine("✅ Connected to OpenClaw Gateway");
                    
                    // Start listening for messages
                    _ = ListenForMessages();
                    
                    callback(true);
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"❌ Authentication failed: {ex.Message}");
                    isConnected = false;
                    callback(false);
                }
                finally
                {
                    isAuthenticating = false;
                }
            });
        }
        
        public void SendFrame(EncryptedFrame encryptedFrame, Action<bool> callback)
        {
            if (!isConnected || webSocket == null)
            {
                callback(false);
                return;
            }
            
            Task.Run(async () =>
            {
                try
                {
                    // Create frame packet
                    var framePacket = new
                    {
                        type = "frame",
                        data = Convert.ToBase64String(encryptedFrame.Data),
                        timestamp = encryptedFrame.Timestamp,
                        sessionId = sessionToken
                    };
                    
                    string json = JsonSerializer.Serialize(framePacket);
                    byte[] buffer = Encoding.UTF8.GetBytes(json);
                    
                    using (var cts = new CancellationTokenSource(TimeSpan.FromSeconds(5)))
                    {
                        await webSocket.SendAsync(
                            new ArraySegment<byte>(buffer),
                            WebSocketMessageType.Text,
                            true,
                            cts.Token
                        );
                    }
                    
                    callback(true);
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"❌ Send error: {ex.Message}");
                    callback(false);
                }
            });
        }
        
        private async Task ListenForMessages()
        {
            try
            {
                byte[] buffer = new byte[1024 * 4];
                
                while (webSocket.State == WebSocketState.Open)
                {
                    var result = await webSocket.ReceiveAsync(
                        new ArraySegment<byte>(buffer),
                        CancellationToken.None
                    );
                    
                    if (result.MessageType == WebSocketMessageType.Text)
                    {
                        string message = Encoding.UTF8.GetString(
                            buffer,
                            0,
                            result.Count
                        );
                        
                        HandleMessage(message);
                    }
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"⚠️  WebSocket error: {ex.Message}");
                isConnected = false;
            }
        }
        
        private void HandleMessage(string messageJson)
        {
            try
            {
                using (JsonDocument doc = JsonDocument.Parse(messageJson))
                {
                    if (doc.RootElement.TryGetProperty("type", out var typeElement))
                    {
                        string messageType = typeElement.GetString();
                        
                        switch (messageType)
                        {
                            case "ack":
                                // Frame acknowledged
                                break;
                            case "pause":
                                // Pause streaming
                                Console.WriteLine("⏸️  Pause signal received");
                                break;
                            case "resume":
                                // Resume streaming
                                Console.WriteLine("▶️  Resume signal received");
                                break;
                            default:
                                Console.WriteLine($"📨 Received: {messageType}");
                                break;
                        }
                    }
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"⚠️  Message parsing error: {ex.Message}");
            }
        }
        
        public void Disconnect()
        {
            try
            {
                if (webSocket != null)
                {
                    webSocket.CloseAsync(
                        WebSocketCloseStatus.NormalClosure,
                        "Goodbye",
                        CancellationToken.None
                    ).Wait();
                    webSocket.Dispose();
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"⚠️  Disconnect error: {ex.Message}");
            }
            finally
            {
                isConnected = false;
            }
        }
    }
}
