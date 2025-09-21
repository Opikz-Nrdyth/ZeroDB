// index.js
import { HTTP_PORT, P2P_PORT } from "./config.js";
import { P2P } from "./p2p.js";
import { dataStore } from "./dataStore.js";
import { createApiServer } from "./api.js";
import fetch from "node-fetch"; // optional, not used in core flow but handy

// init p2p
const p2p = new P2P(P2P_PORT);

// message handler
function handleP2PMessage(msg, ws) {
  const { type, payload } = msg;
  switch (type) {
    case "REQUEST_METADATA": {
      // send metadata summary back on this socket only
      const summary = dataStore.getSummary();
      p2p._send(ws, { type: "METADATA", payload: summary });
      break;
    }
    case "METADATA": {
      // payload is array of { bigBoxId, ownerPubKey, smallBoxCount }
      dataStore.importMetadata(payload);
      console.log(
        "Imported METADATA from peer. Summary count:",
        payload.length
      );
      break;
    }
    case "NEW_BIGBOX": {
      // another peer created bigbox => add placeholder metadata
      const { bigBoxId, ownerPubKey } = payload;
      dataStore.importMetadata([{ bigBoxId, ownerPubKey }]);
      console.log("NEW_BIGBOX received:", bigBoxId);
      break;
    }
    case "NEW_SMALLBOX": {
      // when smallbox created we add smallBox metadata (create smallBox placeholder)
      const { bigBoxId, smallBoxId, schema } = payload;
      // ensure bigBox exists
      if (!dataStore.bigBoxes.has(bigBoxId)) {
        dataStore.importMetadata([
          { bigBoxId, ownerPubKey: payload.ownerPubKey || null },
        ]);
      }
      // create smallBox placeholder only if doesn't exist
      const big = dataStore.bigBoxes.get(bigBoxId);
      if (big && !big.smallBoxes.has(smallBoxId)) {
        big.smallBoxes.set(smallBoxId, { id: smallBoxId, schema, rows: [] });
      }
      console.log("NEW_SMALLBOX received:", smallBoxId, "in", bigBoxId);
      break;
    }
    case "INSERT": {
      // payload: { bigBoxId, smallBoxId, row }
      try {
        // try to insert; if bigbox or smallbox not exist create placeholders
        if (!dataStore.bigBoxes.has(payload.bigBoxId)) {
          // create placeholder bigBox with unknown ownerPubKey
          dataStore.importMetadata([
            { bigBoxId: payload.bigBoxId, ownerPubKey: null },
          ]);
        }
        const big = dataStore.bigBoxes.get(payload.bigBoxId);
        if (!big.smallBoxes.has(payload.smallBoxId)) {
          big.smallBoxes.set(payload.smallBoxId, {
            id: payload.smallBoxId,
            schema: null,
            rows: [],
          });
        }
        // Insert row but avoid duplicate by exact JSON match
        const existing = big.smallBoxes.get(payload.smallBoxId).rows;
        const key = JSON.stringify(payload.row);
        const seen = new Set(existing.map((r) => JSON.stringify(r)));
        if (!seen.has(key)) {
          big.smallBoxes.get(payload.smallBoxId).rows.push(payload.row);
          console.log("INSERT synced from peer:", payload.row);
        }
      } catch (e) {
        console.error("Error applying INSERT from peer:", e.message);
      }
      break;
    }
    default:
      console.log("Unknown P2P message type:", type);
  }
}

// start P2P
p2p.startServer(handleP2PMessage);

// create HTTP api and start
const app = createApiServer(p2p);
app.listen(HTTP_PORT, () => {
  console.log(`HTTP server running on http://localhost:${HTTP_PORT}`);
});
