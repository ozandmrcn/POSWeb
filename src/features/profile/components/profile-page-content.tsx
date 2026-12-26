/*
 * Profile workspace (Web PLAN 7.3). Shows the current user's profile with
 * display name, avatar upload/delete, default avatar selection from the shared
 * library, AI avatar preview and confirm. Uses /v1/owner/profile for OWNER
 * and /v1/staff/profile for CASHIER/WAITER.
 */
"use client";

import { OwnPhoneSection } from "@/features/staff/components/own-phone-section";
import { useState, type FormEvent } from "react";
import {
  LoaderCircle,
  Upload,
  Crop as CropIcon,
  Trash2,
  Sparkles,
  Check,
  X,
  Shield,
  UserCheck,
  User,
} from "lucide-react";
import { useTranslations, useLocale } from "next-intl";
import { ProductImage } from "@/components/product-image";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { useSessionState } from "@/lib/session/use-session-state";
import { mapAuthError } from "@/features/auth/auth-errors";
import { useAuthErrorText } from "@/features/auth/components/use-auth-error-text";
import { useMe } from "@/features/auth/hooks/use-me";
import { useListBusinesses } from "@/features/businesses/hooks/use-list-businesses";
import { useUpdateBusiness } from "@/features/businesses/hooks/use-update-business";
import {
  useGetOwnerProfile,
  useGetStaffProfile,
  useUpdateOwnerProfile,
  useUpdateStaffProfile,
  useUploadOwnerAvatar,
  useUploadStaffAvatar,
  useDeleteOwnerAvatar,
  useDeleteStaffAvatar,
  useSelectOwnerAvatar,
  useSelectStaffAvatar,
  useListProfileAvatars,
  useGenerateProfileImage,
  useConfirmProfileImage,
  useListStaffMembers,
  useGetOwnerStaffProfile,
} from "@/features/staff/hooks/staff-profile-hooks";
import { usePhotoCrop, type PhotoError } from "@/lib/use-photo-crop";
import { ImageCropDialog } from "@/components/image-crop-dialog";

