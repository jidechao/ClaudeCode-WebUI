import { NextRequest, NextResponse } from 'next/server';
import type {
  MCPServerConfig,
  MCPConfigResponse,
  ErrorResponse,
  SuccessResponse,
  MCPConfigSource,
} from '@/types';
import {
  readGlobalMcpServers,
  readProjectMcpServers,
  readLocalMcpServers,
  writeGlobalMcpServers,
  writeLocalMcpServers,
  getLocalConfigPath,
  localConfigExists,
  getMergedMcpServers,
} from '@/lib/mcp-config';

export async function GET(request: NextRequest): Promise<NextResponse<MCPConfigResponse | ErrorResponse>> {
  try {
    const { searchParams } = new URL(request.url);
    const workingDirectory = searchParams.get('workingDirectory') || undefined;

    // Read global servers from ~/.claude.json
    const globalServers = readGlobalMcpServers();

    // Read project-specific servers from ~/.claude.json
    let projectServers: Record<string, MCPServerConfig> | undefined;
    // Read local .mcp.json servers
    let localServers: Record<string, MCPServerConfig> | undefined;
    let localConfigPath: string | null = null;

    if (workingDirectory) {
      const project = readProjectMcpServers(workingDirectory);
      projectServers = project || undefined;

      const local = readLocalMcpServers(workingDirectory);
      localServers = local || undefined;
      localConfigPath = localConfigExists(workingDirectory) ? getLocalConfigPath(workingDirectory) : null;
    }

    // Merge servers: global < project-specific < local
    const mcpServers = getMergedMcpServers(workingDirectory);

    return NextResponse.json({
      mcpServers,
      globalServers,
      projectServers,
      localServers,
      localConfigPath,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to read MCP config' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest
): Promise<NextResponse<SuccessResponse | ErrorResponse>> {
  try {
    const body = await request.json();
    const { mcpServers, source, workingDirectory } = body as {
      mcpServers: Record<string, MCPServerConfig>;
      source?: MCPConfigSource;
      workingDirectory?: string;
    };

    // Default to global if source not specified
    const configSource = source || 'global';

    if (configSource === 'local' && workingDirectory) {
      writeLocalMcpServers(workingDirectory, mcpServers);
    } else {
      writeGlobalMcpServers(mcpServers);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update MCP config' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<SuccessResponse | ErrorResponse>> {
  try {
    const body = await request.json();
    const { name, server, source, workingDirectory } = body as {
      name: string;
      server: MCPServerConfig;
      source?: MCPConfigSource;
      workingDirectory?: string;
    };

    if (!name || !server || !server.command) {
      return NextResponse.json(
        { error: 'Name and server command are required' },
        { status: 400 }
      );
    }

    // Default to global if source not specified
    const configSource = source || 'global';

    if (configSource === 'local' && workingDirectory) {
      const localServers = readLocalMcpServers(workingDirectory) || {};
      if (localServers[name]) {
        return NextResponse.json(
          { error: `MCP server "${name}" already exists in project config` },
          { status: 409 }
        );
      }
      localServers[name] = server;
      writeLocalMcpServers(workingDirectory, localServers);
    } else {
      const globalServers = readGlobalMcpServers();
      if (globalServers[name]) {
        return NextResponse.json(
          { error: `MCP server "${name}" already exists in global config` },
          { status: 409 }
        );
      }
      globalServers[name] = server;
      writeGlobalMcpServers(globalServers);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to add MCP server' },
      { status: 500 }
    );
  }
}
