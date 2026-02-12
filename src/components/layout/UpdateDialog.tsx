"use client";

import ReactMarkdown from "react-markdown";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { useUpdate } from "@/hooks/useUpdate";
import { useI18n } from "@/hooks/useI18n";

export function UpdateDialog() {
  const { t } = useI18n();
  const { updateInfo, showDialog, dismissUpdate } = useUpdate();

  if (!updateInfo?.updateAvailable) return null;

  return (
    <Dialog open={showDialog} onOpenChange={(open) => {
      if (!open) dismissUpdate();
    }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("updateDialog.title")}</DialogTitle>
          <DialogDescription>
            {updateInfo.releaseName}
            {updateInfo.publishedAt && (
              <span className="ml-2 text-xs text-muted-foreground">
                {new Date(updateInfo.publishedAt).toLocaleDateString()}
              </span>
            )}
          </DialogDescription>
        </DialogHeader>

        {updateInfo.releaseNotes && (
          <div className="max-h-60 overflow-auto rounded-md border border-border/50 bg-muted/30 p-3 text-sm">
            <ReactMarkdown
              components={{
                h1: ({ children }) => <h3 className="mb-1 text-sm font-semibold">{children}</h3>,
                h2: ({ children }) => <h3 className="mb-1 text-sm font-semibold">{children}</h3>,
                h3: ({ children }) => <h4 className="mb-1 text-sm font-medium">{children}</h4>,
                p: ({ children }) => <p className="mb-2 text-sm leading-relaxed">{children}</p>,
                ul: ({ children }) => <ul className="mb-2 list-disc pl-4 text-sm">{children}</ul>,
                ol: ({ children }) => <ol className="mb-2 list-decimal pl-4 text-sm">{children}</ol>,
                li: ({ children }) => <li className="mb-0.5">{children}</li>,
                a: ({ href, children }) => (
                  <a href={href} target="_blank" rel="noopener noreferrer" className="text-blue-500 underline">
                    {children}
                  </a>
                ),
                code: ({ children }) => (
                  <code className="rounded bg-muted px-1 py-0.5 text-xs">{children}</code>
                ),
              }}
            >
              {updateInfo.releaseNotes}
            </ReactMarkdown>
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          {t("updateDialog.currentToLatest", {
            current: updateInfo.currentVersion,
            latest: updateInfo.latestVersion,
          })}
        </p>

        <DialogFooter>
          <Button variant="outline" onClick={dismissUpdate}>
            {t("updateDialog.later")}
          </Button>
          <Button
            onClick={() => {
              window.open(updateInfo.releaseUrl, "_blank");
            }}
          >
            {t("updateDialog.viewRelease")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
