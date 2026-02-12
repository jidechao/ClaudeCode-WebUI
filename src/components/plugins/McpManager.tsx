"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { HugeiconsIcon } from "@hugeicons/react";
import { PlusSignIcon, ListViewIcon, CodeIcon, Loading02Icon, GlobeIcon, FolderIcon } from "@hugeicons/core-free-icons";
import { McpServerList } from "@/components/plugins/McpServerList";
import { McpServerEditor } from "@/components/plugins/McpServerEditor";
import { ConfigEditor } from "@/components/plugins/ConfigEditor";
import { useI18n } from "@/hooks/useI18n";
import { usePanel } from "@/hooks/usePanel";
import type { MCPServer, MCPConfigSource, MCPServerConfigWithSource } from "@/types";

type SourceTab = "global" | "project";

interface McpConfigData {
  mcpServers: Record<string, MCPServer>;
  globalServers: Record<string, MCPServer>;
  localServers: Record<string, MCPServer>;
  localConfigPath: string | null;
}

export function McpManager() {
  const { t } = useI18n();
  const { workingDirectory } = usePanel();
  const [configData, setConfigData] = useState<McpConfigData>({
    mcpServers: {},
    globalServers: {},
    localServers: {},
    localConfigPath: null,
  });
  const [loading, setLoading] = useState(true);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingName, setEditingName] = useState<string | undefined>();
  const [editingServer, setEditingServer] = useState<MCPServer | undefined>();
  const [editingSource, setEditingSource] = useState<MCPConfigSource>("global");
  const [tab, setTab] = useState<"list" | "json">("list");
  const [sourceTab, setSourceTab] = useState<SourceTab>("global");
  const [error, setError] = useState<string | null>(null);

  const fetchServers = useCallback(async () => {
    try {
      setError(null);
      const params = new URLSearchParams();
      if (workingDirectory) {
        params.set("workingDirectory", workingDirectory);
      }
      const res = await fetch(`/api/plugins/mcp?${params.toString()}`);
      const data = await res.json();
      if (data.mcpServers) {
        setConfigData({
          mcpServers: data.mcpServers,
          globalServers: data.globalServers || {},
          localServers: data.localServers || {},
          localConfigPath: data.localConfigPath || null,
        });
      } else if (data.error) {
        setError(data.error);
      }
    } catch (err) {
      console.error("Failed to fetch MCP servers:", err);
      setError(t("mcpManager.errorConnect"));
    } finally {
      setLoading(false);
    }
  }, [t, workingDirectory]);

  useEffect(() => {
    fetchServers();
  }, [fetchServers]);

  // Get current servers based on source tab
  const currentServers = sourceTab === "global"
    ? configData.globalServers
    : configData.localServers;

  function handleEdit(name: string, server: MCPServerConfigWithSource) {
    setEditingName(name);
    setEditingServer(server);
    setEditingSource(server._source || "global");
    setEditorOpen(true);
  }

  function handleAdd() {
    setEditingName(undefined);
    setEditingServer(undefined);
    setEditingSource(sourceTab === "project" ? "local" : "global");
    setEditorOpen(true);
  }

  async function handleDelete(name: string) {
    const server = configData.mcpServers[name] as MCPServerConfigWithSource;
    const source = server?._source || sourceTab === "project" ? "local" : "global";

    try {
      const params = new URLSearchParams({ source });
      if (source === "local" && workingDirectory) {
        params.set("workingDirectory", workingDirectory);
      }
      const res = await fetch(`/api/plugins/mcp/${encodeURIComponent(name)}?${params.toString()}`, {
        method: "DELETE",
      });
      if (res.ok) {
        fetchServers();
      } else {
        const data = await res.json();
        console.error("Failed to delete MCP server:", data.error);
      }
    } catch (err) {
      console.error("Failed to delete MCP server:", err);
    }
  }

  async function handleSave(name: string, server: MCPServer, source: MCPConfigSource) {
    const body: Record<string, unknown> = { name, server, source };
    if (source === "local" && workingDirectory) {
      body.workingDirectory = workingDirectory;
    }

    if (editingName && editingName !== name) {
      // Renamed - need to delete old and add new
      await handleDelete(editingName);
    }

    try {
      const res = await fetch("/api/plugins/mcp", {
        method: editingName ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingName
          ? { mcpServers: { ...currentServers, [name]: server }, source, workingDirectory: source === "local" ? workingDirectory : undefined }
          : body
        ),
      });
      if (res.ok) {
        fetchServers();
      } else {
        const data = await res.json();
        console.error("Failed to save MCP server:", data.error);
      }
    } catch (err) {
      console.error("Failed to save MCP server:", err);
    }
  }

  async function handleJsonSave(jsonStr: string) {
    try {
      const parsed = JSON.parse(jsonStr);
      const source = sourceTab === "project" ? "local" : "global";
      await fetch("/api/plugins/mcp", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mcpServers: parsed,
          source,
          workingDirectory: source === "local" ? workingDirectory : undefined
        }),
      });
      fetchServers();
    } catch (err) {
      console.error("Failed to save MCP config:", err);
    }
  }

  const serverCount = Object.keys(currentServers).length;
  const canUseProjectTab = !!workingDirectory;

  return (
    <div className="h-full overflow-auto">
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-semibold" data-testid="mcp-manager-title">
              {t("mcpManager.title")}
            </h3>
            {serverCount > 0 && (
              <span className="text-sm text-muted-foreground">
                ({serverCount})
              </span>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-0.5" data-testid="mcp-manager-description">
            {t("mcpManager.description")}
          </p>
        </div>
        <Button size="sm" className="gap-1" onClick={handleAdd} data-testid="mcp-add-server">
          <HugeiconsIcon icon={PlusSignIcon} className="h-3.5 w-3.5" />
          {t("mcpManager.addServer")}
        </Button>
      </div>

      {error && (
        <div className="rounded-md bg-destructive/10 p-3 mb-4">
          <p className="text-sm text-destructive">{error}</p>
        </div>
      )}

      {/* Source Tab Switcher (Global / Project) */}
      <div className="flex items-center gap-2 mb-4">
        <div className="flex items-center border rounded-md p-0.5">
          <Button
            variant={sourceTab === "global" ? "default" : "ghost"}
            size="sm"
            className="gap-1.5 rounded-sm"
            onClick={() => setSourceTab("global")}
            data-testid="mcp-source-tab-global"
          >
            <HugeiconsIcon icon={GlobeIcon} className="h-3.5 w-3.5" />
            {t("mcpManager.tab.global")}
          </Button>
          <Button
            variant={sourceTab === "project" ? "default" : "ghost"}
            size="sm"
            className="gap-1.5 rounded-sm"
            onClick={() => setSourceTab("project")}
            data-testid="mcp-source-tab-project"
          >
            <HugeiconsIcon icon={FolderIcon} className="h-3.5 w-3.5" />
            {t("mcpManager.tab.project")}
          </Button>
        </div>
        <span className="text-xs text-muted-foreground">
          {sourceTab === "global"
            ? t("mcpManager.globalDescription")
            : canUseProjectTab
              ? t("mcpManager.projectDescription")
              : t("mcpManager.selectProjectFirst")}
        </span>
      </div>

      {/* Show project config path if available */}
      {sourceTab === "project" && configData.localConfigPath && (
        <div className="text-xs text-muted-foreground mb-3 font-mono">
          {configData.localConfigPath}
        </div>
      )}

      {/* Show project config path if available */}
      {sourceTab === "project" && configData.localConfigPath && (
        <div className="text-xs text-muted-foreground mb-3 font-mono">
          {configData.localConfigPath}
        </div>
      )}

      {/* Show message when no project selected */}
      {sourceTab === "project" && !canUseProjectTab && (
        <div className="text-sm text-muted-foreground mb-3 p-3 border rounded-md bg-muted/30">
          <p>{t("mcpManager.selectProjectFirst")}</p>
          <p className="text-xs mt-1">{t("mcpManager.selectProjectHint")}</p>
        </div>
      )}

      {/* Show create project config button if no config exists */}
      {sourceTab === "project" && canUseProjectTab && !configData.localConfigPath && (
        <div className="text-sm text-muted-foreground mb-3 p-3 border rounded-md bg-muted/30">
          <p>{t("mcpManager.noProjectConfig")}</p>
          <p className="text-xs mt-1">{t("mcpManager.createProjectConfigHint")}</p>
        </div>
      )}

      <Tabs value={tab} onValueChange={(v) => setTab(v as "list" | "json")}>
        <TabsList>
          <TabsTrigger value="list" className="gap-1.5" data-testid="mcp-tab-servers">
            <HugeiconsIcon icon={ListViewIcon} className="h-3.5 w-3.5" />
            {t("mcpManager.tab.servers")}
          </TabsTrigger>
          <TabsTrigger value="json" className="gap-1.5" data-testid="mcp-tab-json">
            <HugeiconsIcon icon={CodeIcon} className="h-3.5 w-3.5" />
            {t("mcpManager.tab.jsonConfig")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="list" className="mt-4">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-muted-foreground" data-testid="mcp-loading">
              <HugeiconsIcon icon={Loading02Icon} className="h-4 w-4 animate-spin" />
              <p className="text-sm">{t("mcpManager.loading")}</p>
            </div>
          ) : sourceTab === "project" && !canUseProjectTab ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <HugeiconsIcon icon={FolderIcon} className="h-10 w-10 mb-3 opacity-50" />
              <p className="text-sm">{t("mcpManager.selectProjectFirst")}</p>
            </div>
          ) : (
            <McpServerList
              servers={currentServers}
              source={sourceTab === "global" ? "global" : "local"}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          )}
        </TabsContent>

        <TabsContent value="json" className="mt-4">
          {sourceTab === "project" && !canUseProjectTab ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <HugeiconsIcon icon={FolderIcon} className="h-10 w-10 mb-3 opacity-50" />
              <p className="text-sm">{t("mcpManager.selectProjectFirst")}</p>
            </div>
          ) : (
            <ConfigEditor
              value={JSON.stringify(currentServers, null, 2)}
              onSave={handleJsonSave}
              label={t("mcpManager.configLabel")}
            />
          )}
        </TabsContent>
      </Tabs>

      <McpServerEditor
        open={editorOpen}
        onOpenChange={setEditorOpen}
        name={editingName}
        server={editingServer}
        source={editingSource}
        canChangeSource={!editingName}
        onSave={handleSave}
      />
    </div>
  );
}
