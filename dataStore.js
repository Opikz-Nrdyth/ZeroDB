// dataStore.js
import { v4 as uuidv4 } from "uuid";

class DataStore {
  constructor() {
    this.bigBoxes = new Map();
  }

  createBigBox(ownerPubKey) {
    const id = uuidv4();
    this.bigBoxes.set(id, {
      id,
      ownerPubKey,
      smallBoxes: new Map(),
    });
    return id;
  }

  createSmallBox(bigBoxId, schema) {
    const bigBox = this.bigBoxes.get(bigBoxId);
    if (!bigBox) throw new Error("BigBox not found");
    const id = uuidv4();
    bigBox.smallBoxes.set(id, {
      id,
      schema,
      rows: [],
    });
    return id;
  }

  insertRow(bigBoxId, smallBoxId, row) {
    const bigBox = this.bigBoxes.get(bigBoxId);
    if (!bigBox) throw new Error("BigBox not found");
    const smallBox = bigBox.smallBoxes.get(smallBoxId);
    if (!smallBox) throw new Error("SmallBox not found");
    const obj = { ...row, createdAt: new Date().toISOString() };
    smallBox.rows.push(obj);
    return obj;
  }

  getRows(bigBoxId, smallBoxId) {
    const bigBox = this.bigBoxes.get(bigBoxId);
    if (!bigBox) throw new Error("BigBox not found");
    const smallBox = bigBox.smallBoxes.get(smallBoxId);
    if (!smallBox) throw new Error("SmallBox not found");
    return smallBox.rows.slice(); // return copy
  }

  getSummary() {
    const out = [];
    for (const [bigBoxId, bigBox] of this.bigBoxes.entries()) {
      out.push({
        bigBoxId,
        ownerPubKey: bigBox.ownerPubKey,
        smallBoxCount: bigBox.smallBoxes.size,
      });
    }
    return out;
  }

  exportDump() {
    const dump = [];
    for (const [bigBoxId, bigBox] of this.bigBoxes.entries()) {
      const smallBoxes = [];
      for (const [smallBoxId, smallBox] of bigBox.smallBoxes.entries()) {
        smallBoxes.push({
          id: smallBoxId,
          schema: smallBox.schema,
          rows: smallBox.rows.slice(),
        });
      }
      dump.push({
        id: bigBoxId,
        ownerPubKey: bigBox.ownerPubKey,
        smallBoxes,
      });
    }
    return dump;
  }

  importDump(dump) {
    for (const bb of dump) {
      if (!this.bigBoxes.has(bb.id)) {
        this.bigBoxes.set(bb.id, {
          id: bb.id,
          ownerPubKey: bb.ownerPubKey,
          smallBoxes: new Map(),
        });
      }
      const localBig = this.bigBoxes.get(bb.id);
      for (const sb of bb.smallBoxes) {
        if (!localBig.smallBoxes.has(sb.id)) {
          localBig.smallBoxes.set(sb.id, {
            id: sb.id,
            schema: sb.schema,
            rows: sb.rows.slice(),
          });
        } else {
          // merge rows (append if createdAt not exists) - simple dedupe by createdAt+JSON
          const localRows = localBig.smallBoxes.get(sb.id).rows;
          const seen = new Set(localRows.map((r) => JSON.stringify(r)));
          for (const r of sb.rows) {
            const key = JSON.stringify(r);
            if (!seen.has(key)) {
              localRows.push(r);
            }
          }
        }
      }
    }
  }

  importMetadata(metaArray) {
    for (const m of metaArray) {
      if (!this.bigBoxes.has(m.bigBoxId)) {
        this.bigBoxes.set(m.bigBoxId, {
          id: m.bigBoxId,
          ownerPubKey: m.ownerPubKey,
          smallBoxes: new Map(),
        });
      }
    }
  }
}

export const dataStore = new DataStore();
