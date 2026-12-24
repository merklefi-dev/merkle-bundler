declare const GPUBufferUsage: any;
declare const GPUMapMode: any;
import { ethers } from "ethers";
import { GPU_SHADER } from "./gpu-shader";

const THREADS = 65536;

function pointLimbs(scalar: bigint): number[] {
  const key = "0x" + scalar.toString(16).padStart(64, "0");
  const pub = new ethers.SigningKey(key).publicKey;
  const x = pub.slice(4, 68);
  const y = pub.slice(68, 132);
  const limbs = (hex: string) => {
    const words: number[] = [];
    for (let i = 0; i < 8; i++) words.push(parseInt(hex.slice(i * 8, i * 8 + 8), 16) >>> 0);
    return words.reverse();
  };
  return [...limbs(x), ...limbs(y), 1, 0, 0, 0, 0, 0, 0, 0];
}

export async function grindGpu(
  prefix: string,
  suffix: string,
  onBatch: (delta: number) => void,
  shouldStop: () => boolean,
): Promise<string | null> {
  const gpu = (navigator as any).gpu;
  if (!gpu) throw new Error("WebGPU not available");
  const adapter = await gpu.requestAdapter({ powerPreference: "high-performance" });
  if (!adapter) throw new Error("No WebGPU adapter");
  const device = await adapter.requestDevice({ requiredLimits: { maxStorageBuffersPerShaderStage: Math.min(16, adapter.limits.maxStorageBuffersPerShaderStage) } });

  const module = device.createShaderModule({ code: GPU_SHADER });
  const info = await module.getCompilationInfo();
  const errors = info.messages.filter((m: any) => m.type === "error");
  if (errors.length) throw new Error(errors[0].message);
  const pipeline = await device.createComputePipelineAsync({ layout: "auto", compute: { module, entryPoint: "main" } });

  const mk = (size: number) => device.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST });
  const outBuf = mk(96);
  const stateBuf = mk(THREADS * 24 * 4);
  const prefA = mk(THREADS * 8 * 4);
  const prefB = mk(THREADS * 8 * 4);
  const suffA = mk(THREADS * 8 * 4);
  const suffB = mk(THREADS * 8 * 4);
  const invBuf = mk(32);
  const resultBuf = mk(8);
  const readBuf = device.createBuffer({ size: 32, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });

  const rand = new Uint8Array(32);
  crypto.getRandomValues(rand);
  rand[0] &= 0x3f;
  rand[31] |= 1;
  let base = 0n;
  for (const b of rand) base = (base << 8n) | BigInt(b);

  const prefixVal = prefix ? parseInt(prefix, 16) : 0;
  const suffixVal = suffix ? parseInt(suffix, 16) : 0;

  const makeBind = (mode: number, offset: number, point: number[], bit: number) => {
    const params = new Uint32Array(32);
    params[0] = mode;
    params[1] = offset;
    params[2] = THREADS;
    params[3] = prefix.length;
    params[4] = suffix.length;
    params[5] = prefixVal;
    params[6] = suffixVal;
    params.set(point, 7);
    params[31] = bit;
    const p = device.createBuffer({ size: 128, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(p, 0, params);
    return device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [
        { binding: 1, resource: { buffer: outBuf } },
        { binding: 2, resource: { buffer: stateBuf } },
        { binding: 3, resource: { buffer: prefA } },
        { binding: 4, resource: { buffer: prefB } },
        { binding: 5, resource: { buffer: suffA } },
        { binding: 6, resource: { buffer: suffB } },
        { binding: 7, resource: { buffer: invBuf } },
        { binding: 8, resource: { buffer: p } },
        { binding: 9, resource: { buffer: resultBuf } },
      ],
    });
  };

  const zeroPoint = new Array(24).fill(0);
  const scanBinds: any[] = [];
  let a = true;
  for (let offset = 1; offset < THREADS; offset *= 2) { scanBinds.push(makeBind(a ? 1 : 2, offset, zeroPoint, 0)); a = !a; }
  a = true;
  for (let offset = 1; offset < THREADS; offset *= 2) { scanBinds.push(makeBind(a ? 3 : 4, offset, zeroPoint, 0)); a = !a; }
  scanBinds.push(makeBind(5, 0, zeroPoint, 0));
  scanBinds.push(makeBind(6, 0, zeroPoint, 0));

  const initBinds: any[] = [makeBind(0, 0, pointLimbs(base), 0)];
  for (let bit = 0; bit < 16; bit++) initBinds.push(makeBind(8, 0, pointLimbs(1n << BigInt(bit)), bit));
  const stepBind = makeBind(7, 0, pointLimbs(BigInt(THREADS)), 0);
  const firstBinds = [...initBinds, ...scanBinds];
  const batchBinds = [stepBind, ...scanBinds];

  const submit = (binds: any[]) => {
    const enc = device.createCommandEncoder();
    for (const b of binds) {
      const pass = enc.beginComputePass();
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, b);
      pass.dispatchWorkgroups(THREADS / 64);
      pass.end();
    }
    device.queue.submit([enc.finish()]);
  };

  let batchIndex = 0;
  while (!shouldStop()) {
    submit(batchIndex === 0 ? firstBinds : batchBinds);
    await device.queue.onSubmittedWorkDone();
    onBatch(THREADS);
    if (batchIndex < 3) {
      const dbg = device.createCommandEncoder();
      dbg.copyBufferToBuffer(outBuf, 0, readBuf, 0, 32);
      device.queue.submit([dbg.finish()]);
      await readBuf.mapAsync(GPUMapMode.READ);
      const limbs = new Uint32Array(readBuf.getMappedRange().slice(0, 32));
      readBuf.unmap();
      const axHex = Array.from(limbs).reverse().map((w) => w.toString(16).padStart(8, "0")).join("");
      console.log("GPUDBG batch", batchIndex, "base", base.toString(16).padStart(64, "0"), "ax", axHex);
    }
    const enc = device.createCommandEncoder();
    enc.copyBufferToBuffer(resultBuf, 0, readBuf, 0, 8);
    device.queue.submit([enc.finish()]);
    await readBuf.mapAsync(GPUMapMode.READ);
    const res = new Uint32Array(readBuf.getMappedRange().slice(0, 8));
    readBuf.unmap();
    if (res[0] === 1) {
      const scalar = base + BigInt(res[1]) + BigInt(batchIndex) * BigInt(THREADS);
      return "0x" + scalar.toString(16).padStart(64, "0");
    }
    batchIndex++;
  }
  return null;
}

