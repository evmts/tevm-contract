#!/usr/bin/env python3
"""Refresh data/registry.json from anonymous npm registry metadata.

The checked-in snapshot is what the videos show. Running this replaces it with
today's figures, after which check.py fails until the state scenes are revised.
"""
import datetime
import json
import pathlib
import urllib.parse
import urllib.request

REGISTRY = "https://registry.npmjs.org/"
PACKAGE = "@tevm/contract"
FAMILY = """tevm @tevm/actions @tevm/base-bundler @tevm/bundler-cache @tevm/compiler @tevm/config
@tevm/decorators @tevm/errors @tevm/esbuild-plugin @tevm/ethers @tevm/memory-client @tevm/node
@tevm/precompiles @tevm/predeploys @tevm/runtime @tevm/test-matchers @tevm/ts-plugin @tevm/utils
@tevm/viem""".split()
ALTERNATIVES = ["viem", "abitype", "ethers", "web3", "typechain"]


def fetch(path):
    with urllib.request.urlopen(REGISTRY + path, timeout=60) as response:
        return json.load(response)


def metadata(name):
    return fetch(urllib.parse.quote(name, safe="@"))


def popularity(name):
    query = urllib.parse.urlencode({"text": name, "size": 20})
    for hit in fetch("-/v1/search?" + query)["objects"]:
        if hit["package"]["name"] == name:
            return {
                "monthly": hit["downloads"]["monthly"],
                "weekly": hit["downloads"]["weekly"],
                "dependents": int(hit["dependents"]),
                "index_updated": hit["updated"][:10],
            }
    return None


def main():
    doc = metadata(PACKAGE)
    times = {k: v for k, v in doc["time"].items() if k in doc["versions"]}
    by_year = {}
    for stamp in times.values():
        by_year[stamp[:4]] = by_year.get(stamp[:4], 0) + 1
    dependents, not_declared = {}, []
    for name in FAMILY:
        item = metadata(name)
        latest = item["dist-tags"]["latest"]
        needs = item["versions"][latest].get("dependencies", {}).get(PACKAGE)
        if needs:
            dependents[name] = {"latest": latest, "published": item["time"][latest][:10], "range": needs}
        else:
            not_declared.append(name)
    alternatives = {}
    for name in ALTERNATIVES:
        item = metadata(name)
        latest = item["dist-tags"]["latest"]
        alternatives[name] = {"latest": latest, "published": item["time"][latest][:10], "npm": popularity(name)}
    latest = doc["dist-tags"]["latest"]
    out = {
        "retrieved": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%MZ"),
        "package": PACKAGE,
        "latest": latest,
        "latest_published": times[latest][:10],
        "first_published": min(times.values())[:10],
        "versions": len(times),
        "versions_by_year": dict(sorted(by_year.items())),
        "releases_2026": {k: v[:10] for k, v in times.items() if v.startswith("2026")},
        "npm": popularity(PACKAGE),
        "family_checked": len(FAMILY),
        "family_dependents": dependents,
        "family_not_declared": not_declared,
        "alternatives": alternatives,
    }
    path = pathlib.Path(__file__).parent / "data" / "registry.json"
    path.write_text(json.dumps(out, indent=2) + "\n")
    print(json.dumps(out, indent=2))


if __name__ == "__main__":
    main()
