# Contributing

## Development Setup

    bun install
    docker compose up -d postgres redis api
    bun run dev

## Before Opening a Pull Request

    bun run test
    bun run build
    cd server
    bun run typecheck
    bun run test:smoke

## Guidelines

- Do not commit .env files, passwords or tokens.
- Keep changes focused.
- Add tests when behavior changes.
- Update the README for new features.
- Confirm GitHub Actions checks pass.
