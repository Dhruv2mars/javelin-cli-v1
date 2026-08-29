# ADR 0005: copy-on-write materialization

Status: accepted

Javelin caches immutable materialized roots. New Layer views use native copy-on-write cloning when available and streamed file copies otherwise.

Hardlinks are forbidden because in-place writes could mutate another view. Both backends must produce identical logical states. `doctor` reports the selected backend.
