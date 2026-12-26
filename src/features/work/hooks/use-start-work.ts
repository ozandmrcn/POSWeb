/* Starts the caller's shift. */
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  workActionOptions,
  type WorkActionOptions,
} from "./use-work-mutations-options";

export function useStartWork(options: WorkActionOptions) {
  const queryClient = useQueryClient();
  return useMutation(workActionOptions("start", queryClient, options));
}
