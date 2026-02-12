import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import os from "os";
import crypto from "crypto";

function getGlobalCommandsDir(): string {
  return path.join(os.homedir(), ".claude", "commands");
}

function getProjectCommandsDir(): string {
  return path.join(process.cwd(), ".claude", "commands");
}

function getPluginCommandsDirs(): string[] {
  const dirs: string[] = [];
  const marketplacesDir = path.join(
    os.homedir(),
    ".claude",
    "plugins",
    "marketplaces"
  );
  if (!fs.existsSync(marketplacesDir)) return dirs;

  try {
    const marketplaces = fs.readdirSync(marketplacesDir);
    for (const marketplace of marketplaces) {
      const pluginsDir = path.join(marketplacesDir, marketplace, "plugins");
      if (!fs.existsSync(pluginsDir)) continue;
      const plugins = fs.readdirSync(pluginsDir);
      for (const plugin of plugins) {
        const commandsDir = path.join(pluginsDir, plugin, "commands");
        if (fs.existsSync(commandsDir)) {
          dirs.push(commandsDir);
        }
      }
    }
  } catch {
    // ignore
  }
  return dirs;
}

function getInstalledSkillsDir(): string {
  return path.join(os.homedir(), ".agents", "skills");
}

function getClaudeSkillsDir(): string {
  return path.join(os.homedir(), ".claude", "skills");
}

type InstalledSource = "agents" | "claude";
type SkillSource = "global" | "project" | "plugin" | "installed";
type SkillMatch = {
  filePath: string;
  source: SkillSource;
  installedSource?: InstalledSource;
};

function parseSkillSource(
  source: string | null
): SkillSource | undefined {
  if (
    source === "global" ||
    source === "project" ||
    source === "plugin" ||
    source === "installed"
  ) {
    return source;
  }
  return undefined;
}

function isPathWithinBase(filePath: string, baseDir: string): boolean {
  const relative = path.relative(path.resolve(baseDir), path.resolve(filePath));
  return (
    relative === "" ||
    (!relative.startsWith("..") && !path.isAbsolute(relative))
  );
}

function resolveCommandSkillPath(baseDir: string, name: string): string | null {
  const candidates = [name, name.replace(/:/g, path.sep)];
  for (const candidate of candidates) {
    const filePath = path.resolve(baseDir, `${candidate}.md`);
    if (!isPathWithinBase(filePath, baseDir)) continue;
    if (fs.existsSync(filePath)) return filePath;
  }
  return null;
}

function getAllPluginCommandRoots(): string[] {
  return getPluginCommandsDirs().map((dir) => path.resolve(dir));
}

function inferSkillSourceByPath(filePath: string): SkillMatch | null {
  const resolved = path.resolve(filePath);
  const projectDir = path.resolve(getProjectCommandsDir());
  const globalDir = path.resolve(getGlobalCommandsDir());
  const pluginDirs = getAllPluginCommandRoots();
  const agentsDir = path.resolve(getInstalledSkillsDir());
  const claudeDir = path.resolve(getClaudeSkillsDir());

  if (isPathWithinBase(resolved, projectDir)) {
    return { filePath: resolved, source: "project" };
  }
  if (isPathWithinBase(resolved, globalDir)) {
    return { filePath: resolved, source: "global" };
  }
  if (pluginDirs.some((dir) => isPathWithinBase(resolved, dir))) {
    return { filePath: resolved, source: "plugin" };
  }
  if (isPathWithinBase(resolved, agentsDir)) {
    return {
      filePath: resolved,
      source: "installed",
      installedSource: "agents",
    };
  }
  if (isPathWithinBase(resolved, claudeDir)) {
    return {
      filePath: resolved,
      source: "installed",
      installedSource: "claude",
    };
  }
  return null;
}

function findSkillFileByPath(
  filePath: string,
  options?: { source?: SkillSource; installedSource?: InstalledSource }
): SkillMatch | null {
  const inferred = inferSkillSourceByPath(filePath);
  if (!inferred) return null;
  if (!fs.existsSync(inferred.filePath)) return null;
  if (
    inferred.source === "installed" &&
    path.basename(inferred.filePath).toLowerCase() !== "skill.md"
  ) {
    return null;
  }
  if (
    inferred.source !== "installed" &&
    path.extname(inferred.filePath).toLowerCase() !== ".md"
  ) {
    return null;
  }

  if (options?.source && inferred.source !== options.source) {
    return null;
  }
  if (
    inferred.source === "installed" &&
    options?.installedSource &&
    inferred.installedSource !== options.installedSource
  ) {
    return null;
  }

  return inferred;
}

function computeContentHash(content: string): string {
  return crypto.createHash("sha1").update(content, "utf8").digest("hex");
}

/**
 * Parse YAML front matter from SKILL.md content.
 * Extracts `name` and `description` fields from the --- delimited block.
 */
