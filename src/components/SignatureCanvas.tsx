import React, { useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Trash2, Save } from "lucide-react";

interface SignatureCanvasProps {
  onSave: (blob: Blob) => void;
  disabled?: boolean;
}

const CANVAS_WIDTH = 640;
const CANVAS_HEIGHT = 180;

export const SignatureCanvas = ({ onSave, disabled = false }: SignatureCanvasProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);

  const initCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#000000";
    setHasSignature(false);
  }, []);

  const getPoint = useCallback((e: React.MouseEvent | React.TouchEvent): { x: number; y: number } => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
    const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;
    return { x: clientX - rect.left, y: clientY - rect.top };
  }, []);

  const drawPoint = useCallback((x: number, y: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.lineTo(x, y);
    ctx.stroke();
  }, []);

  const startDrawing = useCallback(
    (e: React.MouseEvent | React.TouchEvent) => {
      if (disabled) return;
      setIsDrawing(true);
      const { x, y } = getPoint(e);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.beginPath();
      ctx.moveTo(x, y);
    },
    [disabled, getPoint]
  );

  const handleMove = useCallback(
    (e: React.MouseEvent | React.TouchEvent) => {
      if (!isDrawing || disabled) return;
      e.preventDefault();
      const { x, y } = getPoint(e);
      drawPoint(x, y);
    },
    [isDrawing, disabled, getPoint, drawPoint]
  );

  const stopDrawing = useCallback(() => {
    if (!isDrawing) return;
    setIsDrawing(false);
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((b) => {
      if (b) setHasSignature(true);
    }, "image/png");
  }, [isDrawing]);

  const getBoundingBox = useCallback((): { minX: number; minY: number; maxX: number; maxY: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const imageData = ctx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    const data = imageData.data;
    let minX = CANVAS_WIDTH;
    let minY = CANVAS_HEIGHT;
    let maxX = 0;
    let maxY = 0;
    for (let y = 0; y < CANVAS_HEIGHT; y++) {
      for (let x = 0; x < CANVAS_WIDTH; x++) {
        const alpha = data[(y * CANVAS_WIDTH + x) * 4 + 3];
        if (alpha > 0) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX === 0 && maxY === 0) return null;
    return { minX, minY, maxX, maxY };
  }, []);

  const clearCanvas = useCallback(() => {
    initCanvas();
  }, [initCanvas]);

  const saveSignature = useCallback(() => {
    if (!hasSignature) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const bbox = getBoundingBox();
    if (!bbox) return;

    const pad = 10;
    const cropX = Math.max(0, bbox.minX - pad);
    const cropY = Math.max(0, bbox.minY - pad);
    const cropW = Math.min(CANVAS_WIDTH - cropX, bbox.maxX - bbox.minX + 2 * pad);
    const cropH = Math.min(CANVAS_HEIGHT - cropY, bbox.maxY - bbox.minY + 2 * pad);

    const tmp = document.createElement("canvas");
    tmp.width = cropW;
    tmp.height = cropH;
    const tmpCtx = tmp.getContext("2d");
    if (!tmpCtx) return;
    tmpCtx.drawImage(canvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

    tmp.toBlob((b) => {
      if (b) onSave(b);
    }, "image/png");
  }, [hasSignature, getBoundingBox]);

  React.useEffect(() => {
    initCanvas();
  }, [initCanvas]);

  const touchMove = (e: React.TouchEvent) => {
    e.preventDefault();
    handleMove(e as unknown as React.MouseEvent);
  };

  return (
    <div className="flex flex-col items-center gap-3 w-full max-w-xs">
      <div className="w-full">
        <label className="text-sm text-slate-300 mb-1 block">Draw your signature</label>
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          className="border border-slate-600 rounded-lg cursor-crosshair shadow-sm"
          onMouseDown={startDrawing}
          onMouseMove={handleMove}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={touchMove}
          onTouchEnd={stopDrawing}
        />
      </div>
      <div className="flex items-center gap-2 w-full justify-center">
        <Button variant="outline" size="sm" onClick={clearCanvas} disabled={disabled || !hasSignature}>
          <Trash2 className="w-4 h-4" /> Clear
        </Button>
        <Button onClick={saveSignature} disabled={disabled || !hasSignature}>
          <Save className="w-4 h-4 mr-2" /> Use Signature
        </Button>
      </div>
      {hasSignature && <span className="text-xs text-green-400">Signature captured</span>}
    </div>
  );
};
