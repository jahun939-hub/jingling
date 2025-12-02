import React, { useRef, useEffect, useState } from 'react';
import { SpriteInfo } from '../types';

interface PreviewCanvasProps {
  imageSrc: string;
  sourceIndex: number; // Which cell to draw from the source image
  displayIndex: number; // Current frame number (for UI display)
  totalTimelineFrames: number; // Total frames in timeline (for UI display)
  spriteInfo: SpriteInfo;
  fps: number; // For display only
  speed: number; // For display only
}

const PreviewCanvas: React.FC<PreviewCanvasProps> = ({ 
  imageSrc, 
  sourceIndex,
  displayIndex,
  totalTimelineFrames,
  spriteInfo,
  fps,
  speed
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);

  // Load image
  useEffect(() => {
    const img = new Image();
    img.src = imageSrc;
    img.crossOrigin = "Anonymous";
    img.onload = () => {
      setImage(img);
    };
  }, [imageSrc]);

  // Draw when frame or image changes
  useEffect(() => {
    if (canvasRef.current && image) {
      drawFrame(canvasRef.current, image, sourceIndex);
    }
  }, [sourceIndex, image, spriteInfo]);

  const drawFrame = (canvas: HTMLCanvasElement, img: HTMLImageElement, srcIdx: number) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Calculate source position (Single Frame dimensions)
    const frameWidth = img.width / spriteInfo.cols;
    const frameHeight = img.height / spriteInfo.rows;
    
    // Safety check for source index
    const safeSrcIdx = Math.max(0, Math.min(srcIdx, spriteInfo.totalFrames - 1));

    const col = safeSrcIdx % spriteInfo.cols;
    const row = Math.floor(safeSrcIdx / spriteInfo.cols);

    const sourceX = col * frameWidth;
    const sourceY = row * frameHeight;

    // Draw checkered background for transparency
    drawCheckerboard(ctx, canvas.width, canvas.height);

    // --- Dynamic Scaling Logic ---
    // Calculate aspect ratio safe scaling to fit within canvas
    const padding = 20; // Padding from canvas edges
    const availableWidth = canvas.width - (padding * 2);
    const availableHeight = canvas.height - (padding * 2);

    // Determine scale to fit the frame completely inside the available area
    const scaleX = availableWidth / frameWidth;
    const scaleY = availableHeight / frameHeight;
    const scale = Math.min(scaleX, scaleY); // Use the smaller scale to ensure it fits

    const destW = frameWidth * scale;
    const destH = frameHeight * scale;
    
    // Center the image in the canvas
    const destX = (canvas.width - destW) / 2;
    const destY = (canvas.height - destH) / 2;

    // Draw Sprite
    ctx.imageSmoothingEnabled = false; // Pixel art style preference
    
    ctx.drawImage(
      img,
      sourceX, sourceY, frameWidth, frameHeight, // Source rectangle
      destX, destY, destW, destH // Destination rectangle (scaled & centered)
    );

    // Draw Debug Info
    ctx.fillStyle = '#00ff00';
    ctx.font = '14px "Microsoft YaHei", sans-serif';
    ctx.fillText(`当前帧: ${displayIndex + 1}/${totalTimelineFrames}`, 10, 25);
    ctx.fillText(`倍速: ${speed.toFixed(1)}x`, 10, 45);
    ctx.fillText(`FPS: ${fps}`, 10, 65);
    
    // Debug: Show Frame Dimensions
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.font = '10px monospace';
    ctx.fillText(`Source Index: ${safeSrcIdx}`, 10, canvas.height - 25);
    ctx.fillText(`${Math.round(frameWidth)}x${Math.round(frameHeight)} -> ${Math.round(destW)}x${Math.round(destH)}`, 10, canvas.height - 10);
  };

  const drawCheckerboard = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const size = 20;
    ctx.fillStyle = '#1e293b'; // Base dark
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#334155'; // Lighter square
    for (let y = 0; y < h; y += size) {
      for (let x = 0; x < w; x += size) {
        if ((x / size + y / size) % 2 === 0) {
          ctx.fillRect(x, y, size, size);
        }
      }
    }
  };

  return (
    <div className="relative w-full h-full flex items-center justify-center bg-slate-900 rounded-lg overflow-hidden border border-slate-700 shadow-xl">
       {!image && <div className="text-slate-400">正在加载精灵图...</div>}
       <canvas 
         ref={canvasRef} 
         width={500} 
         height={500} 
         className="w-full h-full object-contain"
       />
    </div>
  );
};

export default PreviewCanvas;