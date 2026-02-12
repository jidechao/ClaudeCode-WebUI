/**
 * MCP Configuration Utility Module
 *
 * Manages both global and local project-level MCP server configurations.
 * - Global (user-level) config: ~/.claude.json -> mcpServers
 * - Project-specific config: ~/.claude.json -> projects[<project-path>].mcpServers
 * - Local config file: <project-root>/.mcp.json (for ClaudeCode-WebUI specific config)
 *
 * Merge strategy: local .mcp.json > project-specific in ~/.claude.json > global in ~/.claude.json
 */

import fs from 'fs';
import path from 'path';
import os from 'os';
import type { MCPServerConfig, MCPConfigSource, MCPServerConfigWithSource } from '@/types';

/**
 * Get the path to the main Claude Code settings file (~/.claude.json)
 */
function getClaudeSettingsPath(): string {
  return path.join(os.homedir(), '.claude.json');
}

/**
 * Get the path to local project MCP config file (.mcp.json)
 */
export function getLocalConfigPath(workingDirectory: string): string {
  return path.join(workingDirectory, '.mcp.json');
}

/**
 * Read the main Claude Code settings file
 */
function readClaudeSettings(): Record<string, unknown> {
  const settingsPath = getClaudeSettingsPath();
  if (!fs.existsSync(settingsPath)) return {};
  try {
    return JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
  } catch {
    return {};
  }
}

/**
 * Write the main Claude Code settings file
 */
function writeClaudeSettings(settings: Record<string, unknown>): void {
  const settingsPath = getClaudeSettingsPath();
  fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2), 'utf-8');
}

/**
 * Read local project MCP config file (.mcp.json)
 */
function readLocalConfig(workingDirectory: string): Record<string, unknown> | null {
  const configPath = getLocalConfigPath(workingDirectory);
  if (!fs.existsSync(configPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(configPath, 'utf-8'));
  } catch {
    return null;
  }
}

/**
 * Write local project MCP config file (.mcp.json)
 */
function writeLocalConfig(workingDirectory: string, config: Record<string, unknown>): void {
  const configPath = getLocalConfigPath(workingDirectory);
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf-8');
}

/**
 * Normalize path for comparison (handle different separators)
 */
function normalizeProjectPath(projectPath: string): string {
  return projectPath.replace(/\\/g, '/');
}

/**
 * Read global (user-level) MCP servers from ~/.claude.json
 */
export function readGlobalMcpServers(): Record<string, MCPServerConfig> {
  const settings = readClaudeSettings();
  return (settings.mcpServers || {}) as Record<string, MCPServerConfig>;
}

/**
 * Read project-specific MCP servers from ~/.claude.json
 * These are stored under projects[<project-path>].mcpServers
 */
export function readProjectMcpServers(workingDirectory: string): Record<string, MCPServerConfig> | null {
  if (!workingDirectory) return null;

  const settings = readClaudeSettings();
  const projects = settings.projects as Record<string, { mcpServers?: Record<string, MCPServerConfig> }> | undefined;
  if (!projects) return null;

  // Normalize the working directory path for comparison
  const normalizedPath = normalizeProjectPath(workingDirectory);

  // Find matching project (try both normalized and original paths)
  for (const [projectPath, projectConfig] of Object.entries(projects)) {
    if (normalizeProjectPath(projectPath) === normalizedPath) {
      return projectConfig.mcpServers || null;
    }
  }

  return null;
}

/**
 * Read local .mcp.json MCP servers (ClaudeCode-WebUI specific)
 */
export function readLocalMcpServers(workingDirectory: string): Record<string, MCPServerConfig> | null {
  if (!workingDirectory) return null;
  const config = readLocalConfig(workingDirectory);
  if (!config) return null;
  return (config.mcpServers || {}) as Record<string, MCPServerConfig>;
}

/**
 * Write global (user-level) MCP servers to ~/.claude.json
 */
export function writeGlobalMcpServers(servers: Record<string, MCPServerConfig>): void {
  const settings = readClaudeSettings();
  settings.mcpServers = servers;
  writeClaudeSettings(settings);
}

/**
 * Write project-specific MCP servers to ~/.claude.json
 */