function parseSkillFrontMatter(content: string): { name?: string; description?: string } {
  const fmMatch = content.match(/^---\r?\n([\s\S]+?)\r?\n---/);
  if (!fmMatch) return {};

  const frontMatter = fmMatch[1];
  const lines = frontMatter.split(/\r?\n/);
  const result: { name?: string; description?: string } = {};

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    const nameMatch = line.match(/^name:\s*(.+)/);
    if (nameMatch) {
      result.name = nameMatch[1].trim();
      continue;
    }

    if (/^description:\s*\|/.test(line)) {
      const descLines: string[] = [];
      for (let j = i + 1; j < lines.length; j++) {
        if (/^\s+/.test(lines[j])) {
          descLines.push(lines[j].trim());
        } else {
          break;
        }
      }
      if (descLines.length > 0) {
        result.description = descLines.filter(Boolean).join(" ");
      }
      continue;
    }

    const descMatch = line.match(/^description:\s+(.+)/);
    if (descMatch) {
      result.description = descMatch[1].trim();
    }
  }
  return result;
}

function countInstalledSkills(dir: string): number {
  if (!fs.existsSync(dir)) return 0;
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    let count = 0;
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
      const skillMdPath = path.join(dir, entry.name, "SKILL.md");
      if (fs.existsSync(skillMdPath)) count += 1;
    }
    return count;
  } catch {
    return 0;
  }
}

function getPreferredInstalledSource(): InstalledSource {
  const agentsCount = countInstalledSkills(getInstalledSkillsDir());
  const claudeCount = countInstalledSkills(getClaudeSkillsDir());
  return agentsCount === claudeCount
    ? "claude"
    : agentsCount > claudeCount
      ? "agents"
      : "claude";
}

type InstalledMatch = {
  filePath: string;
  installedSource: InstalledSource;
  contentHash: string;
};

function findInstalledSkillMatches(
  name: string,
  installedSource?: InstalledSource
): InstalledMatch[] {
  const matches: InstalledMatch[] = [];
  const dirs: Array<{ dir: string; source: InstalledSource }> = [];
  if (!installedSource || installedSource === "agents") {
    dirs.push({ dir: getInstalledSkillsDir(), source: "agents" });
  }
  if (!installedSource || installedSource === "claude") {
    dirs.push({ dir: getClaudeSkillsDir(), source: "claude" });
  }

  for (const { dir, source } of dirs) {
    if (!fs.existsSync(dir)) continue;
    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
        const skillMdPath = path.join(dir, entry.name, "SKILL.md");
        if (!fs.existsSync(skillMdPath)) continue;
        const content = fs.readFileSync(skillMdPath, "utf-8");
        const meta = parseSkillFrontMatter(content);
        const skillName = meta.name || entry.name;
        if (skillName !== name) continue;
        matches.push({
          filePath: skillMdPath,
          installedSource: source,
          contentHash: computeContentHash(content),
        });
      }
    } catch {
      // ignore read errors
    }
  }

  return matches;
}

function findSkillFile(
  name: string,
  options?: {
    installedSource?: InstalledSource;
    installedOnly?: boolean;
    source?: SkillSource;
    filePath?: string;
  }
):
  | SkillMatch
  | { conflict: true; sources: InstalledSource[] }
  | null {
  const installedSource = options?.installedSource;
  const sourceFilter = options?.source;

  if (options?.filePath) {
    const matchedByPath = findSkillFileByPath(options.filePath, {
      source: sourceFilter,
      installedSource,
    });
    if (matchedByPath) {
      return matchedByPath;
    }
  }

  const shouldSearchCommands =
    !options?.installedOnly && sourceFilter !== "installed";

  if (shouldSearchCommands) {
    const commandSearchOrder: Array<"project" | "global" | "plugin"> =
      sourceFilter === "project"
        ? ["project"]
        : sourceFilter === "global"
          ? ["global"]
          : sourceFilter === "plugin"
            ? ["plugin"]
            : ["project", "global", "plugin"];

    for (const commandSource of commandSearchOrder) {
      if (commandSource === "project") {
        const projectPath = resolveCommandSkillPath(getProjectCommandsDir(), name);
        if (projectPath) {
          return { filePath: projectPath, source: "project" };
        }
        continue;
      }

      if (commandSource === "global") {
        const globalPath = resolveCommandSkillPath(getGlobalCommandsDir(), name);
        if (globalPath) {
          return { filePath: globalPath, source: "global" };
        }
        continue;
      }

      for (const pluginDir of getPluginCommandsDirs()) {
        const pluginPath = resolveCommandSkillPath(pluginDir, name);
        if (pluginPath) {
          return { filePath: pluginPath, source: "plugin" };
        }
      }
    }
  }

  const shouldSearchInstalled = options?.installedOnly || sourceFilter === "installed" || !sourceFilter;
  if (!shouldSearchInstalled) {
    return null;
  }

  const installedMatches = findInstalledSkillMatches(name, installedSource);
  if (installedMatches.length === 1) {
    const match = installedMatches[0];
    return {
      filePath: match.filePath,
      source: "installed",
      installedSource: match.installedSource,
    };
  }

  if (installedMatches.length > 1) {
    const uniqueHashes = new Set(installedMatches.map((m) => m.contentHash));
    if (uniqueHashes.size === 1) {
      const preferred = getPreferredInstalledSource();
      const preferredMatch =
        installedMatches.find((m) => m.installedSource === preferred) ||
        installedMatches[0];
      return {
        filePath: preferredMatch.filePath,
        source: "installed",
        installedSource: preferredMatch.installedSource,
      };
    }

    return {
      conflict: true,
      sources: Array.from(
        new Set(installedMatches.map((m) => m.installedSource))
      ),
    };
  }

  return null;
}

