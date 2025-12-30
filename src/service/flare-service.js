// src/services/flare-service.js
import fs from "node:fs/promises";
import path from "node:path";
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';

const FLARE_RESOURCE_PATHS = {
  topic: ["Content", "Topics"],
  toc: ["Project", "TOCs"],
  stylesheet: ["Content", "Resources", "Stylesheets"],
  image: ["Content", "Resources", "Images"],
  snippet: ["Content", "Resources", "Snippets"],
  target: ["Project", "Targets"],
};

/**
 * Resolve full path for a Flare resource
 */
export function resolveFlareResourcePath(resourceType, relativePath) {
  const resourcePathSegments = FLARE_RESOURCE_PATHS[resourceType];
  if (!resourcePathSegments) {
    throw new Error(`Unknown resource type: ${resourceType}`);
  }
  
  // Security: Prevent directory traversal
  const normalizedPath = path.normalize(relativePath);
  if (normalizedPath.includes('..') || path.isAbsolute(normalizedPath)) {
    throw new Error('Invalid path: directory traversal not allowed');
  }
  
  return path.resolve(
    config.flare.projectRoot,
    ...resourcePathSegments,
    normalizedPath
  );
}

/**
 * Read a Flare resource file
 */
export async function readFlareResource(resourceType, relativePath, encoding = 'utf8') {
  const fullPath = resolveFlareResourcePath(resourceType, relativePath);
  
  logger.debug('Reading Flare resource', { resourceType, relativePath, fullPath });
  
  try {
    const content = await fs.readFile(fullPath, encoding);
    return { content, fullPath };
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error(`Resource not found: ${relativePath}`);
    }
    throw error;
  }
}

/**
 * Write a Flare resource file with backup
 */
export async function writeFlareResource(resourceType, relativePath, content, options = {}) {
  const { createBackup = true } = options;
  const fullPath = resolveFlareResourcePath(resourceType, relativePath);
  
  logger.info('Writing Flare resource', { resourceType, relativePath, fullPath });
  
  // Create backup if file exists
  if (createBackup) {
    try {
      const exists = await fs.access(fullPath).then(() => true).catch(() => false);
      if (exists) {
        const backupPath = `${fullPath}.backup.${Date.now()}`;
        await fs.copyFile(fullPath, backupPath);
        logger.debug('Created backup', { backupPath });
      }
    } catch (error) {
      logger.warn('Could not create backup', { error: error.message });
    }
  }
  
  await fs.writeFile(fullPath, content, 'utf8');
  return { fullPath };
}

/**
 * Update a segment within a Flare resource
 */
export async function updateFlareResourceSegment(resourceType, relativePath, oldSegment, newSegment) {
  const { content, fullPath } = await readFlareResource(resourceType, relativePath);
  
  if (!oldSegment || !content.includes(oldSegment)) {
    throw new Error('Old segment not found in file');
  }
  
  const updated = content.replace(oldSegment, newSegment);
  await writeFlareResource(resourceType, relativePath, updated);
  
  return { fullPath, content: updated };
}

// Convenience methods
export const readTopic = (relativePath) => readFlareResource('topic', relativePath);
export const readTOC = (relativePath) => readFlareResource('toc', relativePath);
export const readStylesheet = (relativePath) => readFlareResource('stylesheet', relativePath);