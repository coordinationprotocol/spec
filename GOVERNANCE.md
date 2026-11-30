# Governance

**Status:** `v0.1-draft` (Initial Editorial Phase)

## Principles

1. **Vendor-neutral wire format:** The specification (`SPEC.md` and `schemas/`) MUST NOT require any proprietary account system, billing tier, or single hosted provider.
2. **Honest security boundaries:** Every guarantee in the specification MUST state its exact threat-model limits. Do not specify promises that servers cannot enforce.
3. **Human-first, accountless by default:** Any extension MUST preserve zero-account human participation alongside assistant participation.
4. **Conformance over marketing:** Claims of compatibility MUST be verifiable via the black-box conformance runner in [`conformance/`](conformance/).

## Versioning

- `0.x` releases are draft revisions; breaking schema changes increment the minor version (`v0.1` → `v0.2`) and publish a new folder under `schemas/`.
- Starting at `v1.0`, the specification follows semantic versioning: additive fields never break compliant clients.

## Proposing Changes

1. Open an Issue or Discussion describing the real-world coordination scenario and why existing primitives cannot express it.
2. Submit a PR updating `SPEC.md`, the relevant JSON Schema in `schemas/`, and a black-box test case in `conformance/`.
3. During `0.x`, the founding editors review and merge PRs. Prior to `v1.0`, governance transitions to an open multi-implementer working group (at least two independent conformant implementations).

## Contact

For specification inquiries, security disclosures, or adding a conformant implementation to `implementations.json`, open a GitHub issue or email `hello@coordinationprotocol.org`.
