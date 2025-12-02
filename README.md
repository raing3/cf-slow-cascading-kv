# cf-slow-cascading-kv

## Overview

We have a worker which is doing cascading KV reads as part of assembling a HTML response consisting of
deeply nested ESI content.

The code in this repo shows a simple reproduction of the problem we are having. Effectively KV reads are cold
faster than expected. Resulting in KV `.get` calls going from ~5ms -> ~300ms (Australia). This is despite long
`cacheTtl` and content being requested from the same CF colo for all requests in the reproduction steps.

The cold reads are destroying response time, a single cold KV read is detrimental but the
cascading nature of this makes it even more painful.

## Setup steps

1. Install dependencies: `npm i`
2. Create/update KV id in `wrangler.jsonc` to a valid/empty KV store
3. Deploy the worker: `npm run deploy`
4. Populate the KV with data: `GET https://cf-slow-cascading-kv.<subdomain>.workers.dev/setup`

## Reproduction steps

1. Request the KV data: `GET https://cf-slow-cascading-kv.<subdomain>.workers.dev/query`
	a. KV reads may be hot or cold. But this should populate local KV cache to be hot for future reads.
2. Immediately request the KV data: `GET https://cf-slow-cascading-kv.<subdomain>.workers.dev/query`
	a. KV reads should be hot.
3. Wait ~10 minutes
4. Request the KV data: `GET https://cf-slow-cascading-kv.<subdomain>.workers.dev/query`
   a. Some KV reads will likely be cold. Despite a 1 hour `cacheTtl` and hitting the same CF colo.

## Questions

1. What causes a KV read to become cold? We have a 1 hour `cacheTtl` on our KV `.get` calls but
   the reads become cold earlier than that TTL for the same CF colo.
2. Is there anything additional to `cacheTtl` we can do when reading/writing to the KV entry to
   avoid the read becoming cold?
