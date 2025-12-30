
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

// Import modules (to be created)
import { config } from './src/config/index.js';
import { logger } from './src/utils/logger.js';
import { readTopic, updateFlareResourceSegment, resolveFlareResourcePath } from './src/services/flare-service.js';
import { registerAITools } from './src/tools/ai-tools.js';

// Initialize MCP Server
const server = new McpServer({ 
  name: "flare-mcp-server", 
  version: "1.0.0" 
});

// Register existing tools
server.registerTool(
  "get_topic",
  {
    description: "Get a topic from the Flare project",
    inputSchema: {
      topicPath: z.string().describe("e.g., Intro.htm")
    },
  },
  async ({ topicPath }) => {
    try {
      const { content, fullPath } = await readTopic(topicPath);
      return {
        content: [{ type: "text", text: content }],
        isError: false,
        meta: { fullPath }
      };
    } catch (error) {
      logger.error('get_topic failed', { topicPath, error: error.message });
      return {
        content: [{ type: "text", text: `Error: ${error.message}` }],
        isError: true
      };
    }
  }
);

server.registerTool(
  "update_topic",
  {
    description: "Update a topic in the Flare project",
    inputSchema: {
      topicPath: z.string().describe("e.g., Intro.htm"),
      oldSegment: z.string().describe("The old segment to replace"),
      newSegment: z.string().describe("The new segment to replace with")
    },
  },
  async ({ topicPath, oldSegment, newSegment }) => {
    try {
      const { fullPath } = await updateFlareResourceSegment('topic', topicPath, oldSegment, newSegment);
      logger.info('Topic updated', { topicPath, fullPath });
      return {
        content: [{ type: "text", text: "Topic updated successfully" }],
        isError: false,
        meta: { fullPath }
      };
    } catch (error) {
      logger.error('update_topic failed', { topicPath, error: error.message });
      return {
        content: [{ type: "text", text: `Error: ${error.message}` }],
        isError: true
      };
    }
  }
);

// Register AI-powered tools
registerAITools(server);

// Main entry point
async function main() {
  logger.info('Starting MCP server', { 
    version: '1.0.0',
    flareRoot: config.flare.projectRoot,
    aiModel: config.ai.model,
  });
  
  const transport = new StdioServerTransport();
  await server.connect(transport);
  
  logger.info('MCP server connected via STDIO');
}

// Debug CLI for testing
async function runDebugCli() {
  const [, , command, ...args] = process.argv;
  
  if (!command) {
    console.error('Usage: node index.js <command> [args]');
    console.error('Commands: get_topic, update_topic, ai_improve_topic, ai_summarize_topic');
    process.exit(1);
  }
  
  // Implement debug commands as needed
  console.log(`Debug mode: ${command}`, args);
}

// Entry point selection
async function runEntryPoint() {
  try {
    if (config.isDebug && process.argv[2]) {
      await runDebugCli();
    } else {
      await main();
    }
  } catch (error) {
    logger.error('Server startup failed', { error: error.message, stack: error.stack });
    console.error('Server error:', error);
    process.exit(1);
  }
}

runEntryPoint();