export function writeProjectMcpServers(workingDirectory: string, servers: Record<string, MCPServerConfig>): void {
  const settings = readClaudeSettings();
  if (!settings.projects) {
    settings.projects = {};
  }

  const projects = settings.projects as Record<string, Record<string, unknown>>;
  const normalizedPath = normalizeProjectPath(workingDirectory);

  // Find existing project entry or create new one
  let foundPath = workingDirectory;
  for (const projectPath of Object.keys(projects)) {
    if (normalizeProjectPath(projectPath) === normalizedPath) {
      foundPath = projectPath;
      break;
    }
  }

  if (!projects[foundPath]) {
    projects[foundPath] = {};
  }
  projects[foundPath].mcpServers = servers;

  writeClaudeSettings(settings);
}

/**
 * Write local .mcp.json MCP servers (ClaudeCode-WebUI specific)
 */
export function writeLocalMcpServers(workingDirectory: string, servers: Record<string, MCPServerConfig>): void {
  const config = readLocalConfig(workingDirectory) || {};
  config.mcpServers = servers;
  writeLocalConfig(workingDirectory, config);
}

/**
 * Get merged MCP servers (global + project-specific + local .mcp.json)
 * Priority: local .mcp.json > project-specific in ~/.claude.json > global in ~/.claude.json
 */
export function getMergedMcpServers(workingDirectory?: string): Record<string, MCPServerConfig> {
  // Start with global servers
  const globalServers = readGlobalMcpServers();
  const result = { ...globalServers };

  if (workingDirectory) {
    // Merge project-specific servers from ~/.claude.json
    const projectServers = readProjectMcpServers(workingDirectory);
    if (projectServers) {
      Object.assign(result, projectServers);
    }

    // Merge local .mcp.json servers (highest priority)
    const localServers = readLocalMcpServers(workingDirectory);
    if (localServers) {
      Object.assign(result, localServers);
    }
  }

  return result;
}

/**
 * Get MCP servers with source information for UI display
 */
export function getMcpServersWithSource(
  workingDirectory?: string
): Record<string, MCPServerConfigWithSource> {
  const result: Record<string, MCPServerConfigWithSource> = {};

  // Add global servers first (lowest priority)
  const globalServers = readGlobalMcpServers();
  for (const [name, config] of Object.entries(globalServers)) {
    result[name] = {
      ...config,
      _source: 'global' as MCPConfigSource,
    };
  }

  if (workingDirectory) {
    // Add/override with project-specific servers
    const projectServers = readProjectMcpServers(workingDirectory);
    if (projectServers) {
      for (const [name, config] of Object.entries(projectServers)) {
        result[name] = {
          ...config,
          _source: 'global' as MCPConfigSource, // Still considered "global" in UI context
        };
      }
    }

    // Add/override with local .mcp.json servers (highest priority)
    const localServers = readLocalMcpServers(workingDirectory);
    if (localServers) {
      for (const [name, config] of Object.entries(localServers)) {
        result[name] = {
          ...config,
          _source: 'local' as MCPConfigSource,
        };
      }
    }
  }

  return result;
}

/**
 * Check if local config file exists for a project
 */
export function localConfigExists(workingDirectory: string): boolean {
  if (!workingDirectory) return false;
  return fs.existsSync(getLocalConfigPath(workingDirectory));
}

/**
 * Delete a server from the appropriate configuration based on source
 */
export function deleteMcpServer(name: string, source: MCPConfigSource, workingDirectory?: string): boolean {
  if (source === 'local' && workingDirectory) {
    const localServers = readLocalMcpServers(workingDirectory);
    if (localServers && name in localServers) {
      delete localServers[name];
      writeLocalMcpServers(workingDirectory, localServers);
      return true;
    }
  } else {
    const globalServers = readGlobalMcpServers();
    if (name in globalServers) {
      delete globalServers[name];
      writeGlobalMcpServers(globalServers);
      return true;
    }
  }
  return false;
}

/**
 * Add or update a server in the appropriate configuration based on source
 */
export function saveMcpServer(
  name: string,
  config: MCPServerConfig,
  source: MCPConfigSource,
  workingDirectory?: string
): void {
  if (source === 'local' && workingDirectory) {
    const localServers = readLocalMcpServers(workingDirectory) || {};
    localServers[name] = config;
    writeLocalMcpServers(workingDirectory, localServers);
  } else {
    const globalServers = readGlobalMcpServers();
    globalServers[name] = config;
    writeGlobalMcpServers(globalServers);
  }
}
