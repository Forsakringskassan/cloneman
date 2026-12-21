This fixture uses `replaceInFile()` with paths prefixed with the deprecated `files/` prefix.

- Replaces content in `legacy.txt` using `files/legacy.txt`
- Replaces content in `.github/workflows/build.yml` using `files/.github/workflows/build.yml`
- Replaces content in `files/collision.txt` (application file) while `collision.txt` also exists
