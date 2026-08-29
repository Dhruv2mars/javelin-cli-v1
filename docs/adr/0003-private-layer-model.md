# ADR 0003: Private Layer model

Status: accepted

A Private Layer has a fixed Origin Reference, an advancing Synchronized Reference, an immutable checkpoint sequence, and one declared target. The target is World or a parent Layer.

Each Layer has its own Managed view. Cross-Layer changes happen only through successful Publish. Project root is the implicit Local Layer.

This model gives external actors ordinary directories without adding agent orchestration to Javelin.
