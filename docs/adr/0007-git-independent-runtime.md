# ADR 0007: Git-independent runtime

Status: accepted

Javelin runtime, storage, tests, and user workflow do not invoke Git, inspect `.git`, translate Git objects, or require Git installation.

Foreign version-control metadata is opaque ignored data. Javelin has no branch, staging, commit, worktree, rebase, or merge workflow.

Git may manage Javelin's own source repository. That development choice does not enter the shipped runtime.
