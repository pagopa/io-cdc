# io-cdc

## Local development with devcontainer

Open the repository in VS Code and run **Dev Containers: Reopen in Container**. The container provides Node 22, pnpm, Azure Functions Core Tools v4, Azure CLI, Azurite (storage) and Redis.

On creation it installs dependencies, builds the monorepo and generates `apps/*/local.settings.json` (gitignored) wired to Azurite and Redis. Fill in the remaining empty values (keys, Cosmos, FIMS, ...).

Cosmos DB is accessed with `DefaultAzureCredential`, so sign in first:

```sh
az login
```

Run the function apps (they need distinct ports):

```sh
pnpm --filter backend-func start            # http://localhost:7071
pnpm --filter support-func start --port 7072
```

Run the frontend with `pnpm frontend:dev` (port 5173).