import { NextRequest, NextResponse } from 'next/server';
import type { ErrorResponse, SuccessResponse, MCPConfigSource } from '@/types';
import {
  readGlobalMcpServers,
  readLocalMcpServers,
  writeGlobalMcpServers,
  writeLocalMcpServers,
} from '@/lib/mcp-config';

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ name: string }> }
): Promise<NextResponse<SuccessResponse | ErrorResponse>> {
  try {
    const { name } = await params;
    const serverName = decodeURIComponent(name);

    // Get source and workingDirectory from query params
    const { searchParams } = new URL(request.url);
    const source = (searchParams.get('source') || 'global') as MCPConfigSource;
    const workingDirectory = searchParams.get('workingDirectory') || undefined;

    if (source === 'local' && workingDirectory) {
      const localServers = readLocalMcpServers(workingDirectory);
      if (!localServers || !localServers[serverName]) {
        return NextResponse.json(
          { error: `MCP server "${serverName}" not found in project config` },
          { status: 404 }
        );
      }
      delete localServers[serverName];
      writeLocalMcpServers(workingDirectory, localServers);
    } else {
      const globalServers = readGlobalMcpServers();
      if (!globalServers[serverName]) {
        return NextResponse.json(
          { error: `MCP server "${serverName}" not found in global config` },
          { status: 404 }
        );
      }
      delete globalServers[serverName];
      writeGlobalMcpServers(globalServers);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to delete MCP server' },
      { status: 500 }
    );
  }
}
