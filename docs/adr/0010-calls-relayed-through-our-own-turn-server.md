---
status: accepted
---

# Calls relayed through our own TURN server

Every Call uses `iceTransportPolicy: 'relay'`: both peers send their media only through the coturn server on the VPS, never directly to each other. coturn is the only ICE server, for STUN and TURN; no third-party STUN server is configured. A direct peer-to-peer path would reveal each user's public IP address to the other, which gives away their town and provider, more than the neighbourhood-level Location Matcha promises (R-PROF-07, ADR 0003). Decided in issue 39.

## Considered Options

- **Direct peer-to-peer with TURN as fallback** (the WebRTC default): less load on the VPS and lower latency, but the other user reads the IP from the ICE candidates, a privacy leak on a dating site.
- **Public STUN servers** (Google and the like): a third party learns who calls, and they are useless once every Call is relayed.

## Consequences

- All media flows through the VPS: about 1 to 2 Mb/s each way per video Call. The UDP relay range bounds the number of simultaneous Calls.
- A Call fails if coturn is down. `monitor.sh` checks it, and the development Compose runs coturn too, so the relay-only path is the one tested.
- coturn runs with host networking, outside the Traefik edge (ADR 0009), with its own ufw rules.
