import type { Config } from '../../config/models/env.model.js';

/** Modele, których może używać bot; wartości to pełne nazwy, żeby wersja nie zmieniała się sama. */
export enum ClaudeModel {
  Haiku = 'claude-haiku-5-5',
  Sonnet = 'claude-sonnet-5-6',
  Opus = 'claude-opus-5-6',
}

/** Poziomy wysiłku (effort) przyjmowane przez Claude CLI. */
export enum ClaudeEffort {
  Low = 'low',
  Medium = 'medium',
  High = 'high',
  XHigh = 'xhigh',
  Max = 'max',
}

/** Część konfiguracji z ustawieniami Claude CLI. */
export type ClaudeConfig = Pick<Config, 'CLAUDE_MODEL' | 'CLAUDE_EFFORT'>;

/** Odpowiedź Claude wraz z pełną nazwą modelu, który jej udzielił, i statystykami z CLI. */
export interface ClaudeAnswer {
  text: string;
  model: string;
  durationMs?: number;
  /** Koszt według cennika API; przy subskrypcji to tylko szacunek, a nie opłata. */
  costUsd?: number;
}

/** Używane pola wyniku `claude -p --output-format json`. */
export interface ClaudeCliOutput {
  is_error: boolean;
  /** Treść odpowiedzi albo opis błędu, gdy `is_error` jest prawdą. */
  result?: string;
  /** Zużycie według pełnych nazw modeli. */
  modelUsage?: Record<string, unknown>;
  duration_ms?: number;
  total_cost_usd?: number;
}
