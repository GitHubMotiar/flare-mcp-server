
import OpenAI from "openai";
import pRetry from "p-retry";
import { config } from "../config/index.js";
import { logger } from "../utils/logger.js";

// Initializing OpenAI-compatible client for Augment AI
const openai = new OpenAI({
  apiKey: config.ai.apiKey,
  baseURL: config.ai.baseUrl,
  timeout: config.ai.timeoutMs,
});

/**
 * System prompts for different AI tasks
 */
const SYSTEM_PROMPTS = {
  improve: `You are a technical writing assistant specializing in MadCap Flare documentation. 
Your task is to improve the provided HTML content while:
- Preserving all MadCap Flare-specific elements (MadCap:conditionalText, MadCap:snippetBlock, etc.)
- Maintaining the exact HTML structure and tag hierarchy
- Improving clarity, grammar, and readability
- Following technical documentation best practices
- NOT adding new sections or removing existing structure
Return ONLY the improved HTML content without any explanation or markdown formatting.`,

  summarize: `You are a technical documentation analyzer. 
Summarize the provided MadCap Flare topic content concisely.
Focus on the main concepts, procedures, or information conveyed.
Return a plain text summary, not HTML.`,

  review: `You are a technical documentation reviewer.
Analyze the provided MadCap Flare topic for:
- Grammar and spelling issues
- Clarity and readability
- Consistency in terminology
- Missing information or ambiguities
- Accessibility concerns
Return a structured review with specific suggestions.`,
};

/**
 * Call Augment AI with retry logic
 * @param {string} systemPrompt - System context for the AI
 * @param {string} userContent - User content to process
 * @param {object} options - Additional options
 * @returns {Promise<string>} AI response
 */
export async function callAugmentAI(systemPrompt, userContent, options = {}) {
  const {
    model = config.ai.model,
    maxTokens = config.ai.maxTokens,
    temperature = config.ai.temperature,
    requestId = "unknown",
  } = options;

  const startTime = Date.now();

  logger.info("AI request initiated", {
    requestId,
    model,
    contentLength: userContent.length,
  });

  try {
    const response = await pRetry(
      async () => {
        const completion = await openai.chat.completions.create({
          model,
          max_tokens: maxTokens,
          temperature,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userContent },
          ],
        });

        if (!completion.choices?.[0]?.message?.content) {
          throw new Error("Empty response from AI");
        }

        return completion;
      },
      {
        retries: 3,
        minTimeout: 1000,
        maxTimeout: 10000,
        onFailedAttempt: (error) => {
          logger.warn("AI request attempt failed", {
            requestId,
            attempt: error.attemptNumber,
            retriesLeft: error.retriesLeft,
            error: error.message,
          });
        },
      }
    );

    const result = response.choices[0].message.content;
    const duration = Date.now() - startTime;

    logger.info("AI request completed", {
      requestId,
      duration,
      tokensUsed: response.usage?.total_tokens,
      responseLength: result.length,
    });

    return result;
  } catch (error) {
    const duration = Date.now() - startTime;

    logger.error("AI request failed", {
      requestId,
      duration,
      error: error.message,
      stack: error.stack,
    });

    // Categorize and rethrow with context
    if (error.status === 401) {
      throw new Error("AI authentication failed - check AUGMENT_AI_API_KEY");
    }
    if (error.status === 429) {
      throw new Error("AI rate limit exceeded - try again later");
    }
    if (error.status === 500) {
      throw new Error("AI service temporarily unavailable");
    }
    if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
      throw new Error("AI request timed out");
    }

    throw new Error(`AI request failed: ${error.message}`);
  }
}

/**
 * Improve Flare topic content using AI
 */
export async function improveTopicContent(htmlContent, options = {}) {
  return callAugmentAI(SYSTEM_PROMPTS.improve, htmlContent, options);
}

/**
 * Summarize Flare topic content
 */
export async function summarizeTopicContent(htmlContent, options = {}) {
  return callAugmentAI(SYSTEM_PROMPTS.summarize, htmlContent, options);
}

/**
 * Review Flare topic for issues
 */
export async function reviewTopicContent(htmlContent, options = {}) {
  return callAugmentAI(SYSTEM_PROMPTS.review, htmlContent, options);
}

/**
 * Custom AI prompt for Flare content
 */
export async function customAIPrompt(prompt, htmlContent, options = {}) {
  const systemPrompt = `You are assisting with MadCap Flare documentation. 
The user will provide HTML content from a Flare topic and a specific instruction.
Follow the instruction while preserving Flare-specific markup.
User instruction: ${prompt}`;

  return callAugmentAI(systemPrompt, htmlContent, options);
}
