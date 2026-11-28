import type { Response } from "express";
import type { TResponse } from "@/app/interfaces";

export const sendResponse = <T>(res: Response, data: TResponse<T>) => {
  const statusCode = data.status_code ?? data.statusCode ?? 200;
  const meta = data.meta
    ? {
        total: data.meta.total,
        page: data.meta.page,
        limit: data.meta.limit,
        total_pages: data.meta.total_pages ?? data.meta.totalPages ?? 0,
      }
    : undefined;

  const nextStep = data.next_step ?? data.nextStep;

  res.status(statusCode).json({
    success: true,
    message: data.message,
    ...(meta && { meta }),
    data: data.data,
    ...(nextStep && { next_step: nextStep }),
  });
};

export const sendErrorResponse = <T>(res: Response, data: TResponse<T>) => {
  const statusCode = data.status_code ?? data.statusCode ?? 500;
  const meta = data.meta
    ? {
        total: data.meta.total,
        page: data.meta.page,
        limit: data.meta.limit,
        total_pages: data.meta.total_pages ?? data.meta.totalPages ?? 0,
      }
    : undefined;

  res.status(statusCode).json({
    success: false,
    message: data.message,
    ...(meta && { meta }),
    data: data.data,
  });
};
