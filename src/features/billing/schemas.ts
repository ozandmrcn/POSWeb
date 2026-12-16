/*
 * Checkout form validation (Web PLAN 4.2). These fields are sent to the
 * backend only to initialize the hosted iyzico form; card data never belongs
 * in this schema or in the web application.
 */
import { z } from "zod";

export function createCheckoutSchema(messages: {
  required: string;
  invalid: string;
}) {
  return z.object({
    name: z.string().trim().min(2, messages.required).max(80, messages.invalid),
    surname: z
      .string()
      .trim()
      .min(2, messages.required)
      .max(80, messages.invalid),
    email: z.string().trim().email(messages.invalid).max(254, messages.invalid),
    gsmNumber: z
      .string()
      .trim()
      .min(7, messages.required)
      .max(20, messages.invalid),
    identityNumber: z
      .string()
      .trim()
      .regex(/^\d{11}$/, messages.invalid),
    address: z
      .string()
      .trim()
      .min(5, messages.required)
      .max(250, messages.invalid),
    contactName: z
      .string()
      .trim()
      .min(2, messages.required)
      .max(120, messages.invalid),
    city: z.string().trim().min(2, messages.required).max(80, messages.invalid),
    country: z
      .string()
      .trim()
      .min(2, messages.required)
      .max(80, messages.invalid),
    zipCode: z.string().trim().max(20, messages.invalid),
  });
}

export type CheckoutFormValues = z.infer<
  ReturnType<typeof createCheckoutSchema>
>;
