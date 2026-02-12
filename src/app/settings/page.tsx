"use client";

import { Suspense, useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  FloppyDiskIcon,
  ReloadIcon,
  CodeIcon,
  SlidersHorizontalIcon,
  Loading02Icon,
} from "@hugeicons/core-free-icons";
import { ProviderManager } from "@/components/settings/ProviderManager";
import { useUpdate } from "@/hooks/useUpdate";
import { useI18n } from "@/hooks/useI18n";
import { normalizeLocale, type Locale } from "@/i18n/types";

interface SettingsData {
  [key: string]: unknown;
}

// Structured known fields from ~/.claude/settings.json
const KNOWN_FIELDS = [
  {
    key: "permissions",
    labelKey: "settings.known.permissions.label",
    descriptionKey: "settings.known.permissions.description",
    type: "object" as const,
  },
  {
    key: "env",
    labelKey: "settings.known.env.label",
    descriptionKey: "settings.known.env.description",
    type: "object" as const,
  },
] as const;

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-full items-center justify-center">
          <HugeiconsIcon icon={Loading02Icon} className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <SettingsPageInner />
    </Suspense>
  );
}

// --- About & Updates card ---
function UpdateCard() {
  const { t } = useI18n();
  const { updateInfo, checking, checkForUpdates } = useUpdate();
  const currentVersion = process.env.NEXT_PUBLIC_APP_VERSION || "0.0.0";

  return (
    <div className="rounded-lg border border-border/50 p-4 transition-shadow hover:shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-medium">{t("settings.update.appName")}</h2>
          <p className="text-xs text-muted-foreground">
            {t("settings.update.version", { version: currentVersion })}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={checkForUpdates}
          disabled={checking}
          className="gap-2"
        >
          {checking ? (
            <HugeiconsIcon icon={Loading02Icon} className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <HugeiconsIcon icon={ReloadIcon} className="h-3.5 w-3.5" />
          )}
          {checking ? t("settings.update.checking") : t("settings.update.checkForUpdates")}
        </Button>
      </div>

      {updateInfo && !checking && (
        <div className="mt-3">
          {updateInfo.updateAvailable ? (
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-blue-500" />
              <span className="text-sm">
                {t("settings.update.available")}{" "}
                <span className="font-medium">v{updateInfo.latestVersion}</span>
              </span>
              <Button
                variant="link"
                size="sm"
                className="h-auto p-0 text-sm"
                onClick={() => window.open(updateInfo.releaseUrl, "_blank")}
              >
                {t("settings.update.viewRelease")}
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{t("settings.update.latest")}</p>
          )}
        </div>
      )}
    </div>
  );
}

