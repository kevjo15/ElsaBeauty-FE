export interface WorkIntervalInput {
  startTime: string;
  endTime: string;
  breakEnabled: boolean;
  breakStart: string;
  breakEnd: string;
}

const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export function toTimeInput(value: string | null | undefined, fallback: string): string {
  return value && value.length >= 5 ? value.slice(0, 5) : fallback;
}

export function toApiTime(value: string): string {
  return `${value}:00`;
}

export function validateWorkInterval(input: WorkIntervalInput): string | null {
  if (!TIME_PATTERN.test(input.startTime) || !TIME_PATTERN.test(input.endTime)) {
    return "Ange en giltig start- och sluttid.";
  }

  if (input.endTime <= input.startTime) {
    return "Sluttiden måste vara efter starttiden.";
  }

  if (!input.breakEnabled) return null;

  if (!TIME_PATTERN.test(input.breakStart) || !TIME_PATTERN.test(input.breakEnd)) {
    return "Ange både rastens start- och sluttid.";
  }

  if (input.breakEnd <= input.breakStart) {
    return "Rastens sluttid måste vara efter starttiden.";
  }

  if (input.breakStart <= input.startTime || input.breakEnd >= input.endTime) {
    return "Rasten måste ligga helt inom arbetspasset.";
  }

  return null;
}
