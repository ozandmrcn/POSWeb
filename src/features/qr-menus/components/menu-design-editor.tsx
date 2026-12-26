/*
 * Menu design editor: templates, colours, layout, logo and cover, per-product
 * choices, and a phone-sized live preview where tapping a part opens its
 * setting. Save keeps a draft; publish shows it to guests.
 */
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft } from "lucide-react";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Button } from "@/components/ui/button";
import { useMe } from "@/features/auth/hooks/use-me";
import { MenuView, type MenuPick } from "@/features/public-menu/menu-view";
import type { PublicMenu } from "@/features/public-menu/types";
import { useExportShareCode } from "@/features/share-codes/hooks/use-export-share-code";
import { useImportShareCode } from "@/features/share-codes/hooks/use-import-share-code";
import { mayUser } from "@/features/permissions/may-user";
import { Link } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import { copyTextToClipboard } from "@/lib/copy-to-clipboard";
import { useSessionState } from "@/lib/session/use-session-state";
import {
  useDesignImage,
  useDesignOptions,
  useMenuDesign,
  useMenuPreview,
  usePublishDesign,
  useSaveDesign,
  type DesignDraft,
  type DesignItem,
  type DesignOptions,
  type ImageSlot,
} from "../hooks/design-hooks";

const CARD = "rounded-3xl border bg-card p-4 shadow-sm sm:p-5";
const IMAGE_TYPES = "image/jpeg,image/png,image/webp";

/** The preview shows the draft's look on the server's preview items. */
export function applyDraft(
  preview: PublicMenu,
  draft: DesignDraft,
  options: DesignOptions,
  images: { logoUrl: string | null; coverUrl: string | null },
): PublicMenu {
  const background = options.backgrounds.find(
    (entry) => entry.key === draft.background,
  );
  const accent = options.accents.find((entry) => entry.key === draft.accent);
  const choices = new Map(draft.items.map((item) => [item.productId, item]));
  return {
    ...preview,
    design: {
      ...draft,
      ...images,
      accentColor:
        (background?.dark ? accent?.onDark : accent?.onLight) ?? "#1C1C1C",
      backgroundColor: background?.color ?? "#FFFFFF",
    },
    items: preview.items
      .filter((item) => !choices.get(item.id)?.hidden)
      .map((item) => {
        const choice = choices.get(item.id);
        return choice
          ? {
              ...item,
              featured: choice.featured,
              description: choice.description ?? item.description,
            }
          : item;
      }),
  };
}