type LookupParams = {
  installedSource?: InstalledSource;
  source?: SkillSource;
  filePath?: string;
  installedOnly?: boolean;
};

function parseLookupParams(url: URL): LookupParams | NextResponse {
  const rawSource = url.searchParams.get("source");
  const rawInstalledSource = url.searchParams.get("installedSource");
  const rawSkillSource = url.searchParams.get("skillSource");
  const filePath = url.searchParams.get("filePath") || undefined;

  const sourceCandidate = rawInstalledSource ?? rawSource;
  const installedSource =
    sourceCandidate === "agents" || sourceCandidate === "claude"
      ? (sourceCandidate as InstalledSource)
      : undefined;

  const skillSourceRaw =
    rawSkillSource || (rawSource && !installedSource ? rawSource : null);
  const source = parseSkillSource(skillSourceRaw);

  if (rawInstalledSource && !installedSource) {
    return NextResponse.json(
      { error: "Invalid installedSource; expected 'agents' or 'claude'" },
      { status: 400 }
    );
  }

  if (
    rawSource &&
    !installedSource &&
    !parseSkillSource(rawSource)
  ) {
    return NextResponse.json(
      { error: "Invalid source; expected 'agents', 'claude', or a valid skill source" },
      { status: 400 }
    );
  }

  if (rawSkillSource && !source) {
    return NextResponse.json(
      { error: "Invalid skillSource; expected 'global', 'project', 'plugin', or 'installed'" },
      { status: 400 }
    );
  }

  return {
    installedSource,
    source,
    filePath,
    installedOnly:
      Boolean(installedSource) && (!source || source === "installed"),
  };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ name: string }> }
) {
  try {
    const { name } = await params;
    const lookup = parseLookupParams(new URL(_request.url));
    if (lookup instanceof NextResponse) {
      return lookup;
    }

    const found = findSkillFile(name, lookup);
    if (found && "conflict" in found) {
      return NextResponse.json(
        { error: "Multiple skills with different content", sources: found.sources },
        { status: 409 }
      );
    }
    if (!found) {
      return NextResponse.json({ error: "Skill not found" }, { status: 404 });
    }

    const content = fs.readFileSync(found.filePath, "utf-8");
    const firstLine = content.split("\n")[0]?.trim() || "";
    const description = firstLine.startsWith("#")
      ? firstLine.replace(/^#+\s*/, "")
      : firstLine || `Skill: /${name}`;

    return NextResponse.json({
      skill: {
        name,
        description,
        content,
        source: found.source,
        installedSource: found.installedSource,
        filePath: found.filePath,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to read skill" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ name: string }> }
) {
  try {
    const { name } = await params;
    const body = await request.json();
    const { content } = body as { content: string };

    const lookup = parseLookupParams(new URL(request.url));
    if (lookup instanceof NextResponse) {
      return lookup;
    }

    const found = findSkillFile(name, lookup);
    if (found && "conflict" in found) {
      return NextResponse.json(
        { error: "Multiple skills with different content", sources: found.sources },
        { status: 409 }
      );
    }
    if (!found) {
      return NextResponse.json({ error: "Skill not found" }, { status: 404 });
    }

    fs.writeFileSync(found.filePath, content ?? "", "utf-8");

    const firstLine = (content ?? "").split("\n")[0]?.trim() || "";
    const description = firstLine.startsWith("#")
      ? firstLine.replace(/^#+\s*/, "")
      : firstLine || `Skill: /${name}`;

    return NextResponse.json({
      skill: {
        name,
        description,
        content: content ?? "",
        source: found.source,
        installedSource: found.installedSource,
        filePath: found.filePath,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update skill" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ name: string }> }
) {
  try {
    const { name } = await params;
    const lookup = parseLookupParams(new URL(_request.url));
    if (lookup instanceof NextResponse) {
      return lookup;
    }

    const found = findSkillFile(name, lookup);
    if (found && "conflict" in found) {
      return NextResponse.json(
        { error: "Multiple skills with different content", sources: found.sources },
        { status: 409 }
      );
    }
    if (!found) {
      return NextResponse.json({ error: "Skill not found" }, { status: 404 });
    }

    fs.unlinkSync(found.filePath);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to delete skill" },
      { status: 500 }
    );
  }
}
