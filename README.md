# Service Template

The scaffold every new A-Novel backend service starts from, with an example `item` resource built through every layer.

[![X (formerly Twitter) Follow](https://img.shields.io/twitter/follow/agorastoryverse)](https://twitter.com/agorastoryverse)
[![Discord](https://img.shields.io/discord/1315240114691248138?logo=discord)](https://discord.gg/rp4Qr8cA)

<hr />

![GitHub go.mod Go version](https://img.shields.io/github/go-mod/go-version/a-novel/service-template)
![GitHub repo file or directory count](https://img.shields.io/github/directory-file-count/a-novel/service-template)
![GitHub code size in bytes](https://img.shields.io/github/languages/code-size/a-novel/service-template)
[![License: RPL-1.5](https://img.shields.io/badge/license-RPL--1.5-blue)](LICENSE)

![GitHub Actions Workflow Status](https://img.shields.io/github/actions/workflow/status/a-novel/service-template/main.yaml)
[![codecov](https://codecov.io/gh/a-novel/service-template/graph/badge.svg)](https://codecov.io/gh/a-novel/service-template)

![Coverage graph](https://codecov.io/gh/a-novel/service-template/graphs/sunburst.svg)

## Using this template

Fork this repository to start a service. The rest of this README is the standard service README, written for the placeholder `item` resource. Your fork keeps its shape. [Services](https://a-novel-kit.github.io/stack/architecture/services) explains the layers every service shares.

**1. Rename the service.** Set your service's name on the first line, then replace every `service-template` reference.

```bash
SERVICE="service-<name>"

git grep -lz service-template | xargs -0 perl -pi -e "s/service-template/$SERVICE/g"
```

The replace covers the module path and import paths, image names and references, badges and links, and both `package.json` files. Rename by hand what it leaves, where `git grep` finds every use:

| What                | Where                                                                           | From → to                                                                               |
| ------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Go package          | `generate.go`, `pkg/go/`                                                        | `servicetemplate` → `service<name>`                                                     |
| Env-var prefix      | `internal/config/env/env.go`                                                    | `SERVICE_TEMPLATE_ENV_PREFIX` → `SERVICE_<NAME>_ENV_PREFIX`                             |
| Protobuf package    | `internal/models/proto/anovel/template/v0`                                      | `anovel.template.v0` → `anovel.<name>.v0`, with its folder and the `templatev0` imports |
| JS client class     | `pkg/js/rest/src/`                                                              | `TemplateApi` → `<Name>Api`                                                             |
| Display name        | `openapi.yaml`, `openapi.html`, `.github/workflows/main.yaml`, both `README.md` | `Service Template` → your service's title                                               |
| Local compose names | `builds/*.yaml`                                                                 | `template` → `<name>` in container, network and volume names                            |

**2. Replace the `item` resource.** Swap `item` and `Item` for your own resource in each layer, then adjust the fields.

| Layer     | Files                                                                                                                                   |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Migration | `internal/models/migrations/20250306000000_items_table.{up,down}.sql`, renamed with `date '+%Y%m%d%H%M%S'`, and its `testdata/` fixture |
| DAO       | `internal/dao/pg.item*.{go,sql}` and their tests                                                                                        |
| Core      | `internal/core/item*.go`, `common.go` and their tests                                                                                   |
| Handlers  | `internal/handlers/rest.item*.go`, `grpc.item*.go` and their tests                                                                      |
| Proto     | `internal/models/proto/anovel/template/v0/item*.proto`                                                                                  |
| API       | `openapi.yaml`, `pkg/go/client.go` and its test, `pkg/js/rest/src/{index,item}.ts`, `pkg/js/test/rest/src/item.test.ts`                 |
| Wiring    | `cmd/rest/main.go`, `cmd/grpc/main.go`                                                                                                  |

**3. Check the fork.** Start its database, since the migration snapshots regenerate against it. Then regenerate the stubs, mocks and snapshots, and run every check.

```bash
a-novel run service infra start "$SERVICE"
eval "$(a-novel run env "$SERVICE")"

pnpm generate
pnpm format
pnpm lint
a-novel test -y
```

Then delete this section and describe your service in the rest of this README. In [CONTRIBUTING.md](./CONTRIBUTING.md), replace the introduction and the local run, and delete [What the template does differently](./CONTRIBUTING.md#what-the-template-does-differently). All three describe the template.

## What it does

The service stores `item` records, each a name with an optional description, behind create, read, list, update and delete operations. It exists to be replaced: every layer, both APIs and both client packages work end to end, so a fork starts from running code.

The service ships two APIs:

- A **private gRPC API** (`cmd/grpc`), for traffic between services on a private network. It admits only the callers its service tokens allow.
- A **REST API** (`cmd/rest`), behind the same service tokens.

## Deploying

The service runs as published OCI images plus a PostgreSQL database. Both servers are stateless, so each scales to as many replicas as you need behind a load balancer; all state lives in Postgres.

Deploy the images with any container orchestrator. The composition below shows which images to run, how they wire together, and the environment they expect.

| Image                              | Role                                                                        |
| ---------------------------------- | --------------------------------------------------------------------------- |
| `service-template/grpc`            | Private item CRUD + status API. Internal network only.                      |
| `service-template/rest`            | Item CRUD + health API, behind service tokens.                              |
| `service-template/jobs/migrations` | One-shot schema migration job; runs to completion before the servers start. |
| `service-template/database`        | PostgreSQL with pgBackRest, or bring your own Postgres.                     |

Pin every image to the same release tag. A production deployment runs `database`, then `migrations` to completion, then any number of `grpc` and/or `rest` replicas. Provide `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DATABASE` through the orchestrator, store the password as a secret, and name the service-token issuer, audience and callers the servers accept.

<!-- TODO(project-docs): replace v0.0.0 with the new service's release tag -->

```yaml
services:
  postgres-template:
    image: ghcr.io/a-novel/service-template/database:v0.0.0
    networks: [api]
    environment:
      POSTGRES_PASSWORD: "${POSTGRES_PASSWORD}"
      POSTGRES_USER: "${POSTGRES_USER}"
      POSTGRES_DB: "${POSTGRES_DATABASE}"
      POSTGRES_HOST_AUTH_METHOD: scram-sha-256
      POSTGRES_INITDB_ARGS: --auth=scram-sha-256
    volumes:
      - template-postgres-data:/var/lib/postgresql/
    # Podman ignores the image's own check, so the dependents' wait needs this one.
    healthcheck:
      test: ["CMD", "pg_isready"]
      interval: 1s
      timeout: 5s
      retries: 10

  migrations-template:
    image: ghcr.io/a-novel/service-template/jobs/migrations:v0.0.0
    depends_on:
      postgres-template: { condition: service_healthy }
    environment:
      POSTGRES_HOST: postgres-template
      POSTGRES_PORT: "5432"
      POSTGRES_USER: "${POSTGRES_USER}"
      POSTGRES_PASSWORD: "${POSTGRES_PASSWORD}"
      POSTGRES_DATABASE: "${POSTGRES_DATABASE}"
      POSTGRES_TLS_ENABLED: "false"
    networks: [api]

  service-template:
    image: ghcr.io/a-novel/service-template/grpc:v0.0.0 # or ghcr.io/a-novel/service-template/rest:v0.0.0
    ports: ["${GRPC_PORT}:8080"] # the container always listens on 8080; map ${REST_PORT} for the rest image
    depends_on:
      postgres-template: { condition: service_healthy }
      migrations-template: { condition: service_completed_successfully }
    environment:
      POSTGRES_HOST: postgres-template
      POSTGRES_PORT: "5432"
      POSTGRES_USER: "${POSTGRES_USER}"
      POSTGRES_PASSWORD: "${POSTGRES_PASSWORD}"
      POSTGRES_DATABASE: "${POSTGRES_DATABASE}"
      POSTGRES_TLS_ENABLED: "false"
      SERVICE_TOKEN_ISSUER: "${SERVICE_TOKEN_ISSUER}"
      SERVICE_TOKEN_AUDIENCE: service-template
      SERVICE_TOKEN_CALLERS: "${SERVICE_TOKEN_CALLERS}"
    networks: [api]

networks:
  api:

volumes:
  template-postgres-data:
```

Run both servers by adding a second service that reuses the same database and migrations with the `rest` image.

### Database image

The database image packages PostgreSQL and pgBackRest on Wolfi. The container build assembles its [package manifest](./builds/database.apko.yaml) with apko, from [locks](./builds/database.apko.lock.json) that pin every package, so an unchanged image rebuilds to the same digest. Building it takes Docker or Podman alone. The image keeps PostgreSQL's standard `POSTGRES_*` initialization variables, the `uuid-ossp` extension and the volume at `/var/lib/postgresql`. Backup scheduling and repository credentials stay with the operator.

### Configuration

Every variable is read from the process environment. `SERVICE_TEMPLATE_ENV_PREFIX` prepends a prefix to every name, so the service can share an environment without collisions.

| Name                     | Description                                                                                                                                                                                                                                                                                | Images         |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------- |
| `POSTGRES_HOST`          | PostgreSQL hostname or IP address. **Required.**                                                                                                                                                                                                                                           | all            |
| `POSTGRES_PORT`          | PostgreSQL port. Defaults to `5432`.                                                                                                                                                                                                                                                       | all            |
| `POSTGRES_USER`          | PostgreSQL login role. **Required.**                                                                                                                                                                                                                                                       | all            |
| `POSTGRES_PASSWORD`      | PostgreSQL login password. **Required; inject it as a secret.**                                                                                                                                                                                                                            | all            |
| `POSTGRES_DATABASE`      | PostgreSQL database name. **Required.**                                                                                                                                                                                                                                                    | all            |
| `POSTGRES_TLS_ENABLED`   | Encrypt the PostgreSQL connection. Defaults to `true`; disable only when another trusted boundary protects the database link.                                                                                                                                                              | all            |
| `SERVICE_TOKEN_ISSUER`   | Issuer of the service tokens the servers accept, such as a GKE cluster's `https://container.googleapis.com/v1/projects/<project>/locations/<location>/clusters/<cluster>`. The servers read its keys through its OpenID discovery document, so they need egress to its host. **Required.** | `grpc`, `rest` |
| `SERVICE_TOKEN_AUDIENCE` | Audience the servers answer to. Each caller's projected token names it. **Required.**                                                                                                                                                                                                      | `grpc`, `rest` |
| `SERVICE_TOKEN_CALLERS`  | Service accounts allowed to call, comma-separated, each as `system:serviceaccount:<namespace>:<name>`. **Required.**                                                                                                                                                                       | `grpc`, `rest` |

<details>
<summary>Optional configuration (server tuning, OpenTelemetry)</summary>

gRPC tuning (images `grpc`, `standalone-grpc`):

| Name                    | Description                                                                                                            | Default |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------- |
| `GRPC_TIMEOUT_SHUTDOWN` | Graceful shutdown budget. With the 2-second telemetry flush after it, it fits Kubernetes' 30 seconds before `SIGKILL`. | `6s`    |

REST tuning (images `rest`, `standalone-rest`):

| Name                          | Description                                                                                                            | Default                          |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| `REST_MAX_REQUEST_SIZE`       | Maximum request body size, in bytes.                                                                                   | `16384` (16KiB)                  |
| `REST_CLIENT_IP_HEADER`       | Header a trusted proxy sets to the visitor IP. Set it only when every request comes through that proxy.                | TCP peer                         |
| `REST_LIVENESS_PATH`          | Ping path, which still answers during a planned downtime and skips the rate limit.                                     | `/v0/ping`                       |
| `REST_RATE_LIMITS_ENABLED`    | Rate-limit each visitor on every route but the ping. Turn off only in test stacks.                                     | `true`                           |
| `REST_RATE_LIMIT`             | Requests each visitor sends to each route, as `<requests>/<window>`.                                                   | `5/1s`                           |
| `REST_TIMEOUT_READ`           | Read timeout.                                                                                                          | `15s`                            |
| `REST_TIMEOUT_READ_HEADER`    | Header read timeout.                                                                                                   | `3s`                             |
| `REST_TIMEOUT_WRITE`          | Write timeout.                                                                                                         | `30s`                            |
| `REST_TIMEOUT_IDLE`           | Idle keep-alive timeout.                                                                                               | `60s`                            |
| `REST_TIMEOUT_REQUEST`        | Per-request timeout.                                                                                                   | `60s`                            |
| `REST_TIMEOUT_SHUTDOWN`       | Graceful shutdown budget. With the 2-second telemetry flush after it, it fits Kubernetes' 30 seconds before `SIGKILL`. | `6s`                             |
| `REST_CORS_ALLOWED_ORIGINS`   | CORS allowed origins.                                                                                                  | `*`                              |
| `REST_CORS_ALLOWED_HEADERS`   | CORS allowed headers.                                                                                                  | `*`                              |
| `REST_CORS_ALLOWED_METHODS`   | CORS allowed methods, comma-separated.                                                                                 | `HEAD,GET,POST,PUT,PATCH,DELETE` |
| `REST_CORS_ALLOW_CREDENTIALS` | CORS allow-credentials flag.                                                                                           | `false`                          |
| `REST_CORS_MAX_AGE`           | CORS max-age, in seconds.                                                                                              | `3600`                           |

Database connection pool (server images). The limits are **per process**. The database's `max_connections` has to cover every replica plus the migration job; the stock `postgres` default is 100.

| Name                      | Description                               | Default |
| ------------------------- | ----------------------------------------- | ------- |
| `POSTGRES_MAX_OPEN_CONNS` | Maximum open connections to the database. | `20`    |
| `POSTGRES_MAX_IDLE_CONNS` | Maximum connections kept open while idle. | `20`    |

Planned downtime (server images):

| Name             | Description                                                                                                                                                                                                        | Default |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| `DOWNTIME_START` | When a planned downtime starts, in RFC 3339. From then until it is removed, even past the announced end, the servers answer `503` / `UNAVAILABLE` except for ping and gRPC health, and start without the database. |         |

Service tokens (server images). The servers refuse a call unless its `X-Service-Authorization` header carries a token from an allowed caller; the required variables above configure it. The REST ping and the gRPC health service stay open for probes. Without `SERVICE_TOKEN_ISSUER`, the servers refuse to start, unless `SERVICE_ISSUER_OPTIONAL` opts a local or test stack out:

| Name                      | Description                                                                                                                                                     | Default |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| `SERVICE_ISSUER_OPTIONAL` | Start without `SERVICE_TOKEN_ISSUER`, and then take every call. For a local or test stack only: the standalone images set it, and an issuer keeps the check on. | `false` |

Logs and tracing: OpenTelemetry exports to standard output, or over OTLP/HTTP once an endpoint is set (all server images):

| Name                             | Description                                                                                                      | Default            |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------ |
| `OTEL`                           | Enable OTel tracing; the variables below pick the exporter.                                                      | `false`            |
| `OTEL_EXPORTER_OTLP_ENDPOINT`    | Base URL of the OTLP/HTTP backend. When set, traces and logs export there, and the servers write no request log. |                    |
| `OTEL_EXPORTER_OTLP_HEADERS`     | Headers each export sends, such as the backend's key. Inject it as a secret.                                     |                    |
| `OTEL_EXPORTER_OTLP_COMPRESSION` | `gzip` compresses each export.                                                                                   |                    |
| `OTEL_SERVICE_NAME`              | Service name every span and log record carries.                                                                  |                    |
| `APP_NAME`                       | Application name attached to traces and logs.                                                                    | `service-template` |

</details>

## Using the client packages

Two clients ship with the service. Each snippet is the **minimum viable call**. Your editor's intellisense, [pkg.go.dev](https://pkg.go.dev/github.com/a-novel/service-template) and the [API reference](https://a-novel.github.io/service-template) cover the full surface.

- **Go** talks gRPC, for backend services.
- **JavaScript / TypeScript** talks REST, for frontends and Node services.

### Go (gRPC)

```bash
go get github.com/a-novel/service-template
```

```go
package main

import (
	"context"
	"log"
	"os"

	"github.com/a-novel-kit/golib/grpcf"

	servicetemplate "github.com/a-novel/service-template/pkg/go"
)

func main() {
	ctx := context.Background()

	// LoadClientConfig reads SERVICE_TEMPLATE_HOST, _PORT, _TLS and _TOKEN_PATH. In production, the
	// token path names the caller's projected service token, which the server requires. Without
	// it, the client dials a local standalone image in plaintext.
	target := grpcf.LoadClientConfig(
		os.Getenv, "SERVICE_TEMPLATE", grpcf.ClientConfig{Host: "service-template", Port: 8080},
	)

	client, err := servicetemplate.NewClient(target.Address(), target.DialOptions()...)
	if err != nil {
		log.Fatal(err)
	}
	defer client.Close()

	created, err := client.ItemCreate(ctx, &servicetemplate.ItemCreateRequest{
		Name:        "My Item",
		Description: "An optional description.",
	})
	if err != nil {
		log.Fatal(err)
	}
	log.Printf("created item %s", created.GetItem().GetId())
}
```

### JavaScript / TypeScript (REST)

The package is published to GitHub Packages, which requires a Personal Access Token with the `read:packages` scope even for public packages ([why](https://github.com/orgs/community/discussions/23386#discussioncomment-3240193)). Add to `.npmrc` (project root or `$HOME`):

```ini
@a-novel:registry=https://npm.pkg.github.com
@a-novel-kit:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${YOUR_PERSONAL_ACCESS_TOKEN}
```

The client builds on `RestClient`, which its peer `@a-novel-kit/nodelib-browser` ships from 2.13.0:

```bash
pnpm add @a-novel/service-template-rest @a-novel-kit/nodelib-browser@^2.13.0
```

The constructor's second argument sends every request. In production, it adds the caller's projected service token, which the server requires:

```typescript
import { readFile } from "node:fs/promises";

import { TemplateApi, itemCreate, itemList } from "@a-novel/service-template-rest";

// The kubelet rotates the token file in place, so each request reads it again. Without a token path,
// the client calls a local standalone image, which takes every request.
const tokenPath = process.env.SERVICE_TEMPLATE_TOKEN_PATH;

const api = new TemplateApi("http://service-template:8080", async (input, init) => {
  const headers = new Headers(init?.headers);
  if (tokenPath) headers.set("X-Service-Authorization", await readFile(tokenPath, "utf8"));
  return await fetch(input, { ...init, headers });
});

const created = await itemCreate(api, "My Item", "An optional description.");
const { items, total } = await itemList(api, 10, 0);
```

## Running locally

The **standalone** images bundle a server with the migrations, which they apply on every boot. Use them for a throwaway instance without the dev toolchain, never for a deployment with several replicas.

```yaml
services:
  postgres-template:
    image: ghcr.io/a-novel/service-template/database:v0.0.0
    networks: [api]
    environment:
      POSTGRES_PASSWORD: postgres
      POSTGRES_USER: postgres
      POSTGRES_DB: postgres
      POSTGRES_HOST_AUTH_METHOD: scram-sha-256
      POSTGRES_INITDB_ARGS: --auth=scram-sha-256
    # Podman ignores the image's own check, so the dependents' wait needs this one.
    healthcheck:
      test: ["CMD", "pg_isready"]
      interval: 1s
      timeout: 5s
      retries: 10

  service-template:
    image: ghcr.io/a-novel/service-template/standalone-grpc:v0.0.0 # or standalone-rest
    ports: ["${GRPC_PORT}:8080"] # map ${REST_PORT} for the standalone-rest image
    depends_on:
      postgres-template: { condition: service_healthy }
    environment:
      POSTGRES_HOST: postgres-template
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DATABASE: postgres
      POSTGRES_TLS_ENABLED: "false"
    networks: [api]

networks:
  api:
```

## Contributing

Platform setup and the day-to-day commands live in the [developer guide](https://a-novel-kit.github.io/stack/). This repository's own concepts and local commands are in [CONTRIBUTING.md](./CONTRIBUTING.md).