export function ProfilePageContent() {
  const t = useTranslations("ProfilePage");
  const cropT = useTranslations("ImageCrop");
  const bizSettingsT = useTranslations("BusinessSettings");
  const errorText = useAuthErrorText();
  const locale = useLocale();
  const sessionState = useSessionState();
  const signedIn = sessionState.status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const role = me.data?.userRole ?? null;
  const activeBusinessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const isOwner = role === "OWNER";
  const isStaff = role === "MANAGER" || role === "CASHIER" || role === "WAITER";

  // Owner profile query (only enabled for OWNER)
  const ownerProfile = useGetOwnerProfile({
    businessId: activeBusinessId,
    enabled: signedIn && isOwner,
  });
  // Staff profile query (only enabled for non-OWNER)
  const staffProfile = useGetStaffProfile({
    businessId: activeBusinessId,
    enabled: signedIn && isStaff,
  });
  // Avatar list is shared
  const avatars = useListProfileAvatars({
    businessId: activeBusinessId,
    enabled: signedIn,
  });
  // Profile data comes from the role-appropriate query
  const profile = isOwner ? ownerProfile : staffProfile;
  const profileData = profile.data;
  const isProfileLoading = profile.isLoading || avatars.isLoading;
  const isProfileError = profile.isError || avatars.isError;

  // Profile mutation: always called but only the matching role's mutationFn is used
  const updateOwnerProfile = useUpdateOwnerProfile({
    businessId: activeBusinessId,
  });
  const updateStaffProfile = useUpdateStaffProfile({
    businessId: activeBusinessId,
  });
  const updateProfile = isOwner ? updateOwnerProfile : updateStaffProfile;

  // Avatar mutations: always called but only the matching role's mutationFn is used
  const uploadOwnerAvatar = useUploadOwnerAvatar({
    businessId: activeBusinessId,
  });
  const uploadStaffAvatar = useUploadStaffAvatar({
    businessId: activeBusinessId,
  });
  const uploadAvatar = isOwner ? uploadOwnerAvatar : uploadStaffAvatar;

  const deleteOwnerAvatar = useDeleteOwnerAvatar({
    businessId: activeBusinessId,
  });
  const deleteStaffAvatar = useDeleteStaffAvatar({
    businessId: activeBusinessId,
  });
  const deleteAvatar = isOwner ? deleteOwnerAvatar : deleteStaffAvatar;

  // Default avatar selection mutations: always called but only matching role
  const selectOwnerAvatar = useSelectOwnerAvatar({
    businessId: activeBusinessId,
  });
  const selectStaffAvatar = useSelectStaffAvatar({
    businessId: activeBusinessId,
  });
  const selectAvatar = isOwner ? selectOwnerAvatar : selectStaffAvatar;

  // AI generation mutations
  const generate = useGenerateProfileImage({ businessId: activeBusinessId });
  const confirm = useConfirmProfileImage({ businessId: activeBusinessId });

  // Owner can read staff profiles; staff members cannot
  const staffList = useListStaffMembers({
    businessId: activeBusinessId,
    enabled: isOwner,
  });

  // Business list (owner only) to read the current business name for rename
  const businesses = useListBusinesses({
    businessId: activeBusinessId,
    enabled: signedIn && isOwner && activeBusinessId !== null,
  });
  const updateBusiness = useUpdateBusiness();

  // Current business name for the rename form default value (owner only)
  const currentBusinessName =
    businesses.data?.data.find((b) => b.businessId === activeBusinessId)
      ?.businessName ?? "";

  // State
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);
  const selectedStaffProfile = useGetOwnerStaffProfile(selectedStaffId, {
    businessId: activeBusinessId,
    enabled: isOwner,
  });
  const [nameError, setNameError] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [avatarSuccess, setAvatarSuccess] = useState<string | null>(null);
  // Nothing is uploaded before the user saves the crop.
  const photo = usePhotoCrop(async (file) => {
    await uploadAvatar.mutateAsync(file);
    setAvatarSuccess(t("avatarUploaded"));
  });
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSuccess, setAiSuccess] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewExpiresAt, setPreviewExpiresAt] = useState<string | null>(null);
  const [renameError, setRenameError] = useState<string | null>(null);
  const [renameSuccess, setRenameSuccess] = useState<string | null>(null);

  if (!signedIn || me.isLoading) {
    return <PosOsLoader label={t("loading")} />;
  }

  if (me.isError || isProfileError) {
    return (
      <Banner variant="error" title={t("error")} description={t("errorBody")} />
    );
  }

  if (isProfileLoading) {
    return <PosOsLoader label={t("loading")} />;
  }

  // Handle name submit
  const handleNameSubmit = async (newName: string) => {
    setNameError(null);
    try {
      await updateProfile.mutateAsync({ name: newName });
    } catch {
      setNameError(t("nameUpdateFailed"));
    }
  };

  const photoErrorText = (kind: PhotoError): string => {
    switch (kind) {
      case "disabled":
        return t("avatarFeatureDisabled");
      case "size":
        return t("avatarTooLarge");
      case "type":
        return t("avatarInvalidType");
      case "empty":
        return t("avatarEmptyFile");
      case "corrupt":
        return t("avatarCorruptFile");
      case "heic":
        return t("avatarHeicUnsupported");
      case "sourceSize":
        return cropT("sourceTooLarge");
      case "stored":
        return cropT("storedUnavailable");
      default:
        return t("avatarUploadFailed");
    }
  };
  const photoError = photo.error && photoErrorText(photo.error);

  const clearAvatarMessages = () => {
    setAvatarError(null);
    setAvatarSuccess(null);
  };

  // Handle avatar delete
  const handleDeleteAvatar = async () => {
    setAvatarError(null);
    setAvatarSuccess(null);
    try {
      await deleteAvatar.mutateAsync();
      setAvatarSuccess(t("avatarDeleted"));
    } catch {
      setAvatarError(t("avatarDeleteFailed"));
    }
  };

  // Handle default avatar select
  const handleSelectDefault = async (
    avatarId:
      | "latte"
      | "mocha"
      | "matcha"
      | "berry"
      | "citrus"
      | "ocean"
      | "lavender"
      | "sunset",
  ) => {
    setAvatarError(null);
    setAvatarSuccess(null);
    try {
      await selectAvatar.mutateAsync({ defaultAvatarId: avatarId });
      setAvatarSuccess(t("defaultAvatarSelected"));
    } catch {
      setAvatarError(t("avatarSelectFailed"));
    }
  };

  // Handle AI generation
  const handleGenerateAi = async (prompt: string) => {
    setAiError(null);
    setAiSuccess(null);
    try {
      const result = await generate.mutateAsync({ prompt });
      setPreviewId(result.previewId);
      setPreviewUrl(result.previewUrl);
      setPreviewExpiresAt(result.expiresAt);
    } catch (error) {
      if (typeof error === "object" && error !== null && "status" in error) {
        const apiError = error as { status: number; code?: string };
        if (
          apiError.status === 429 ||
          apiError.code === "IMAGE_GENERATION_LIMIT_EXCEEDED"
        ) {
          setAiError(t("aiLimitExceeded"));
          return;
        }
        if (apiError.status === 503 || apiError.code === "FEATURE_DISABLED") {
          setAiError(t("aiDisabled"));
          return;
        }
      }
      setAiError(t("aiGenerateFailed"));
    }
  };

  // Handle AI confirmation
  const handleConfirmAi = async () => {
    if (!previewId) return;
    setAiError(null);
    setAiSuccess(null);
    try {
      await confirm.mutateAsync({ previewId });
      setPreviewId(null);
      setPreviewUrl(null);
      setPreviewExpiresAt(null);
      setAiSuccess(t("aiConfirmed"));
    } catch {
      setAiError(t("aiConfirmFailed"));
    }
  };

  // Handle business rename submit: renames the active business via PATCH
  // /v1/businesses/{id}. Mutations go through the useUpdateBusiness hook so
  // role checks, 403 ACCESS_READ_ONLY and version handling stay in the API layer.
  const handleRenameBusinessSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (activeBusinessId === null) return;
    const target = event.currentTarget as HTMLFormElement | null;
    if (!target) return;
    const inputElement = target.elements.namedItem(
      "rename-name",
    ) as HTMLInputElement | null;
    if (!inputElement) return;
    const newName = inputElement.value.trim();
    if (newName.length < 2 || newName.length > 120) return;
    setRenameError(null);
    setRenameSuccess(null);
    try {
      await updateBusiness.mutateAsync({
        businessId: activeBusinessId,
        input: { name: newName },
      });
      setRenameSuccess(bizSettingsT("saveSuccess"));
    } catch (error) {
      setRenameError(errorText(mapAuthError(error, "business")));
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex min-w-0 flex-col gap-2">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
          {t("eyebrow")}
        </p>
        <h1 className="text-3xl font-semibold break-words">{t("title")}</h1>
        <p className="max-w-prose text-base text-muted-foreground">
          {t("body")}
        </p>
      </header>

      <div className="flex flex-col gap-6">
        {/* Display name form */}
        <section className="w-full max-w-2xl rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
          <h2 className="text-xl font-semibold">{t("name.title")}</h2>
          <p className="mt-1 text-base text-muted-foreground">
            {t("name.body")}
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget as HTMLFormElement;
              const input = form.elements.namedItem("name") as HTMLInputElement;
              if (input?.value.trim()) handleNameSubmit(input.value.trim());
            }}
            className="mt-4 flex flex-col gap-4"
          >
            <div className="flex flex-col gap-2">
              <label htmlFor="display-name" className="text-sm font-medium">
                {t("name.label")}
              </label>
              <input
                id="display-name"
                name="name"
                type="text"
                defaultValue={profileData?.name ?? ""}
                maxLength={80}
                minLength={2}
                className="touch-target flex h-10 min-w-0 items-center gap-2 rounded-xl border bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              />
              <p className="text-xs text-muted-foreground">{t("name.hint")}</p>
            </div>
            <button
              type="submit"
              disabled={updateProfile.isPending}
              className="touch-target-primary inline-flex items-center gap-2 rounded-2xl bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-60 self-start"
            >
              {updateProfile.isPending ? (
                <>
                  <LoaderCircle
                    aria-hidden="true"
                    className="size-4 animate-spin"
                  />
                  <span>{t("saving")}</span>
                </>
              ) : (
                <>
                  <Check aria-hidden="true" className="size-4" />
                  <span>{t("save")}</span>
                </>
              )}
            </button>
          </form>
          {nameError && <Banner variant="error" title={nameError} />}
        </section>

        {/* Business settings: rename business (OWNER only) */}
        {isOwner && (
          <section className="w-full max-w-2xl rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
            <h2 className="text-xl font-semibold">{bizSettingsT("title")}</h2>
            <p className="mt-1 text-base text-muted-foreground">
              {bizSettingsT("body")}
            </p>
            {renameError && <Banner variant="error" title={renameError} />}
            {renameSuccess && (
              <Banner variant="success" title={renameSuccess} />
            )}
            <form
              onSubmit={handleRenameBusinessSubmit}
              noValidate
              className="mt-4 flex flex-col gap-4"
            >
              <div className="flex flex-col gap-2">
                <label htmlFor="rename-name" className="text-sm font-medium">
                  {bizSettingsT("nameLabel")}
                </label>
                <input
                  id="rename-name"
                  name="rename-name"
                  type="text"
                  defaultValue={currentBusinessName}
                  minLength={2}
                  maxLength={120}
                  disabled={updateBusiness.isPending}
                  className="touch-target flex h-10 min-w-0 items-center gap-2 rounded-xl border bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                />
                <p className="text-xs text-muted-foreground">
                  {bizSettingsT("nameHint")}
                </p>
              </div>
              <button
                type="submit"
                disabled={updateBusiness.isPending}
                className="touch-target-primary inline-flex items-center gap-2 rounded-2xl bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-60 self-start"
              >
                {updateBusiness.isPending ? (
                  <>
                    <LoaderCircle
                      aria-hidden="true"
                      className="size-4 animate-spin"
                    />
                    <span>{bizSettingsT("saving")}</span>
                  </>
                ) : (
                  <>
                    <Check aria-hidden="true" className="size-4" />
                    <span>{bizSettingsT("save")}</span>
                  </>
                )}
              </button>
            </form>
          </section>
        )}

        {/* Avatar management section */}
        <section className="w-full max-w-2xl rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
          <h2 className="text-xl font-semibold">{t("avatar.title")}</h2>
          <p className="mt-1 text-base text-muted-foreground">
            {t("avatar.body")}
          </p>

          <div className="mt-6 flex items-center gap-4">
            <ProductImage
              src={(profileData?.avatarUrl as string | null) ?? null}
              alt={t("avatar.currentAlt", {
                name: profileData?.name ?? t("user"),
              })}
              className="size-20 rounded-full"
            />
            <div className="flex flex-col gap-2">
              <p className="text-sm text-muted-foreground">
                {t("avatar.currentLabel")}
              </p>
              {profileData?.defaultAvatarId && (
                <p className="text-xs text-muted-foreground">
                  {t("avatar.defaultBadge", {
                    id: profileData.defaultAvatarId,
                  })}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    // Allows choosing the same file again after a cancel.
                    e.target.value = "";
                    if (!file) return;
                    clearAvatarMessages();
                    void photo.pick(file);
                  }}
                  className="sr-only"
                  id="avatar-upload"
                  disabled={uploadAvatar.isPending || deleteAvatar.isPending}
                />
                <label
                  htmlFor="avatar-upload"
                  className="touch-target-primary inline-flex items-center gap-2 rounded-2xl bg-primary px-4 font-semibold text-primary-foreground cursor-pointer disabled:opacity-60"
                >
                  <Upload aria-hidden="true" className="size-4" />
                  <span>{t("avatar.uploadAction")}</span>
                </label>
                {profileData?.avatarUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      clearAvatarMessages();
                      void photo.edit(
                        profileData.avatarUrl as unknown as string,
                      );
                    }}
                    disabled={
                      photo.isOpening ||
                      deleteAvatar.isPending ||
                      uploadAvatar.isPending
                    }
                    className="touch-target inline-flex items-center gap-2 rounded-2xl border px-4 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
                  >
                    {photo.isOpening ? (
                      <LoaderCircle
                        aria-hidden="true"
                        className="size-4 animate-spin"
                      />
                    ) : (
                      <CropIcon aria-hidden="true" className="size-4" />
                    )}
                    <span>{cropT("edit")}</span>
                  </button>
                )}
                {profileData?.avatarUrl && (
                  <button
                    type="button"
                    onClick={handleDeleteAvatar}
                    disabled={deleteAvatar.isPending || uploadAvatar.isPending}
                    className="touch-target inline-flex items-center gap-2 rounded-2xl border border-destructive/40 px-4 font-semibold text-destructive hover:bg-destructive/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
                  >
                    <Trash2 aria-hidden="true" className="size-4" />
                    <span>{t("avatar.deleteAction")}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {photo.source && (
            <ImageCropDialog
              source={photo.source}
              aspect={1}
              round
              maxWidth={512}
              previews={[
                {
                  label: cropT("previewProfile"),
                  className: "size-20 rounded-full",
                },
              ]}
              error={photoError}
              isOpening={photo.isOpening}
              isSaving={photo.isSaving}
              onPickFile={(file) => void photo.pick(file)}
              onSave={(render) => void photo.save(render)}
              onCancel={photo.cancel}
            />
          )}

          {(avatarError || avatarSuccess || (!photo.source && photoError)) && (
            <div className="mt-4 space-y-2">
              {!photo.source && photoError && (
                <Banner variant="error" title={photoError} />
              )}
              {avatarError && <Banner variant="error" title={avatarError} />}
              {avatarSuccess && (
                <Banner variant="success" title={avatarSuccess} />
              )}
            </div>
          )}

          <div className="mt-6">
            <h3 className="text-base font-semibold">
              {t("avatar.defaultLibraryTitle")}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("avatar.defaultLibraryBody")}
            </p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
              {avatars.data?.data.map((avatar) => (
                <button
                  key={avatar.id}
                  type="button"
                  onClick={() => handleSelectDefault(avatar.id)}
                  disabled={
                    selectAvatar.isPending &&
                    selectAvatar.variables?.defaultAvatarId === avatar.id
                  }
                  className="relative touch-target rounded-xl border bg-background p-2 text-center hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
                >
                  <ProductImage
                    src={avatar.url}
                    alt={avatar.id}
                    className="mx-auto size-16 rounded-lg"
                  />
                  <p className="mt-2 text-xs font-medium capitalize">
                    {avatar.id}
                  </p>
                  {selectAvatar.isPending &&
                    selectAvatar.variables?.defaultAvatarId === avatar.id && (
                      <div className="absolute inset-0 flex items-center justify-center bg-background/80 rounded-xl">
                        <LoaderCircle
                          aria-hidden="true"
                          className="size-4 animate-spin"
                        />
                      </div>
                    )}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* AI avatar generation section */}
        <section className="w-full max-w-2xl rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-semibold">{t("ai.title")}</h2>
            <Sparkles aria-hidden="true" className="size-5 text-primary" />
          </div>
          <p className="mt-1 text-base text-muted-foreground">{t("ai.body")}</p>

          <div className="mt-6 flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <label htmlFor="ai-prompt" className="text-sm font-medium">
                {t("ai.promptLabel")}
              </label>
              <input
                id="ai-prompt"
                type="text"
                maxLength={120}
                placeholder={t("ai.promptPlaceholder")}
                onKeyDown={(e) =>
                  e.key === "Enter" &&
                  e.currentTarget.value.trim() &&
                  handleGenerateAi(e.currentTarget.value.trim())
                }
                className="touch-target flex h-10 min-w-0 items-center gap-2 rounded-xl border bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              />
              <p className="text-xs text-muted-foreground">
                {t("ai.promptHint")}
              </p>
              <button
                type="button"
                onClick={() => {
                  const input = document.getElementById(
                    "ai-prompt",
                  ) as HTMLInputElement;
                  if (input?.value.trim()) handleGenerateAi(input.value.trim());
                }}
                disabled={generate.isPending || confirm.isPending}
                className="touch-target-primary inline-flex items-center gap-2 rounded-2xl bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-60 self-start"
              >
                {generate.isPending ? (
                  <>
                    <LoaderCircle
                      aria-hidden="true"
                      className="size-4 animate-spin"
                    />
                    <span>{t("ai.generating")}</span>
                  </>
                ) : (
                  <>
                    <Sparkles aria-hidden="true" className="size-4" />
                    <span>{t("ai.generateAction")}</span>
                  </>
                )}
              </button>
            </div>

            {aiError && <Banner variant="error" title={aiError} />}
            {aiSuccess && <Banner variant="success" title={aiSuccess} />}

            {previewId && previewUrl && (
              <div className="rounded-xl border bg-accent/50 p-4">
                <h3 className="text-sm font-semibold">
                  {t("ai.previewTitle")}
                </h3>
                <div className="mt-2 flex items-center gap-4">
                  <ProductImage
                    src={previewUrl}
                    alt={t("ai.previewAlt")}
                    className="size-20 rounded-lg"
                  />
                  <div className="flex flex-col gap-2">
                    <p className="text-xs text-muted-foreground">
                      {t("ai.previewExpires", {
                        date: new Intl.DateTimeFormat(locale, {
                          dateStyle: "short",
                          timeStyle: "short",
                        }).format(new Date(previewExpiresAt!)),
                      })}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          clearAvatarMessages();
                          void photo.edit(previewUrl);
                        }}
                        disabled={confirm.isPending || photo.isOpening}
                        className="touch-target inline-flex items-center gap-2 rounded-2xl border px-4 font-semibold disabled:opacity-60"
                      >
                        <CropIcon aria-hidden="true" className="size-4" />
                        <span>{cropT("edit")}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmAi}
                        disabled={confirm.isPending}
                        className="touch-target-primary inline-flex items-center gap-2 rounded-2xl bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-60"
                      >
                        {confirm.isPending ? (
                          <>
                            <LoaderCircle
                              aria-hidden="true"
                              className="size-4 animate-spin"
                            />
                            <span>{t("ai.confirming")}</span>
                          </>
                        ) : (
                          <>
                            <Check aria-hidden="true" className="size-4" />
                            <span>{t("ai.confirmAction")}</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewId(null);
                          setPreviewUrl(null);
                          setPreviewExpiresAt(null);
                        }}
                        disabled={confirm.isPending}
                        className="touch-target inline-flex items-center gap-2 rounded-2xl border px-4 font-semibold disabled:opacity-60"
                      >
                        <X aria-hidden="true" className="size-4" />
                        <span>{t("cancel")}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Staff profiles section (OWNER only) */}
        {isOwner && (
          <section className="w-full max-w-2xl rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
            <h2 className="text-xl font-semibold">
              {t("staffProfiles.title")}
            </h2>
            <p className="mt-1 text-base text-muted-foreground">
              {t("staffProfiles.body")}
            </p>

            {staffList.isLoading && (
              <div className="mt-4 flex justify-center">
                <LoaderCircle
                  aria-hidden="true"
                  className="size-6 animate-spin"
                />
              </div>
            )}

            {staffList.isError && (
              <Banner
                variant="error"
                title={t("staffProfiles.error")}
                description={t("staffProfiles.errorBody")}
              />
            )}

            {staffList.isSuccess && !staffList.isLoading && (
              <div className="mt-4">
                {staffList.data?.data.length === 0 ? (
                  <p className="text-base text-muted-foreground text-center py-4">
                    {t("staffProfiles.listEmpty")}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {staffList.data?.data
                      .filter((member) => member.role !== "OWNER")
                      .map((member) => (
                        <button
                          key={member.id}
                          type="button"
                          onClick={() => setSelectedStaffId(member.id)}
                          className="w-full touch-target flex items-center gap-3 rounded-xl border bg-background p-3 text-left hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        >
                          <div className="shrink-0 size-10 rounded-full bg-primary/10 grid place-items-center">
                            {member.role === "OWNER" ? (
                              <Shield
                                className="size-5 text-primary"
                                aria-hidden="true"
                              />
                            ) : member.role === "CASHIER" ? (
                              <UserCheck
                                className="size-5 text-primary"
                                aria-hidden="true"
                              />
                            ) : (
                              <User
                                className="size-5 text-primary"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-base font-medium">
                              {member.name}
                            </p>
                            <p className="truncate text-sm text-muted-foreground">
                              {member.email}
                            </p>
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${
                              member.isActive
                                ? "bg-status-free/10 text-status-free"
                                : "bg-destructive/10 text-destructive"
                            }`}
                          >
                            {member.isActive
                              ? t("staffProfiles.statusActive")
                              : t("staffProfiles.statusInactive")}
                          </span>
                        </button>
                      ))}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        <OwnPhoneSection />

        {/* Selected staff profile detail (OWNER only) */}
        {isOwner && selectedStaffId && selectedStaffProfile.data && (
          <section className="w-full max-w-2xl rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">
                {t("staffProfiles.modalTitle", {
                  name: selectedStaffProfile.data.name,
                })}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedStaffId(null)}
                className="touch-target inline-flex items-center gap-2 rounded-xl border bg-background p-2 hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <X aria-hidden="true" className="size-4" />
                <span className="sr-only">{t("close")}</span>
              </button>
            </div>

            {selectedStaffProfile.isLoading && (
              <div className="mt-4 flex justify-center">
                <LoaderCircle
                  aria-hidden="true"
                  className="size-6 animate-spin"
                />
              </div>
            )}

            {selectedStaffProfile.isError && (
              <Banner
                variant="error"
                title={t("staffProfiles.error")}
                description={t("staffProfiles.errorBody")}
              />
            )}

            {selectedStaffProfile.isSuccess &&
              !selectedStaffProfile.isLoading && (
                <div className="mt-6 flex items-center gap-4">
                  <ProductImage
                    src={
                      (selectedStaffProfile.data.avatarUrl as string | null) ??
                      null
                    }
                    alt={t("staffProfiles.avatarLabel", {
                      url:
                        (selectedStaffProfile.data.avatarUrl as
                          string | null) ?? "none",
                    })}
                    className="size-20 rounded-full"
                  />
                  <div className="flex flex-col gap-2">
                    <p className="text-sm text-muted-foreground">
                      {t("staffProfiles.emailLabel", {
                        email: selectedStaffProfile.data.email,
                      })}
                    </p>
                    {selectedStaffProfile.data.defaultAvatarId && (
                      <p className="text-sm text-muted-foreground">
                        {t("staffProfiles.defaultAvatarLabel", {
                          id: selectedStaffProfile.data.defaultAvatarId,
                        })}
                      </p>
                    )}
                  </div>
                </div>
              )}
          </section>
        )}
      </div>
    </main>
  );
}
