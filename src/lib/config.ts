/**
 * Configuration and environment setup
 */

export interface Config {
  gatewayUrl: string;
  sessionToken?: string;
  enableEncryption: boolean;
  logLevel: "debug" | "info" | "warn" | "error";
}

let config: Config = {
  gatewayUrl: process.env.OPENCLAW_GATEWAY_URL || "http://localhost:3001",
  sessionToken: process.env.OPENCLAW_SESSION_TOKEN,
  enableEncryption: process.env.ENABLE_ENCRYPTION !== "false",
  logLevel: (process.env.LOG_LEVEL as any) || "info",
};

/**
 * Get current configuration
 */
export function getConfig(): Config {
  return config;
}

/**
 * Update configuration
 */
export function updateConfig(updates: Partial<Config>): void {
  config = { ...config, ...updates };
}

/**
 * Check if encryption is enabled
 */
export function isEncryptionEnabled(): boolean {
  return config.enableEncryption;
}

/**
 * Get gateway URL
 */
export function getGatewayUrl(): string {
  return config.gatewayUrl;
}

/**
 * Validate configuration
 */
export function validateConfig(): boolean {
  if (!config.gatewayUrl) {
    console.error("[Config] Gateway URL not set");
    return false;
  }
  return true;
}
