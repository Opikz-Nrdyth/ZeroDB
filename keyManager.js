import * as secp from "noble-secp256k1";

export function generatePrivateKey() {
  return Buffer.from(secp.utils.randomPrivateKey()).toString("hex");
}

export function getPublicKey(privateKey) {
  return Buffer.from(secp.getPublicKey(privateKey)).toString("hex");
}

export async function signMessage(privateKey, message) {
  return secp.sign(message, privateKey);
}

export async function verifySignature(publicKey, message, signature) {
  return secp.verify(signature, message, publicKey);
}
