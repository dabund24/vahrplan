# How Vahrplan resolves Transitous stations

Consider a diagram for A → B → C. Both searches need to refer to the same B. Routing to any stop within a radius could end the first leg at one stop and start the next at another, without accounting for the walk between them. Vahrplan keeps the selected station as the routing endpoint.

## What travels with a search

Treat the ID from `/locations` as opaque. Pass it unchanged to `/location` or use it as a stop in a diagram search. For Transitous stations, [the encoder](../src/lib/motisStation.ts) stores the last known MOTIS ID, name, latitude and longitude in a versioned string like this one.

```text
station:v1:{"id":"feed_42","name":"West","lat":50.1,"lon":8.6}
```

`/location` reads the saved name and coordinates locally. This lets another browser display the stop before planning a journey. The extra fields make diagram URLs longer and are visible to anyone with the link.

Existing station bookmarks already store these fields. The search form builds the ID when the user selects a bookmark or a cached suggestion. Loading the page never rewrites saved stations. A bare MOTIS ID still works while it is valid, but an expired ID alone cannot identify a replacement. Addresses, points of interest and journey refresh tokens keep their existing formats.

## When the server retries

1. [The MOTIS adapter](../src/lib/server/journey-data/motis/MotisDataService.ts) plans the journey with the last known IDs. When they work, the server makes no extra requests. An empty itinerary list alone never triggers recovery.
2. On a 404, [the resolver](../src/lib/server/journey-data/motis/resolveStation.ts) checks both endpoints that carry station data in parallel. On a successful response, it checks only an endpoint whose stop ID is missing or whose name **and** coordinates disagree with the saved station. It compares the requested endpoints, since a boarding platform may legitimately differ.
3. For each suspect endpoint, the resolver asks for up to ten stops at the saved coordinates. It keeps exact matches on name, latitude and longitude and counts distinct IDs. Repeated rows for one ID count once. With zero or multiple matching IDs, Vahrplan asks the user to select the station again.
4. If an ID changed, the server retries once with the original search options and checks both endpoints again. Each upstream call counts against the service quota. Rate limits and outages propagate to the caller.

Each MOTIS service instance remembers up to 256 verified replacements for five minutes to speed up pagination and repeated searches. Every plan still checks the returned endpoints. Restarting the server simply clears those entries.

The match is intentionally conservative. A move, a rename or a missing result can require manual selection. If two stops share a name and coordinates and one disappears, the remaining data may be insufficient to tell them apart.

## Checking the behavior

After [setting up the project](../README.md#build-with-npm), run the focused tests from the repository root.

```sh
npm test -- tests/unit/journey-data-service/motis/stations.test.ts tests/unit/bookmarks/locationBookmarks.test.ts tests/unit/apiClient/getLocations.test.ts tests/unit/fetchJourneys.test.ts
```

The [station tests](../tests/unit/journey-data-service/motis/stations.test.ts) simulate timetable changes with a mocked MOTIS client. They exercise the full path from station suggestions to planning, including ambiguous matches, pagination, quota errors and failed retries. They make no requests to the public Transitous service.
