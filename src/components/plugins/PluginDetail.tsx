'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon, ZapIcon } from "@hugeicons/core-free-icons";
import type { SkillInfo } from './PluginCard';
import { useI18n } from "@/hooks/useI18n";

interface PluginDetailProps {
  plugin: SkillInfo;
  onClose: () => void;
}

export function PluginDetail({ plugin, onClose }: PluginDetailProps) {
  const { t } = useI18n();
  const isProject = plugin.source === 'project';
  const isPlugin = plugin.source === 'plugin';
  const displayName = isProject
    ? plugin.name.replace('project:', '')
    : plugin.name;

  const badgeLabel = isPlugin
    ? t("skills.source.label.plugin")
    : isProject
      ? t("skills.source.label.project")
      : t("skills.source.label.global");

  return (
    <div className="border rounded-lg p-4 bg-card">
      <div className="flex items-start justify-between mb-3">
        <div>
          <div className="flex items-center gap-2">
            <HugeiconsIcon icon={ZapIcon} className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-lg font-semibold">/{displayName}</h3>
            <Badge variant={isProject ? 'secondary' : 'outline'}>
              {badgeLabel}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            {plugin.description}
          </p>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose}>
          <HugeiconsIcon icon={Cancel01Icon} className="h-4 w-4" />
        </Button>
      </div>

      <Separator className="my-3" />

      <div className="space-y-3">
        <div>
          <p className="text-sm font-medium mb-1">{t("pluginDetail.source")}</p>
          <p className="text-xs text-muted-foreground font-mono break-all">
            {plugin.filePath}
          </p>
        </div>

        <div>
          <p className="text-sm font-medium mb-1">{t("pluginDetail.type")}</p>
          <p className="text-xs text-muted-foreground">
            {isProject ? t("pluginDetail.typeProject") : t("pluginDetail.typeUser")}
          </p>
        </div>

        <Separator />

        <div>
          <p className="text-sm font-medium mb-2">{t("pluginDetail.content")}</p>
          <div className="rounded-md bg-muted p-3 max-h-80 overflow-auto">
            <pre className="text-xs font-mono whitespace-pre-wrap break-words">
              {plugin.content}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
