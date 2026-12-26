import { keccak_256 } from "@noble/hashes/sha3";
import { secp256k1 } from "@noble/curves/secp256k1";

const FIELD_P = BigInt("0xffffffffffffffffffffffffffffffff" + "fffffffffffffffffffffffefffffc2f");
const GX = BigInt("0x79be667ef9dcbbac55a06295ce870b07" + "029bfcdb2dce28d959f2815b16f81798");
const GY = BigInt("0x483ada7726a3c4655da4fbfc0e1108a8" + "fd17b448a68554199c47d08ffb10d4b8");
const ORDER_N = BigInt("0xfffffffffffffffffffffffffffffff" + "ebaaedce6af48a03bbfd25e8cd0364141");
const mod = (a: bigint) => { const r = a % FIELD_P; return r >= BigInt(0) ? r : r + FIELD_P; };
const modInv = (a: bigint) => {
  let result = BigInt(1), base = mod(a), exp = FIELD_P - BigInt(2);
  while (exp > BigInt(0)) {
    if (exp & BigInt(1)) result = (result * base) % FIELD_P;
    base = (base * base) % FIELD_P;
    exp >>= BigInt(1);
  }
  return result;
};

self.onmessage = (e: MessageEvent) => {
  const { prefix, suffix } = e.data as { prefix: string; suffix: string };
  const prefixNibbles = [...prefix].map((c) => parseInt(c, 16));
  const suffixNibbles = [...suffix].map((c) => parseInt(c, 16));
  const pubBytes = new Uint8Array(64);
  const write32 = (v: bigint, offset: number) => {
    for (let i = 31; i >= 0; i--) { pubBytes[offset + i] = Number(v & BigInt(255)); v >>= BigInt(8); }
  };
  const nibbleAt = (hash: Uint8Array, i: number) => {
    const b = hash[12 + (i >> 1)];
    return i % 2 === 0 ? b >> 4 : b & 15;
  };

  const seed = new Uint8Array(32);
  crypto.getRandomValues(seed);
  let priv = BigInt("0x" + [...seed].map((b) => b.toString(16).padStart(2, "0")).join("")) % (ORDER_N - BigInt("1000000000000"));
  if (priv === BigInt(0)) priv = BigInt(1);
  const startPub = secp256k1.getPublicKey(priv.toString(16).padStart(64, "0"), false);
  let X = BigInt("0x" + [...startPub.slice(1, 33)].map((b) => b.toString(16).padStart(2, "0")).join(""));
  let Y = BigInt("0x" + [...startPub.slice(33, 65)].map((b) => b.toString(16).padStart(2, "0")).join(""));
  let Z = BigInt(1);

  let delta = 0;
  let lastReport = Date.now();

  while (true) {
    const batch: { x: bigint; y: bigint; z: bigint; k: bigint }[] = [];
    for (let i = 0; i < 2048; i++) {
      batch.push({ x: X, y: Y, z: Z, k: priv });
      const z1z1 = mod(Z * Z);
      const u2 = mod(GX * z1z1);
      const s2 = mod(GY * Z % FIELD_P * z1z1);
      const h = mod(u2 - X);
      const hh = mod(h * h);
      const ii = mod(BigInt(4) * hh);
      const j = mod(h * ii);
      const r = mod(BigInt(2) * (s2 - Y));
      const v = mod(X * ii);
      const x3 = mod(r * r - j - BigInt(2) * v);
      const y3 = mod(r * (v - x3) - BigInt(2) * Y % FIELD_P * j);
      const z3 = mod(BigInt(2) * Z % FIELD_P * h);
      X = x3; Y = y3; Z = z3;
      priv = priv + BigInt(1);
    }
    const prefixProd: bigint[] = [];
    let acc = BigInt(1);
    for (const pt of batch) { acc = (acc * pt.z) % FIELD_P; prefixProd.push(acc); }
    let invAcc = modInv(acc);
    const zInvs: bigint[] = new Array(batch.length);
    for (let i = batch.length - 1; i >= 0; i--) {
      const prev = i > 0 ? prefixProd[i - 1] : BigInt(1);
      zInvs[i] = (invAcc * prev) % FIELD_P;
      invAcc = (invAcc * batch[i].z) % FIELD_P;
    }
    for (let i = 0; i < batch.length; i++) {
      const pt = batch[i];
      const zi = zInvs[i];
      const zi2 = (zi * zi) % FIELD_P;
      const ax = (pt.x * zi2) % FIELD_P;
      const ay = (pt.y * zi2 % FIELD_P * zi) % FIELD_P;
      write32(ax, 0);
      write32(ay, 32);
      const hash = keccak_256(pubBytes);
      delta++;
      let match = true;
      for (let n = 0; n < prefixNibbles.length; n++) if (nibbleAt(hash, n) !== prefixNibbles[n]) { match = false; break; }
      if (match) for (let n = 0; n < suffixNibbles.length; n++) if (nibbleAt(hash, 40 - suffixNibbles.length + n) !== suffixNibbles[n]) { match = false; break; }
      if (match) {
        (self as any).postMessage({ type: "found", privateKey: "0x" + pt.k.toString(16).padStart(64, "0"), delta });
        return;
      }
    }
    if (Date.now() - lastReport > 250) {
      lastReport = Date.now();
      (self as any).postMessage({ type: "progress", delta });
      delta = 0;
    }
  }
};