// --- Claude CLI Settings Section (manages ~/.claude/settings.json) ---
function SettingsPageInner() {
  const { locale, setLocale, t } = useI18n();
  const [settings, setSettings] = useState<SettingsData>({});
  const [originalSettings, setOriginalSettings] = useState<SettingsData>({});
  const [jsonText, setJsonText] = useState("");
  const [jsonError, setJsonError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [pendingSaveAction, setPendingSaveAction] = useState<
    "form" | "json" | null
  >(null);

  // Skip-permissions toggle state
  const [skipPermissions, setSkipPermissions] = useState(false);
  const [showSkipPermWarning, setShowSkipPermWarning] = useState(false);
  const [skipPermSaving, setSkipPermSaving] = useState(false);
  const [languageSaving, setLanguageSaving] = useState(false);

  const fetchSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/settings");
      if (res.ok) {
        const data = await res.json();
        const s = data.settings || {};
        setSettings(s);
        setOriginalSettings(s);
        setJsonText(JSON.stringify(s, null, 2));
      }
    } catch {
      setSettings({});
      setOriginalSettings({});
      setJsonText("{}");
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch app-level settings (dangerously_skip_permissions)
  const fetchAppSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/settings/app");
      if (res.ok) {
        const data = await res.json();
        const appSettings = data.settings || {};
        setSkipPermissions(appSettings.dangerously_skip_permissions === "true");
        if (typeof appSettings.language === "string" && appSettings.language.trim()) {
          setLocale(normalizeLocale(appSettings.language));
        }
      }
    } catch {
      // ignore
    }
  }, [setLocale]);

  useEffect(() => {
    fetchSettings();
    fetchAppSettings();
  }, [fetchSettings, fetchAppSettings]);

  const hasChanges =
    JSON.stringify(settings) !== JSON.stringify(originalSettings);

  const handleSave = async (source: "form" | "json") => {
    let dataToSave: SettingsData;

    if (source === "json") {
      try {
        dataToSave = JSON.parse(jsonText);
        setJsonError("");
      } catch {
        setJsonError(t("settings.errors.invalidJson"));
        return;
      }
    } else {
      dataToSave = settings;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: dataToSave }),
      });

      if (res.ok) {
        setSettings(dataToSave);
        setOriginalSettings(dataToSave);
        setJsonText(JSON.stringify(dataToSave, null, 2));
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2000);
      }
    } catch {
      // Handle error silently
    } finally {
      setSaving(false);
      setShowConfirmDialog(false);
      setPendingSaveAction(null);
    }
  };

  const handleReset = () => {
    setSettings(originalSettings);
    setJsonText(JSON.stringify(originalSettings, null, 2));
    setJsonError("");
  };

  const handleFormatJson = () => {
    try {
      const parsed = JSON.parse(jsonText);
      setJsonText(JSON.stringify(parsed, null, 2));
      setJsonError("");
    } catch {
      setJsonError(t("settings.errors.cannotFormatInvalidJson"));
    }
  };

  const confirmSave = (source: "form" | "json") => {
    setPendingSaveAction(source);
    setShowConfirmDialog(true);
  };

  const updateField = (key: string, value: unknown) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const handleLanguageChange = async (nextLocale: string) => {
    const normalized = nextLocale as Locale;
    setLanguageSaving(true);
    try {
      const res = await fetch("/api/settings/app", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settings: { language: normalized },
        }),
      });
      if (res.ok) {
        setLocale(normalized);
      }
    } catch {
      // ignore
    } finally {
      setLanguageSaving(false);
    }
  };

  // Handle skip-permissions toggle
  const handleSkipPermToggle = (checked: boolean) => {
    if (checked) {
      // Show warning dialog before enabling
      setShowSkipPermWarning(true);
    } else {
      // Disable immediately without warning
      saveSkipPermissions(false);
    }
  };

  const saveSkipPermissions = async (enabled: boolean) => {
    setSkipPermSaving(true);
    try {
      const res = await fetch("/api/settings/app", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settings: { dangerously_skip_permissions: enabled ? "true" : "" },
        }),
      });
      if (res.ok) {
        setSkipPermissions(enabled);
      }
    } catch {
      // ignore
    } finally {
      setSkipPermSaving(false);
      setShowSkipPermWarning(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-border/50 px-6 pt-4 pb-4">
        <h1 className="text-xl font-semibold" data-testid="settings-title">{t("settings.title")}</h1>
        <p className="text-sm text-muted-foreground">
          {t("settings.description")}
        </p>
      </div>

      <div className="flex-1 overflow-auto p-6">
        <div className="max-w-3xl space-y-6">
          <UpdateCard />
          <div className="rounded-lg border border-border/50 p-4 transition-shadow hover:shadow-sm">
            <div className="space-y-2">
              <h2 className="text-sm font-medium">{t("settings.language.title")}</h2>
              <p className="text-xs text-muted-foreground">{t("settings.language.description")}</p>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <div className="w-56">
                <Select
                  value={locale}
                  onValueChange={handleLanguageChange}
                  disabled={languageSaving}
                >
                  <SelectTrigger data-testid="language-select">
                    <SelectValue placeholder={t("settings.language.label")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en">{t("settings.language.option.en")}</SelectItem>
                    <SelectItem value="zh-CN">{t("settings.language.option.zh-CN")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {languageSaving && (
                <span className="text-xs text-muted-foreground">{t("settings.language.saving")}</span>
              )}
            </div>
          </div>
          <ProviderManager />

          {/* Dangerous Settings */}
          <div
            data-testid="danger-settings-card"
            className={`rounded-lg border p-4 transition-shadow hover:shadow-sm ${skipPermissions ? "border-orange-500/50 bg-orange-500/5" : "border-border/50"}`}
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-medium">{t("settings.danger.title")}</h2>
                <p className="text-xs text-muted-foreground">
                  {t("settings.danger.description")}
                </p>
              </div>
              <Switch
                checked={skipPermissions}
                onCheckedChange={handleSkipPermToggle}
                disabled={skipPermSaving}
              />
            </div>
            {skipPermissions && (
              <div className="mt-3 flex items-center gap-2 rounded-md bg-orange-500/10 px-3 py-2 text-xs text-orange-600 dark:text-orange-400">
                <span className="h-2 w-2 shrink-0 rounded-full bg-orange-500" />
                {t("settings.danger.enabledWarning")}
              </div>
            )}
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <HugeiconsIcon icon={Loading02Icon} className="h-5 w-5 animate-spin text-muted-foreground" />
              <span className="ml-2 text-sm text-muted-foreground">
                {t("settings.loading")}
              </span>
            </div>
          ) : (
            <Tabs defaultValue="form">
              <TabsList className="mb-4">
                <TabsTrigger value="form" className="gap-2">
                  <span data-testid="settings-tab-visual" className="inline-flex items-center gap-2">
                    <HugeiconsIcon icon={SlidersHorizontalIcon} className="h-4 w-4" />
                    {t("settings.visualEditor")}
                  </span>
                </TabsTrigger>
                <TabsTrigger value="json" className="gap-2">
                  <span data-testid="settings-tab-json" className="inline-flex items-center gap-2">
                    <HugeiconsIcon icon={CodeIcon} className="h-4 w-4" />
                    {t("settings.jsonEditor")}
                  </span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="form">
                <div className="space-y-6">
                  {KNOWN_FIELDS.map((field) => (
                    <div
                      key={field.key}
                      className="rounded-lg border border-border/50 p-4 transition-shadow hover:shadow-sm"
                    >
                      <Label className="text-sm font-medium">
                        {t(field.labelKey)}
                      </Label>
                      <p className="mb-2 text-xs text-muted-foreground">
                        {t(field.descriptionKey)}
                      </p>
                      <Textarea
                        value={
                          typeof settings[field.key] === "object"
                            ? JSON.stringify(settings[field.key], null, 2)
                            : String(settings[field.key] ?? "")
                        }
                        onChange={(e) => {
                          try {
                            const parsed = JSON.parse(e.target.value);
                            updateField(field.key, parsed);
                          } catch {
                            updateField(field.key, e.target.value);
                          }
                        }}
                        className="font-mono text-sm"
                        rows={4}
                      />
                    </div>
                  ))}

                  {Object.entries(settings)
                    .filter(
                      ([key]) => !KNOWN_FIELDS.some((f) => f.key === key)
                    )
                    .map(([key, value]) => (
                      <div
                        key={key}
                        className="rounded-lg border border-border/50 p-4 transition-shadow hover:shadow-sm"
                      >
                        <Label className="text-sm font-medium">{key}</Label>
                        {typeof value === "boolean" ? (
                          <div className="mt-2 flex items-center gap-2">
                            <Switch
                              checked={value}
                              onCheckedChange={(checked) =>
                                updateField(key, checked)
                              }
                            />
                            <span className="text-sm text-muted-foreground">
                              {value ? t("settings.state.enabled") : t("settings.state.disabled")}
                            </span>
                          </div>
                        ) : typeof value === "string" ? (
                          <Input
                            value={value}
                            onChange={(e) =>
                              updateField(key, e.target.value)
                            }
                            className="mt-2"
                          />
                        ) : (
                          <Textarea
                            value={JSON.stringify(value, null, 2)}
                            onChange={(e) => {
                              try {
                                updateField(key, JSON.parse(e.target.value));
                              } catch {
                                updateField(key, e.target.value);
                              }
                            }}
                            className="mt-2 font-mono text-sm"
                            rows={4}
                          />
                        )}
                      </div>
                    ))}

                  <div className="flex items-center gap-3">
                    <Button
                      onClick={() => confirmSave("form")}
                      disabled={!hasChanges || saving}
                      className="gap-2"
                      data-testid="settings-save-form"
                    >
                      {saving ? (
                        <HugeiconsIcon icon={Loading02Icon} className="h-4 w-4 animate-spin" />
                      ) : (
                        <HugeiconsIcon icon={FloppyDiskIcon} className="h-4 w-4" />
                      )}
                      {saving ? t("settings.actions.saving") : t("settings.actions.saveChanges")}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={handleReset}
                      disabled={!hasChanges}
                      className="gap-2"
                      data-testid="settings-reset-form"
                    >
                      <HugeiconsIcon icon={ReloadIcon} className="h-4 w-4" />
                      {t("settings.actions.reset")}
                    </Button>
                    {saveSuccess && (
                      <span className="text-sm text-green-600 dark:text-green-400">
                        {t("settings.actions.savedSuccess")}
                      </span>
                    )}
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="json">
                <div className="space-y-4">
                  <Textarea
                    value={jsonText}
                    onChange={(e) => {
                      setJsonText(e.target.value);
                      setJsonError("");
                    }}
                    className="min-h-[400px] font-mono text-sm"
                    placeholder='{"key": "value"}'
                  />
                  {jsonError && (
                    <p className="text-sm text-destructive">{jsonError}</p>
                  )}

                  <div className="flex items-center gap-3">
                    <Button
                      onClick={() => confirmSave("json")}
                      disabled={saving}
                      className="gap-2"
                      data-testid="settings-save-json"
                    >
                      {saving ? (
                        <HugeiconsIcon icon={Loading02Icon} className="h-4 w-4 animate-spin" />
                      ) : (
                        <HugeiconsIcon icon={FloppyDiskIcon} className="h-4 w-4" />
                      )}
                      {saving ? t("settings.actions.saving") : t("settings.actions.saveJson")}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={handleFormatJson}
                      className="gap-2"
                      data-testid="settings-format-json"
                    >
                      <HugeiconsIcon icon={CodeIcon} className="h-4 w-4" />
                      {t("settings.actions.format")}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={handleReset}
                      className="gap-2"
                      data-testid="settings-reset-json"
                    >
                      <HugeiconsIcon icon={ReloadIcon} className="h-4 w-4" />
                      {t("settings.actions.reset")}
                    </Button>
                    {saveSuccess && (
                      <span className="text-sm text-green-600 dark:text-green-400">
                        {t("settings.actions.savedSuccess")}
                      </span>
                    )}
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          )}
        </div>
      </div>

      {/* Confirmation dialog */}
      <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("settings.confirmSave.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("settings.confirmSave.description")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("settings.confirmSave.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => pendingSaveAction && handleSave(pendingSaveAction)}
            >
              {t("settings.confirmSave.action")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Skip-permissions warning dialog */}
      <AlertDialog open={showSkipPermWarning} onOpenChange={setShowSkipPermWarning}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("settings.skipWarning.title")}</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>
                  {t("settings.skipWarning.intro")}
                </p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>{t("settings.skipWarning.item1")}</li>
                  <li>{t("settings.skipWarning.item2")}</li>
                  <li>{t("settings.skipWarning.item3")}</li>
                </ul>
                <p className="font-medium text-orange-600 dark:text-orange-400">
                  {t("settings.skipWarning.strong")}
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("settings.confirmSave.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => saveSkipPermissions(true)}
              className="bg-orange-600 hover:bg-orange-700 text-white"
            >
              {t("settings.skipWarning.enable")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
