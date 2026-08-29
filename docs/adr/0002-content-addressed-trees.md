# ADR 0002: content-addressed trees

Status: accepted

Javelin identifies blobs and canonical trees with domain-separated BLAKE3 hashes. Object files use atomic writes and zstd compression.

Tree identity includes path name, entry kind, executable bit, object identity, and symlink target. It excludes timestamps, ownership, ACLs, and extended attributes.

Immutable identities make exact reproduction, deduplication, integrity checks, and deterministic diffs possible.
