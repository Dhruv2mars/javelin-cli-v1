# ADR 0001: canonical store and cached views

Status: accepted

Javelin Store is canonical. World and Layer filesystem views are managed projections. A damaged or stale view never selects accepted state.

SQLite holds immutable records and current pointers. The object store holds content. Javelin can rebuild every managed view from these two sources.

This makes crash recovery unambiguous. It also means filesystem edits remain tentative until reconciliation and Publish.
