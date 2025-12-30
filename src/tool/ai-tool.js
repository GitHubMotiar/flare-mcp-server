
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { readTopic, writeFlareResource } from '../services/flare-service.js';
import { 
  improveTopicContent, 
  summarizeTopicContent, 
  reviewTopicContent,
  customAIPrompt 
} from '../services/ai-service.js';
import { logger } from '../utils/logger.js';

/**
 * Register AI-powered tools with the MCP server
 */
export function registerAITools(server) {
  
  // Tool: AI-improve a topic
  server.registerTool(
    "ai_improve_topic",
    {
      description: "Use AI to improve the writing quality of a Flare topic while preserving structure",
      inputSchema: {
        topicPath: z.string().describe("Relative path to topic, e.g., 'Intro.htm'"),
        dryRun: z.boolean().optional().describe("If true, returns improved content without saving"),
      },
    },
    async ({ topicPath, dryRun = false }) => {
      const requestId = uuidv4();
      logger.info('ai_improve_topic called', { requestId, topicPath, dryRun });
      
      try {
        // Read current topic
        const { content: originalContent, fullPath } = await readTopic(topicPath);
        
        // Call AI to improve
        const improvedContent = await improveTopicContent(originalContent, { requestId });
        
        // Save if not dry run
        if (!dryRun) {
          await writeFlareResource('topic', topicPath, improvedContent);
        }
        
        return {
          content: [{ 
            type: "text", 
            text: dryRun 
              ? `Preview of improved content:\n\n${improvedContent}`
              : `Topic improved and saved successfully`
          }],
          isError: false,
          meta: { 
            fullPath, 
            requestId,
            dryRun,
            originalLength: originalContent.length,
            improvedLength: improvedContent.length,
          }
        };
      } catch (error) {
        logger.error('ai_improve_topic failed', { requestId, error: error.message });
        return {
          content: [{ type: "text", text: `Error: ${error.message}` }],
          isError: true,
          meta: { requestId }
        };
      }
    }
  );

  // Tool: AI-summarize a topic
  server.registerTool(
    "ai_summarize_topic",
    {
      description: "Use AI to generate a summary of a Flare topic",
      inputSchema: {
        topicPath: z.string().describe("Relative path to topic, e.g., 'Intro.htm'"),
      },
    },
    async ({ topicPath }) => {
      const requestId = uuidv4();
      logger.info('ai_summarize_topic called', { requestId, topicPath });
      
      try {
        const { content, fullPath } = await readTopic(topicPath);
        const summary = await summarizeTopicContent(content, { requestId });
        
        return {
          content: [{ type: "text", text: summary }],
          isError: false,
          meta: { fullPath, requestId }
        };
      } catch (error) {
        logger.error('ai_summarize_topic failed', { requestId, error: error.message });
        return {
          content: [{ type: "text", text: `Error: ${error.message}` }],
          isError: true,
          meta: { requestId }
        };
      }
    }
  );

  // Tool: AI-review a topic
  server.registerTool(
    "ai_review_topic",
    {
      description: "Use AI to review a Flare topic and provide suggestions",
      inputSchema: {
        topicPath: z.string().describe("Relative path to topic, e.g., 'Intro.htm'"),
      },
    },
    async ({ topicPath }) => {
      const requestId = uuidv4();
      logger.info('ai_review_topic called', { requestId, topicPath });
      
      try {
        const { content, fullPath } = await readTopic(topicPath);
        const review = await reviewTopicContent(content, { requestId });
        
        return {
          content: [{ type: "text", text: review }],
          isError: false,
          meta: { fullPath, requestId }
        };
      } catch (error) {
        logger.error('ai_review_topic failed', { requestId, error: error.message });
        return {
          content: [{ type: "text", text: `Error: ${error.message}` }],
          isError: true,
          meta: { requestId }
        };
      }
    }
  );

  // Tool: Custom AI prompt
  server.registerTool(
    "ai_custom_prompt",
    {
      description: "Execute a custom AI prompt on a Flare topic",
      inputSchema: {
        topicPath: z.string().describe("Relative path to topic"),
        prompt: z.string().describe("Custom instruction for the AI"),
        applyChanges: z.boolean().optional().describe("If true, saves the AI response as the new content"),
      },
    },
    async ({ topicPath, prompt, applyChanges = false }) => {
      const requestId = uuidv4();
      logger.info('ai_custom_prompt called', { requestId, topicPath, prompt: prompt.slice(0, 100) });
      
      try {
        const { content, fullPath } = await readTopic(topicPath);
        const result = await customAIPrompt(prompt, content, { requestId });
        
        if (applyChanges) {
          await writeFlareResource('topic', topicPath, result);
        }
        
        return {
          content: [{ type: "text", text: result }],
          isError: false,
          meta: { fullPath, requestId, applied: applyChanges }
        };
      } catch (error) {
        logger.error('ai_custom_prompt failed', { requestId, error: error.message });
        return {
          content: [{ type: "text", text: `Error: ${error.message}` }],
          isError: true,
          meta: { requestId }
        };
      }
    }
  );
}