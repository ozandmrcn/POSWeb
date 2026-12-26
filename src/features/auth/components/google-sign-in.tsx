/*
 * "Continue with Google" for the sign-in, register and join screens. Hidden
 * unless the web settings exist and the backend offers it. An email that
 * already has a password asks for that password once.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import type { LoginResponse } from "../hooks/use-login";
import { useGoogleEnabled, useGoogleSignIn } from "../hooks/use-google-sign-in";
import { googleFailure } from "../google/errors";
import {
  firebaseSettings,
  googleIdToken,
  prepareGoogle,
} from "../google/firebase";
import { AuthPasswordField } from "./form-fields";
import { useAuthErrorText } from "./use-auth-error-text";

export function GoogleSignIn({
  onAuthenticated,
}: {
  onAuthenticated: (response: LoginResponse) => void | Promise<void>;
}) {
  const t = useTranslations("Auth.google");
  const tCommon = useTranslations("Auth.common");
  const errorText = useAuthErrorText();
  const settings = firebaseSettings();
  const enabled = useGoogleEnabled({ configured: Boolean(settings) });
  const signIn = useGoogleSignIn();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [linking, setLinking] = useState(false);
  const [password, setPassword] = useState("");
  const idToken = useRef<string | null>(null);
  const show = Boolean(settings && enabled.data?.enabled);

  useEffect(() => {
    const current = firebaseSettings();
    if (show && current) void prepareGoogle(current).catch(() => {});
  }, [show]);

  if (!show) return null;

  const fail = (error: unknown) => {
    const failure = googleFailure(error);
    if (failure.kind === "link") setLinking(true);
    else if (failure.kind === "own") setMessage(t(failure.key));
    else if (failure.kind === "auth") setMessage(errorText(failure.error));
  };

  const run = async (withPassword?: string) => {
    setBusy(true);
    setMessage(null);
    try {
      if (withPassword === undefined) {
        idToken.current = await googleIdToken(settings!);
      }
      const response = await signIn.mutateAsync({
        idToken: idToken.current!,
        ...(withPassword !== undefined && { password: withPassword }),
      });
      idToken.current = null;
      await onAuthenticated(response);
    } catch (error) {
      // One try per popup: a wrong password starts over.
      if (withPassword !== undefined) {
        setLinking(false);
        idToken.current = null;
      }
      fail(error);
    } finally {
      setPassword("");
      setBusy(false);
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {message && <Banner variant="error" title={message} />}
      {linking ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (password) void run(password);
          }}
        >
          <p className="text-base">{t("linkBody")}</p>
          <AuthPasswordField
            label={tCommon("password")}
            autoComplete="current-password"
            disabled={busy}
            showLabel={tCommon("showPassword")}
            hideLabel={tCommon("hidePassword")}
            inputProps={{
              name: "password",
              value: password,
              onChange: async (event: { target: { value: string } }) =>
                setPassword(event.target.value),
              onBlur: async () => {},
              ref: () => {},
            }}
          />
          <Button type="submit" size="lg" disabled={busy || !password}>
            {t("link")}
          </Button>
        </form>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={busy}
          onClick={() => void run()}
        >
          {t("continue")}
        </Button>
      )}
    </div>
  );
}
