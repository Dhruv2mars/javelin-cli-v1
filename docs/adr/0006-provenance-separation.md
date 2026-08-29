# ADR 0006: provenance separation

Status: accepted

Javelin accepts versioned provenance events and attachments from external tools. It does not start agents, send prompts, select models, or schedule work.

Supplied path claims are annotations. Javelin derives authoritative touched paths from state transitions. Raw traces have separate permissions, redaction, retention, and purge rules from Contribution integrity records.
