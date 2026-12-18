This fixture uses the build helpers (`replaceInFile()`, `updateJson()` and `writeFile()`) with paths inside dot-folders (e.g. `.github/`).

- Replaces content in `.github/workflows/build.yml`
- Replaces content in `legacy.txt` using the deprecated `files/` prefix
- Updates `.config/settings.json`
- Writes `.github/CODEOWNERS`
