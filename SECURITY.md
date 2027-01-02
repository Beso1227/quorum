# Security Policy

## Supported versions

| Version | Supported |
|---|---|
| 4.5.x | Yes |
| 4.4.x | Yes (security fixes only) |
| < 4.4 | No |

Only the latest two minors receive security fixes. The current release line
is the `x` row matching `VERSION` in the repository root.

## Reporting a vulnerability

Do not open a public issue for security problems. Use GitHub's private
vulnerability reporting on this repository (**Security → Report a
vulnerability**) or contact the maintainer [@Beso1227](https://github.com/Beso1227)
through GitHub.

Please include:

- affected Quorum version and installation scope;
- affected agent/host and version, if relevant;
- reproduction steps and impact;
- any relevant logs or output, with secrets removed.

Reports are handled on a best-effort basis. Please allow time for a fix before
public disclosure.

## Scope

Quorum is a Markdown skill and installer package. It never downloads or
executes companion code during installation. Vulnerabilities in companion
projects (Cloudflare Security Audit, Plannotator, Context7, CodeGraph) belong
to their own maintainers.
