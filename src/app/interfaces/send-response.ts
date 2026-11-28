export type TMeta = {
  total: number;
  page: number;
  limit: number;
  total_pages?: number;
  totalPages?: number;
};

export type TResponse<T> = {
  statusCode?: number;
  message: string;
  meta?: TMeta;
  data: T;
  next_step?: string;
  nextStep?: string;
};
