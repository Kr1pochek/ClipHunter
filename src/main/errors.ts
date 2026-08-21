export class AppError extends Error {
  constructor(public readonly userMessage: string, technicalMessage?: string) {
    super(technicalMessage ?? userMessage);
    this.name = 'AppError';
  }
}

export function toUserMessage(error: unknown): string {
  return error instanceof AppError ? error.userMessage : 'Произошла непредвиденная ошибка.';
}
