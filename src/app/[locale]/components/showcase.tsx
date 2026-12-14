/*
 * Interactive core-component demos for the /components reference page
 * (item 1.3). Everything that needs client state lives here: the Base UI
 * select, a react-hook-form + zod form built on the Field primitives, the
 * dialog and drawer triggers, and the toast trigger. Static demos (button
 * variants, banners, skeleton, money, images) stay server-rendered in the
 * page itself so the client bundle for this showcase stays small.
 */
"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { toast } from "@/components/ui/toast";
import { Banner } from "@/components/banner";

export function SelectDemo() {
  const t = useTranslations("ComponentsPage.select");
  const [value, setValue] = useState<string | null>(null);
  const options = [
    { value: "a", label: t("tableA") },
    { value: "b", label: t("tableB") },
    { value: "c", label: t("tableC") },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor="showcase-select" className="text-base font-medium">
        {t("label")}
      </label>
      <Select value={value} onValueChange={(next) => setValue(next ?? null)}>
        <SelectTrigger id="showcase-select" className="w-full min-w-0">
          {/* Base UI renders the raw value by default; map it back to the
              localized option label (or the placeholder) for display. */}
          <SelectValue>
            {(selected: string | null) =>
              options.find((option) => option.value === selected)?.label ??
              t("placeholder")
            }
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function FormDemo() {
  const t = useTranslations("ComponentsPage.form");
  const [submitted, setSubmitted] = useState(false);

  // The schema is rebuilt per locale so zod error text is localized, with
  // the messages living in the ComponentsPage.form.errors keys.
  const schema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(2, t("errors.nameMin")),
        email: z.email(t("errors.emailInvalid")),
      }),
    [t],
  );
  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
  });

  return (
    <form
      className="flex min-w-0 flex-col gap-5"
      onSubmit={handleSubmit(() => setSubmitted(true))}
      noValidate
    >
      <FieldGroup>
        <Field data-invalid={!!errors.name}>
          <FieldLabel htmlFor="showcase-name">{t("nameLabel")}</FieldLabel>
          <Input
            id="showcase-name"
            placeholder={t("namePlaceholder")}
            aria-invalid={!!errors.name}
            {...register("name", {
              onChange: () => setSubmitted(false),
            })}
          />
          <FieldError errors={errors.name ? [errors.name] : undefined} />
        </Field>
        <Field data-invalid={!!errors.email}>
          <FieldLabel htmlFor="showcase-email">{t("emailLabel")}</FieldLabel>
          <Input
            id="showcase-email"
            type="email"
            placeholder={t("emailPlaceholder")}
            aria-invalid={!!errors.email}
            {...register("email", {
              onChange: () => setSubmitted(false),
            })}
          />
          <FieldError errors={errors.email ? [errors.email] : undefined} />
        </Field>
      </FieldGroup>
      <div>
        <Button type="submit" size="lg">
          {t("submit")}
        </Button>
      </div>
      {submitted && <Banner variant="success" title={t("success")} />}
    </form>
  );
}

export function DialogDemo() {
  const t = useTranslations("ComponentsPage.dialog");

  return (
    <Dialog>
      <DialogTrigger render={<Button size="lg" />}>
        {t("trigger")}
      </DialogTrigger>
      <DialogContent closeLabel={t("close")}>
        <DialogHeader>
          <DialogTitle className="text-base">{t("heading")}</DialogTitle>
          <DialogDescription className="text-base">
            {t("text")}
          </DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  );
}

export function DrawerDemo() {
  const t = useTranslations("ComponentsPage.drawer");

  return (
    <Drawer showSwipeHandle>
      <DrawerTrigger render={<Button variant="outline" size="lg" />}>
        {t("trigger")}
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{t("heading")}</DrawerTitle>
          <DrawerDescription className="text-base">
            {t("text")}
          </DrawerDescription>
        </DrawerHeader>
        <DrawerFooter>
          <DrawerClose render={<Button className="w-full" />}>
            {t("close")}
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}

export function ToastDemo() {
  const t = useTranslations("ComponentsPage.toast");

  return (
    <Button
      type="button"
      size="lg"
      onClick={() =>
        toast.add({
          title: t("messageTitle"),
          description: t("messageText"),
          type: "success",
        })
      }
    >
      {t("trigger")}
    </Button>
  );
}
