export type ApiError = {
  code: string;
  message: string;
  fields?: Record<string, string>;
};

export type HealthResponse = {
  status: 'ok' | 'error';
  version: string;
};
