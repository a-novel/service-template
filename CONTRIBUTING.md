# Contributing to service-template

The template is the fork target of every new A-Novel backend service. It stores `item` records, each a name with an optional description, behind create, read, list, update and delete operations. The `item` resource has no feature of its own and exists to be replaced. Every layer, both APIs and both client packages work end to end, so a fork starts from running code.

The template serves a **private gRPC API** (`cmd/grpc`), for traffic between services on a private network, and a **REST API** (`cmd/rest`). Both admit only the callers their service tokens allow.

This document covers what is specific to the template. The [README](./README.md) covers forking, deploying and calling it. The [developer guide](https://a-novel-kit.github.io/stack/) covers platform setup and daily commands, and [Services](https://a-novel-kit.github.io/stack/architecture/services) explains the layers every service shares. The template tracks the services' conventions, so a change that sets or changes a convention in a service ships with the matching template change, in a pull request opened alongside it.

---

## Shared practices

The template follows the practices every A-Novel service shares. Read the page for the part you change:

| You change                         | Read                                                                         |
| ---------------------------------- | ---------------------------------------------------------------------------- |
| Go code in any layer               | [Go services](https://a-novel-kit.github.io/stack/practices/go-services)     |
| Go tests                           | [Go testing](https://a-novel-kit.github.io/stack/practices/go-testing)       |
| A DAO query                        | [SQL](https://a-novel-kit.github.io/stack/practices/sql)                     |
| A migration                        | [Migrations](https://a-novel-kit.github.io/stack/practices/migrations)       |
| `openapi.yaml`                     | [REST API](https://a-novel-kit.github.io/stack/practices/rest-api)           |
| A `.proto` file                    | [Protobuf](https://a-novel-kit.github.io/stack/practices/proto)              |
| `pkg/js`                           | [JavaScript client](https://a-novel-kit.github.io/stack/practices/js-client) |
| A Dockerfile or the database image | [Containers](https://a-novel-kit.github.io/stack/practices/containers)       |
| A compose file in `builds/`        | [Compose](https://a-novel-kit.github.io/stack/practices/compose)             |

A change reaches `master` through a [pull request](https://a-novel-kit.github.io/stack/process/pull-requests).

---

## Running it locally

The `a-novel` daemon skips the template, so start it with Podman Compose. Set the host ports on the first lines.

```bash
POSTGRES_PORT=5432
REST_PORT=8080
GRPC_PORT=8081

export POSTGRES_PORT REST_PORT GRPC_PORT
podman compose -p service-template -f builds/podman-compose.yaml --profile rest --profile grpc up -d --build
```

A fork is a service the daemon runs, so it starts with `a-novel run start <service>/rest` instead.

Check that both servers answer:

```bash
curl "http://localhost:$REST_PORT/v0/ping"
curl "http://localhost:$REST_PORT/v0/healthcheck"
grpcurl -plaintext "localhost:$GRPC_PORT" anovel.template.v0.StatusService/Status
```

The `item` routes and RPCs are the placeholder a fork replaces. Their shapes are in [`openapi.yaml`](./openapi.yaml) and [`internal/models/proto/anovel/template/v0/`](./internal/models/proto/anovel/template/v0/).

Stop the stack and drop its database when you are done:

```bash
podman compose -p service-template -f builds/podman-compose.yaml --profile rest --profile grpc down --volumes
```

---

## What the template does differently

The template deploys nothing, so no database has applied its migrations. Change its schema by editing the initial migration in place. A second migration that only patches the first would reach every fork and serve no purpose there. The template changes its API contract in place too.

CI follows suit. When `github.event.repository.is_template` is true, `main.yaml` skips the append-only check of the migrations and their schema snapshots, and buf's breaking check, so an in-place edit needs no override label. A fork is no template repository, so both checks run there.

After a schema edit, regenerate the schema snapshots. `pnpm generate` reruns the migration roundtrip test with `GOLIB_UPDATE_SNAPSHOTS=1`, which records them against a live database. Start the stack as [Running it locally](#running-it-locally) shows, then run it with that database's credentials:

```bash
POSTGRES_HOST=localhost POSTGRES_USER=postgres POSTGRES_PASSWORD=postgres \
  POSTGRES_DATABASE=postgres POSTGRES_TLS_ENABLED=false pnpm generate
```

---

## Transactions

Each `item` operation writes once, so none of them takes a `transaction.Transactor`. A fork whose operation writes several rows runs them in one transaction, as [Go services](https://a-novel-kit.github.io/stack/practices/go-services) describes.

---

## Code license

The copyrightable source code that the Licensor owns in this repository is released under [RPL-1.5](LICENSE). [NOTICE.md](NOTICE.md) names the Licensor and holds the License Notice and the licensing history.

## Contributor agreement

Before submitting a contribution for inclusion in an official A-Novel repository, review the [Contributor License Agreement](CLA.md). The Project Owner may require a signed individual or corporate agreement before accepting the contribution. A pull request, a checkbox or a signed-off commit does not replace that signature.

If you developed the contribution for an employer or a client, or it includes third-party material, make sure you may grant the rights in the agreement, and disclose any third-party license terms.

The agreement gives the Project Owner additional rights over accepted contributions, including proprietary relicensing where lawful. It changes neither the RPL-1.5 license of public releases nor anything for the maintainers of independent forks who have not signed it.

## Submitting changes

1. Open an issue or pull request describing the proposed change.
2. Identify any incorporated third-party material and its license notices.
3. When asked, sign the agreement and identify your GitHub account, the repository and the pull request or commit it covers.
4. Keep existing copyright and license notices intact.

The Project Owner records signatures and matches them to accepted pull requests or commits. GitHub neither executes nor validates the agreement.

---

## Questions?

[Open an issue](https://github.com/a-novel/service-template/issues) with logs and environment details.