export function MenuDesignEditor({ qrMenuId }: { qrMenuId: string }) {
  const t = useTranslations("MenuDesign");
  const signedIn = useSessionState().status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const options = { businessId, qrMenuId };
  const choices = useDesignOptions(options);
  const design = useMenuDesign(options);
  const preview = useMenuPreview(options);
  const save = useSaveDesign(options);
  const publish = usePublishDesign(options);
  const image = useDesignImage(options);
  const exportCode = useExportShareCode({ businessId });
  const importCode = useImportShareCode({ businessId });
  const [edited, setEdited] = useState<DesignDraft | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  if (choices.isError || design.isError || preview.isError) {
    return (
      <main className="mx-auto w-full max-w-3xl p-4">
        <Banner variant="error" title={t("loadError")} />
      </main>
    );
  }
  if (!choices.data || !design.data || !preview.data) {
    return <PosOsLoader label={t("loading")} />;
  }

  const saved = design.data.draft;
  const { logoUrl, coverUrl, ...savedDraft } = saved;
  const draft: DesignDraft = edited ?? savedDraft;
  const change = (patch: Partial<DesignDraft>) => {
    setNotice(null);
    setEdited({ ...draft, ...patch });
  };
  const itemOf = (productId: string): DesignItem =>
    draft.items.find((item) => item.productId === productId) ?? {
      productId,
      hidden: false,
      featured: false,
    };
  const changeItem = (productId: string, patch: Partial<DesignItem>) =>
    change({
      items: [
        ...draft.items.filter((item) => item.productId !== productId),
        { ...itemOf(productId), ...patch },
      ],
    });

  const failure = save.error ?? publish.error ?? image.error;
  const errorText = failure
    ? t(
        failure instanceof ApiError && failure.code === "VERSION_CONFLICT"
          ? "conflict"
          : failure instanceof ApiError && failure.code === "IMAGE_TOO_LARGE"
            ? "imageTooLarge"
            : "error",
      )
    : null;
  const busy = save.isPending || publish.isPending || image.isPending;

  const saveDraft = () =>
    save.mutate(
      { draft, version: design.data.version },
      {
        onSuccess: () => {
          setEdited(null);
          setNotice(t("saved"));
        },
        onError: () => void design.refetch(),
      },
    );

  const pick = (target: MenuPick) => {
    const id =
      target.kind === "header" ? "design-look" : `item-${target.productId}`;
    if (target.kind === "item") setPicked(target.productId);
    document.getElementById(id)?.scrollIntoView({ block: "center" });
  };

  const copy = async () => {
    const result = await exportCode.mutateAsync({
      kind: "menu-design",
      qrMenuId,
    } as never);
    await copyTextToClipboard(result.code);
    setNotice(t("codeCopied"));
  };

  const paste = () =>
    importCode.mutate(
      {
        expectedKind: "menu-design",
        code: code.trim(),
        conflictStrategy: "SKIP_EXISTING",
        qrMenuId,
      } as never,
      {
        onSuccess: () => {
          setCode("");
          setEdited(null);
          setNotice(t("codeImported"));
          void design.refetch();
          void preview.refetch();
        },
      },
    );

  const swatch = (color: string, label: string, on: boolean) =>
    `min-h-11 min-w-11 rounded-full border-2 ${on ? "border-ring ring-2 ring-ring" : "border-border"}`;

  return (
    <main className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-4 px-4 py-5 sm:px-6">
      <Link
        href="/qr-menus"
        className="inline-flex min-h-11 items-center gap-2 self-start text-base font-medium"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        {t("back")}
      </Link>
      <h1 className="text-3xl font-semibold">{t("title")}</h1>
      <p className="text-base text-muted-foreground">
        {design.data.hasUnpublishedChanges || edited
          ? t("unpublished")
          : t("upToDate")}
      </p>
      {errorText && <Banner variant="error" title={errorText} />}
      {notice && <Banner variant="success" title={notice} />}

      <div className="grid grid-cols-1 min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <section id="design-look" className={`${CARD} grid gap-4`}>
            <fieldset>
              <legend className="font-semibold">{t("template")}</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {choices.data.templates.map((template) => (
                  <Button
                    key={template.template}
                    type="button"
                    variant={
                      draft.template === template.template
                        ? "default"
                        : "outline"
                    }
                    className="min-h-11"
                    aria-pressed={draft.template === template.template}
                    onClick={() => change(template)}
                  >
                    {t(`templates.${template.template}`)}
                  </Button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="font-semibold">{t("accent")}</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {choices.data.accents.map((accent) => (
                  <button
                    key={accent.key}
                    type="button"
                    aria-label={t(`accents.${accent.key}`)}
                    aria-pressed={draft.accent === accent.key}
                    onClick={() => change({ accent: accent.key })}
                    className={swatch(
                      accent.onLight,
                      accent.key,
                      draft.accent === accent.key,
                    )}
                    style={{ backgroundColor: accent.onLight }}
                  />
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="font-semibold">{t("background")}</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {choices.data.backgrounds.map((entry) => (
                  <button
                    key={entry.key}
                    type="button"
                    aria-label={t(`backgrounds.${entry.key}`)}
                    aria-pressed={draft.background === entry.key}
                    onClick={() => change({ background: entry.key })}
                    className={swatch(
                      entry.color,
                      entry.key,
                      draft.background === entry.key,
                    )}
                    style={{ backgroundColor: entry.color }}
                  />
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="font-semibold">{t("layout")}</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {choices.data.layouts.map((layout) => (
                  <Button
                    key={layout}
                    type="button"
                    variant={draft.layout === layout ? "default" : "outline"}
                    className="min-h-11"
                    aria-pressed={draft.layout === layout}
                    onClick={() => change({ layout })}
                  >
                    {t(`layouts.${layout}`)}
                  </Button>
                ))}
              </div>
            </fieldset>
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                className="size-5"
                checked={draft.itemDetails}
                onChange={(event) =>
                  change({ itemDetails: event.target.checked })
                }
              />
              {t("itemDetails")}
            </label>
            {(["logo", "cover"] as ImageSlot[]).map((slot) => {
              const url = slot === "logo" ? logoUrl : coverUrl;
              return (
                <div key={slot} className="flex flex-wrap items-center gap-2">
                  <label className="flex min-w-0 flex-col gap-1 font-medium">
                    {t(slot)}
                    <input
                      type="file"
                      accept={IMAGE_TYPES}
                      disabled={busy}
                      className="min-h-11 max-w-full text-sm"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (file) image.mutate({ slot, file });
                      }}
                    />
                  </label>
                  {url && (
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11"
                      disabled={busy}
                      onClick={() => image.mutate({ slot, file: null })}
                    >
                      {t(slot === "logo" ? "removeLogo" : "removeCover")}
                    </Button>
                  )}
                </div>
              );
            })}
          </section>

          <section className={CARD}>
            <h2 className="text-xl font-semibold">{t("products")}</h2>
            <ul className="mt-2 divide-y">
              {preview.data.items.map((product) => {
                const choice = itemOf(product.id);
                return (
                  <li
                    key={product.id}
                    id={`item-${product.id}`}
                    className={`py-2 ${picked === product.id ? "rounded-xl bg-accent px-2" : ""}`}
                  >
                    <p className="font-medium break-words">{product.name}</p>
                    <div className="flex flex-wrap gap-x-5">
                      {(["featured", "hidden"] as const).map((flag) => (
                        <label
                          key={flag}
                          className="flex min-h-11 items-center gap-2"
                        >
                          <input
                            type="checkbox"
                            className="size-5"
                            checked={choice[flag]}
                            onChange={(event) =>
                              changeItem(product.id, {
                                [flag]: event.target.checked,
                              })
                            }
                          />
                          {t(flag)}
                        </label>
                      ))}
                    </div>
                    {picked === product.id && (
                      <label className="block text-sm font-medium">
                        {t("menuDescription")}
                        <textarea
                          rows={2}
                          maxLength={500}
                          value={choice.description ?? ""}
                          onChange={(event) =>
                            changeItem(product.id, {
                              description: event.target.value || null,
                            })
                          }
                          className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-base"
                        />
                      </label>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          {(mayUser(me.data, "SHARE_CODES_CREATE") ||
            mayUser(me.data, "SHARE_CODES_IMPORT")) && (
            <section className={`${CARD} grid gap-3`}>
              <h2 className="text-xl font-semibold">{t("shareTitle")}</h2>
              {mayUser(me.data, "SHARE_CODES_CREATE") && (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11"
                  disabled={exportCode.isPending}
                  onClick={() => void copy()}
                >
                  {t("copyCode")}
                </Button>
              )}
              {mayUser(me.data, "SHARE_CODES_IMPORT") && (
                <>
                  <label className="block text-sm font-medium">
                    {t("pasteCode")}
                    <textarea
                      rows={2}
                      value={code}
                      onChange={(event) => setCode(event.target.value)}
                      className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-base"
                    />
                  </label>
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11"
                    disabled={!code.trim() || importCode.isPending}
                    onClick={paste}
                  >
                    {t("useCode")}
                  </Button>
                </>
              )}
              {(importCode.isError || exportCode.isError) && (
                <Banner variant="error" title={t("codeError")} />
              )}
            </section>
          )}
        </div>

        <section aria-label={t("preview")} className="min-w-0">
          <div className="mx-auto h-[36rem] w-full max-w-sm overflow-y-auto rounded-[2rem] border-4 border-border lg:sticky lg:top-4">
            <MenuView
              embedded
              onPick={pick}
              menu={applyDraft(preview.data, draft, choices.data, {
                logoUrl,
                coverUrl,
              })}
            />
          </div>
        </section>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="lg"
          className="min-h-12"
          disabled={!edited || busy}
          onClick={saveDraft}
        >
          {t("save")}
        </Button>
        <Button
          type="button"
          size="lg"
          variant="outline"
          className="min-h-12"
          disabled={
            Boolean(edited) || busy || !design.data.hasUnpublishedChanges
          }
          onClick={() =>
            publish.mutate(design.data.version, {
              onSuccess: () => setNotice(t("published")),
              onError: () => void design.refetch(),
            })
          }
        >
          {t("publish")}
        </Button>
      </div>
    </main>
  );
}
