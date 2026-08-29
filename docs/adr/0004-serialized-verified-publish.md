# ADR 0004: serialized verified Publish

Status: accepted

Publish uses one fair admission lease per target. Javelin reconciles the source, refreshes against the latest target, builds an isolated candidate, and runs configured World Rules before opening a short SQLite acceptance transaction.

The transaction compares the expected target pointer, appends the Contribution and resulting state, links evidence, and advances the pointer atomically.

This prevents lost updates while allowing unrelated Layer work and pre-verification to run concurrently.
