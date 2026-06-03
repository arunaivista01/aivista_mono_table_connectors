# Spec Kit Templates

This folder is the minimal manual Spec Kit template placeholder for the existing connector-only backend.

The Spec Kit CLI is available on this machine, but `specify init --here --integration codex --script ps` was not applied because the repository is non-empty and the CLI requested confirmation before merging generated files.

To merge the full generated scaffold later, review the current files and run one of these commands intentionally:

```powershell
uvx --from git+https://github.com/github/spec-kit.git specify init --here
```

If the CLI still requires a force merge in the populated repository, use this only after reviewing the overwrite risk:

```powershell
uvx --from git+https://github.com/github/spec-kit.git specify init --here --force
```

Choose the Codex integration when prompted if it is available.
