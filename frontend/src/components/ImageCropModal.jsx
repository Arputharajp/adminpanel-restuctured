import React, { useState, useEffect, useRef } from "react";
import { X, ZoomIn, RotateCcw, Check } from "lucide-react";

export default function ImageCropModal({
  src,
  originalSrc,
  onClose,
  onSave,
  title = "Edit & Crop Image",
  subtitle = "Drag the image to center it and choose an aspect ratio."
}) {
  const [activeSrc, setActiveSrc] = useState(src);
  const [ratio, setRatio] = useState("1:1"); // Default square for company logos
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [rotation, setRotation] = useState(0);
  const [frame, setFrame] = useState({ width: 260, height: 260 });
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);

  const dragStart = useRef(null);
  const frameRef = useRef(null);
  const imageRef = useRef(null);

  const PREVIEW_WIDTH = 260;
  const PREVIEW_HEIGHT = 260;

  const loadedImage = imageRef.current;
  const rotated = Math.abs(rotation % 180) === 90;
  const naturalWidth = loadedImage
    ? (rotated ? loadedImage.naturalHeight : loadedImage.naturalWidth)
    : PREVIEW_WIDTH;
  const naturalHeight = loadedImage
    ? (rotated ? loadedImage.naturalWidth : loadedImage.naturalHeight)
    : PREVIEW_HEIGHT;

  const originalRatio = naturalWidth && naturalHeight ? naturalWidth / naturalHeight : 1;
  const ratioValue =
    ratio === "1:1"
      ? 1
      : ratio === "4:5"
      ? 4 / 5
      : ratio === "16:9"
      ? 16 / 9
      : originalRatio;

  const cropWidth = Math.min(PREVIEW_WIDTH, PREVIEW_HEIGHT * ratioValue);
  const cropHeight = cropWidth / ratioValue;

  useEffect(() => {
    setFrame({ width: cropWidth, height: cropHeight });
  }, [ratio, cropWidth, cropHeight]);

  const handlePointerDown = (event) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStart.current = { x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y };
    setDragging(true);
  };

  const handlePointerMove = (event) => {
    if (!dragStart.current) return;
    setOffset({
      x: dragStart.current.ox + event.clientX - dragStart.current.x,
      y: dragStart.current.oy + event.clientY - dragStart.current.y,
    });
  };

  const handlePointerUp = () => {
    dragStart.current = null;
    setDragging(false);
  };

  const saveCrop = async () => {
    const image = imageRef.current;
    if (busy) return;
    if (!image) {
      alert("The image is not ready yet. Please try again.");
      return;
    }
    setBusy(true);
    try {
      if (!image.complete || !image.naturalWidth || !image.naturalHeight) {
        await new Promise((resolve, reject) => {
          const timeout = window.setTimeout(() => reject(new Error("Image loading timed out.")), 10000);
          image.onload = () => { window.clearTimeout(timeout); resolve(); };
          image.onerror = () => { window.clearTimeout(timeout); reject(new Error("The selected image could not be loaded.")); };
        });
      }
      if (!image.naturalWidth || !image.naturalHeight) {
        throw new Error("The selected image has invalid dimensions.");
      }

      const rotatedCanvas = document.createElement("canvas");
      const quarterTurn = Math.abs(rotation % 180) === 90;
      const sourceWidth = quarterTurn ? image.naturalHeight : image.naturalWidth;
      const sourceHeight = quarterTurn ? image.naturalWidth : image.naturalHeight;
      rotatedCanvas.width = sourceWidth;
      rotatedCanvas.height = sourceHeight;
      const rotatedContext = rotatedCanvas.getContext("2d");
      if (!rotatedContext) throw new Error("Could not rotate image.");
      rotatedContext.translate(sourceWidth / 2, sourceHeight / 2);
      rotatedContext.rotate((rotation * Math.PI) / 180);
      rotatedContext.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);

      if (ratio === "Original" && zoom === 1 && offset.x === 0 && offset.y === 0 && rotation === 0) {
        onSave(activeSrc);
        return;
      }

      const boxWidth = frame.width;
      const boxHeight = frame.height;
      const scale = Math.max(boxWidth / sourceWidth, boxHeight / sourceHeight) * zoom;
      const renderedWidth = sourceWidth * scale;
      const renderedHeight = sourceHeight * scale;
      const left = (boxWidth - renderedWidth) / 2 + offset.x;
      const top = (boxHeight - renderedHeight) / 2 + offset.y;

      const requestedWidth = boxWidth / scale;
      const requestedHeight = boxHeight / scale;
      const sx = Math.min(sourceWidth - 1, Math.max(0, -left / scale));
      const sy = Math.min(sourceHeight - 1, Math.max(0, -top / scale));
      const sw = Math.max(1, Math.min(sourceWidth - sx, requestedWidth));
      const sh = Math.max(1, Math.min(sourceHeight - sy, requestedHeight));

      const canvas = document.createElement("canvas");
      const outputWidth = 800;
      const outputHeight = Math.max(1, Math.round(outputWidth / ratioValue));
      canvas.width = outputWidth;
      canvas.height = outputHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not create crop canvas.");

      // Transparent background for PNG logos
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(rotatedCanvas, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

      const croppedDataUrl = canvas.toDataURL("image/png");
      if (!croppedDataUrl || croppedDataUrl === "data:,") {
        throw new Error("Could not export cropped image.");
      }
      onSave(croppedDataUrl);
    } catch (error) {
      console.error("Unable to crop image:", error);
      alert(`Unable to crop this image: ${error?.message || "Please try again."}`);
    } finally {
      setBusy(false);
    }
  };

  const image = imageRef.current;
  const previewNaturalWidth = image ? (Math.abs(rotation % 180) === 90 ? image.naturalHeight : image.naturalWidth) : frame.width;
  const previewNaturalHeight = image ? (Math.abs(rotation % 180) === 90 ? image.naturalWidth : image.naturalHeight) : frame.height;
  const baseScale = image && previewNaturalWidth && previewNaturalHeight
    ? Math.max(frame.width / previewNaturalWidth, frame.height / previewNaturalHeight)
    : 1;
  const renderedWidth = naturalWidth * baseScale * zoom;
  const renderedHeight = naturalHeight * baseScale * zoom;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 p-3 sm:p-5 backdrop-blur-sm animate-fadeIn" role="dialog" aria-modal="true">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-scaleUp">
        {/* Header */}
        <div className="mb-4 flex items-start justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{title}</h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X size={18} />
          </button>
        </div>

        {/* Viewport Frame */}
        <div className="mb-4 flex justify-center">
          <div className="flex h-[280px] w-[280px] items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-100/70 p-2 dark:border-slate-700 dark:bg-slate-800/50">
            <div
              ref={frameRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className={`relative overflow-hidden rounded-xl bg-white shadow-inner dark:bg-slate-950 ${dragging ? "cursor-grabbing" : "cursor-grab"}`}
              style={{
                width: `${cropWidth}px`,
                height: `${cropHeight}px`,
                maxWidth: `${PREVIEW_WIDTH}px`,
                maxHeight: `${PREVIEW_HEIGHT}px`,
                touchAction: "none",
              }}
            >
              <img
                ref={imageRef}
                src={activeSrc}
                alt="Crop preview"
                draggable="false"
                onLoad={(event) => {
                  const loaded = event.currentTarget;
                  const ratioNow = ratio === "Original" && loaded.naturalWidth && loaded.naturalHeight ? loaded.naturalWidth / loaded.naturalHeight : ratioValue;
                  const widthNow = Math.min(PREVIEW_WIDTH, PREVIEW_HEIGHT * ratioNow);
                  setFrame({ width: widthNow, height: widthNow / ratioNow });
                }}
                className="pointer-events-none absolute max-w-none select-none"
                style={{
                  width: `${renderedWidth}px`,
                  height: `${renderedHeight}px`,
                  left: `calc(50% - ${renderedWidth / 2}px + ${offset.x}px)`,
                  top: `calc(50% - ${renderedHeight / 2}px + ${offset.y}px)`,
                  transform: `rotate(${rotation}deg)`,
                }}
              />
            </div>
          </div>
        </div>

        {/* Aspect Ratio Options */}
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Ratio:</span>
          {["1:1", "4:5", "16:9"].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => {
                setRatio(r);
                setOffset({ x: 0, y: 0 });
              }}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                ratio === r
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              }`}
            >
              {r}
            </button>
          ))}

          <button
            type="button"
            onClick={() => {
              setActiveSrc(originalSrc || src);
              setRatio("Original");
              setZoom(1);
              setOffset({ x: 0, y: 0 });
              setRotation(0);
            }}
            className="ml-auto inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            title="Reset edits and keep original ratio"
          >
            <RotateCcw size={12} />
            <span>Original</span>
          </button>
        </div>

        {/* Zoom Slider */}
        <div className="mb-4 rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
            <span className="flex items-center gap-1">
              <ZoomIn size={14} /> Zoom
            </span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">{zoom.toFixed(1)}x</span>
          </div>
          <input
            type="range"
            min="1"
            max="3"
            step="0.1"
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="w-full accent-emerald-600 cursor-pointer"
          />
        </div>

        {/* Action Buttons */}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="btn text-xs"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={saveCrop}
            className="btn-primary inline-flex items-center gap-1.5 text-xs"
          >
            <Check size={14} />
            <span>{busy ? "Applying..." : "Apply Crop"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
