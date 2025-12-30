// src/config/index.js
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Required environment variable ${name} is not set`);
  }
  return value;
}

function optionalEnv(name, defaultValue) {
  return process.env[name] || defaultValue;
}

export const config = {
  // Flare
  flare: {
    projectRoot: requireEnv('FLARE_PROJECT_ROOT'),
  },
  
  // AI
  ai: {
    apiKey: requireEnv('AUGMENT_AI_API_KEY'),
    baseUrl: optionalEnv('AUGMENT_AI_BASE_URL', 'https://api.openai.com/v1'),
    model: optionalEnv('AUGMENT_AI_MODEL', 'gpt-4o'),
    maxTokens: parseInt(optionalEnv('AUGMENT_AI_MAX_TOKENS', '4096'), 10),
    temperature: parseFloat(optionalEnv('AUGMENT_AI_TEMPERATURE', '0.3')),
    timeoutMs: parseInt(optionalEnv('AI_REQUEST_TIMEOUT_MS', '30000'), 10),
  },
  
  // Server
  server: {
    port: parseInt(optionalEnv('MCP_SERVER_PORT', '3000'), 10),
    host: optionalEnv('MCP_SERVER_HOST', '127.0.0.1'),
    apiKey: optionalEnv('MCP_API_KEY', ''),
  },
  
  // Rate Limiting
  rateLimit: {
    windowMs: parseInt(optionalEnv('RATE_LIMIT_WINDOW_MS', '60000'), 10),
    maxRequests: parseInt(optionalEnv('RATE_LIMIT_MAX_REQUESTS', '100'), 10),
  },
  
  // Logging
  logging: {
    level: optionalEnv('LOG_LEVEL', 'info'),
    filePath: optionalEnv('LOG_FILE_PATH', './logs/mcp-server.log'),
  },
  
  // Environment
  env: optionalEnv('NODE_ENV', 'development'),
  isDebug: optionalEnv('FLARE_MCP_DEBUG', '0') === '1',
};