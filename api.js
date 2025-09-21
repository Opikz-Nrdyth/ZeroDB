// api.js
import express from "express";
import bodyParser from "body-parser";
import { dataStore } from "./dataStore.js";
import { generatePrivateKey, getPublicKey } from "./keyManager.js";

export function createApiServer(p2p) {
  const app = express();
  app.use(bodyParser.json());

  // Create BigBox
  app.post("/bigbox", (req, res) => {
    const { ownerPubKey } = req.body;
    if (!ownerPubKey)
      return res.status(400).json({ error: "ownerPubKey required" });
    const bigBoxId = dataStore.createBigBox(ownerPubKey);

    // broadcast NEW_BIGBOX metadata
    p2p.broadcast({
      type: "NEW_BIGBOX",
      payload: { bigBoxId, ownerPubKey },
    });

    return res.json({ bigBoxId });
  });

  // Create SmallBox
  app.post("/smallbox/:bigBoxId", (req, res) => {
    const { schema } = req.body;
    const { bigBoxId } = req.params;
    try {
      const smallBoxId = dataStore.createSmallBox(bigBoxId, schema);

      // broadcast NEW_SMALLBOX metadata
      p2p.broadcast({
        type: "NEW_SMALLBOX",
        payload: { bigBoxId, smallBoxId, schema },
      });

      return res.json({ smallBoxId });
    } catch (e) {
      return res.status(400).json({ error: e.message });
    }
  });

  // Insert row (expects plain object; signature layer can be added later)
  app.post("/data/:bigBoxId/:smallBoxId", (req, res) => {
    const { bigBoxId, smallBoxId } = req.params;
    try {
      const row = dataStore.insertRow(bigBoxId, smallBoxId, req.body);

      // broadcast INSERT event (full row)
      p2p.broadcast({
        type: "INSERT",
        payload: { bigBoxId, smallBoxId, row },
      });

      return res.json({ row });
    } catch (e) {
      return res.status(400).json({ error: e.message });
    }
  });

  // status (summary)
  app.get("/status", (req, res) => {
    const summary = dataStore.getSummary();
    return res.json({
      bigBoxCount: summary.length,
      bigBoxes: summary,
    });
  });

  // dump full data (for full sync or debugging)
  app.get("/dump", (req, res) => {
    return res.json(dataStore.exportDump());
  });

  // connect to peer (HTTP endpoint to ask this node to connect to ws://host:port)
  app.post("/connect", (req, res) => {
    const { peer } = req.body; // e.g. "ws://localhost:6001"
    if (!peer)
      return res.status(400).json({ error: "peer required (ws://...)" });
    try {
      p2p.connectToPeer(peer);
      return res.json({ status: "connecting", peer });
    } catch (e) {
      return res.status(500).json({ error: e.message });
    }
  });

  app.post("/keys/generate", async (req, res) => {
    const privateKey = generatePrivateKey();
    const publicKey = getPublicKey(privateKey);
    res.json({ privateKey, publicKey });
  });

  app.post("/keys/pub", async (req, res) => {
    const { privateKey } = req.body;
    if (!privateKey)
      return res.status(400).json({ error: "privateKey required" });
    try {
      const publicKey = getPublicKey(privateKey);
      res.json({ publicKey });
    } catch (e) {
      res.status(400).json({ error: "invalid privateKey" });
    }
  });

  return app;
}
