-- ai module — questions and tokens per day, provider and person, kept for good.
-- Owned by src/modules/ai. Applied as `module:ai/001_ai-usage.sql`;
-- see docs/architecture/integration-conventions.md §6.

CREATE TABLE IF NOT EXISTS ai_usage (
  day date NOT NULL,
  provider_id text NOT NULL,
  user_id text NOT NULL,
  questions integer NOT NULL DEFAULT 0,
  prompt_tokens bigint NOT NULL DEFAULT 0,
  completion_tokens bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (day, provider_id, user_id)
);
