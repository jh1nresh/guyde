# Guyde Enterprise & Cloud Pro Boundary (`ee/`)

Guyde follows an Open-Core architecture:

- **Core (`src/`, `extension/`, `db/`)**: Licensed under **AGPL-3.0**. Everything needed to build, capture, host, embed, and measure interactive product demos is free and open-source forever.
- **Enterprise / Cloud Pro (`ee/`)**: Clean commercial boundary for hosted Cloud Pro ($25/mo flat workspace) and Enterprise self-hosted add-ons:
  - Remove `Made with Guyde` viral player badge
  - Custom domains (`demos.yourdomain.com`)
  - AI voiceover narration hooks (`ee/voiceover.ts`)
  - Lead-capture gate before step N (`ee/lead-gate.ts`)
  - Team workspaces & RBAC

To evaluate entitlements programmatically, import from `@ee/index`.
