/* Ends the caller's shift; it works outside the working hours too. */
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  workActionOptions,
  type WorkActionOptions,
} from "./use-work-mutations-options";

export function useEndWork(options: WorkActionOptions) {
  const queryClient = useQueryClient();
  return useMutation(workActionOptions("end", queryClient, options));
}
