import React, { useState, useRef } from "react";
import { Card } from "./shared";
export default function ImageComparison({ image }) {
  const [result, setResult] = useState(""),
    [busy, setBusy] = useState(false);
  const output = useRef();
  async function compare(file) {
    if (!file) return;
    setBusy(true);
    setResult("");
    let first, last;
    try {
      if (
        file.size > 5242880 ||
        !["image/png", "image/jpeg", "image/webp"].includes(file.type)
      )
        throw Error("Select a PNG, JPEG or WebP up to 5 MB.");
      first = await createImageBitmap(file);
      last = await createImageBitmap(image);
      if (first.width !== last.width || first.height !== last.height)
        throw Error("Images must have matching pixel dimensions.");
      const canvas = output.current;
      if (!canvas) return;
      const scale = Math.min(1, 1024 / Math.max(first.width, first.height));
      const w = (canvas.width = Math.max(1, Math.round(first.width * scale))),
        h = (canvas.height = Math.max(1, Math.round(first.height * scale)));
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      function read(img) {
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        return ctx.getImageData(0, 0, w, h);
      }
      const before = read(first).data,
        after = read(last);
      const values = after.data;
      let changed = 0;
      for (let i = 0; i < values.length; i += 4) {
        const diff =
          (Math.abs(before[i] - values[i]) +
            Math.abs(before[i + 1] - values[i + 1]) +
            Math.abs(before[i + 2] - values[i + 2])) /
          3;
        if (diff > 45) {
          changed++;
          values[i] = 239;
          values[i + 1] = 68;
          values[i + 2] = 68;
          values[i + 3] = 255;
        }
      }
      ctx.putImageData(after, 0, 0);
      setResult(
        ((100 * changed) / (w * h)).toFixed(1) +
          "% of sampled pixels changed. Red marks visual differences only.",
      );
    } catch (e) {
      setResult(e.message);
      if (output.current) output.current.width = 0;
    } finally {
      first?.close();
      last?.close();
      setBusy(false);
    }
  }
  return (
    <Card className="p-5 mt-5">
      <h2 className="font-semibold">Compare before and after</h2>
      <p className="text-sm mt-2 mb-3">
        Choose an aligned earlier view of the same scene. Comparison runs in
        your browser. Changes in lighting, clouds or alignment can appear as
        differences. This is not a damage percentage.
      </p>
      <input
        aria-label="Earlier image"
        className="text-sm max-w-full"
        disabled={busy}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => compare(e.target.files[0])}
      />
      <p role="status" className="text-sm mt-3">
        {busy ? "Comparing…" : result}
      </p>
      <canvas ref={output} width="0" className="max-w-full rounded-xl mt-3" />
    </Card>
  );
}
