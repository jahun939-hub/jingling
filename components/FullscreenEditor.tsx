import React, { useState, useRef, useEffect } from 'react';
import { X, Image as ImageIcon, Move } from 'lucide-react';
import { SpriteInfo } from '../types';

interface FullscreenEditorProps {
  imageSrc: string; // The sprite sheet source
  sourceIndex: number; // Current frame to show
  spriteInfo: SpriteInfo;
  onClose: () => void;
}

const FullscreenEditor: React.FC<FullscreenEditorProps> = ({
  imageSrc,
  sourceIndex,
  spriteInfo,
  onClose,
}) => {
  const [bgImageSrc, setBgImageSrc] = useState<string | null>(null);
  const [scale, setScale] = useState<number>(1.0);
  const [position, setPosition] = useState<{ x: number, y: number }>({ x: 0, y: 0 }); 
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ x: number, y: number }>({ x: 0, y: 0 });
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // Images
  const [spriteImg, setSpriteImg] = useState<HTMLImageElement | null>(null);
  const [bgImg, setBgImg] = useState<HTMLImageElement | null>(null);

  // Init Sprite Image
  useEffect(() => {
    const img = new Image();
    img.src = imageSrc;
    img.crossOrigin = "Anonymous";
    img.onload = () => setSpriteImg(img);
  }, [imageSrc]);

  // Init BG Image
  useEffect(() => {
    if (bgImageSrc) {
      const img = new Image();
      img.src = bgImageSrc;
      img.onload = () => setBgImg(img);
    } else {
        setBgImg(null);
    }
  }, [bgImageSrc]);

  // Initial Center Position
  useEffect(() => {
    if (canvasRef.current) {
        setPosition({ 
            x: window.innerWidth / 2, 
            y: window.innerHeight / 2 
        });
    }
  }, []);

  // Handle Resize
  useEffect(() => {
     const handleResize = () => {
         if (canvasRef.current) {
             canvasRef.current.width = window.innerWidth;
             canvasRef.current.height = window.innerHeight;
         }
     };
     window.addEventListener('resize', handleResize);
     handleResize(); // Initial size
     return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Draw Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !spriteImg) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 1. Draw Background
    if (bgImg) {
        // Cover mode logic
        const bgRatio = bgImg.width / bgImg.height;
        const canvasRatio = canvas.width / canvas.height;
        let drawW, drawH, drawX, drawY;

        if (bgRatio > canvasRatio) {
             drawH = canvas.height;
             drawW = drawH * bgRatio;
             drawY = 0;
             drawX = (canvas.width - drawW) / 2;
        } else {
             drawW = canvas.width;
             drawH = drawW / bgRatio;
             drawX = 0;
             drawY = (canvas.height - drawH) / 2;
        }
        ctx.drawImage(bgImg, drawX, drawY, drawW, drawH);
    } else {
        // Default dark BG with grid
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1;
        const gridSize = 50;
        ctx.beginPath();
        for(let x=0; x<canvas.width; x+=gridSize) {
            ctx.moveTo(x,0); ctx.lineTo(x, canvas.height);
        }
        for(let y=0; y<canvas.height; y+=gridSize) {
            ctx.moveTo(0,y); ctx.lineTo(canvas.width, y);
        }
        ctx.stroke();
    }

    // 2. Draw Sprite
    const frameW = spriteImg.width / spriteInfo.cols;
    const frameH = spriteImg.height / spriteInfo.rows;
    
    // Safety check sourceIndex
    const safeIdx = Math.max(0, Math.min(sourceIndex, spriteInfo.totalFrames - 1));
    const col = safeIdx % spriteInfo.cols;
    const row = Math.floor(safeIdx / spriteInfo.cols);

    const destW = frameW * scale;
    const destH = frameH * scale;
    const destX = position.x - destW / 2;
    const destY = position.y - destH / 2;

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
        spriteImg,
        col * frameW, row * frameH, frameW, frameH,
        destX, destY, destW, destH
    );

    // 3. Selection Box (Visual indicator)
    ctx.strokeStyle = '#06b6d4'; // Cyan
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.strokeRect(destX, destY, destW, destH);
    ctx.setLineDash([]);

  }, [spriteImg, bgImg, sourceIndex, scale, position, spriteInfo]);

  // Drag Handlers
  const handleMouseDown = (e: React.MouseEvent) => {
      // Simple logic: clicking anywhere starts dragging the sprite for better UX
      // Or we could check if click is inside rect, but "drag anywhere" is easier for resizing
      setIsDragging(true);
      dragStartRef.current = { x: e.clientX - position.x, y: e.clientY - position.y };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
      if (!isDragging) return;
      setPosition({
          x: e.clientX - dragStartRef.current.x,
          y: e.clientY - dragStartRef.current.y
      });
  };

  const handleMouseUp = () => setIsDragging(false);

  const handleBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
          const reader = new FileReader();
          reader.onload = (ev) => setBgImageSrc(ev.target?.result as string);
          reader.readAsDataURL(file);
      }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col animate-fade-in">
       {/* Toolbar */}
       <div className="h-16 bg-slate-900 border-b border-slate-700 flex items-center justify-between px-6 shadow-xl z-10">
           <div className="flex items-center gap-6">
              <h2 className="text-white font-bold text-lg flex items-center gap-2">
                  <Move className="text-cyan-400" /> 场景模拟器
              </h2>
              
              <div className="h-8 w-px bg-slate-700 mx-2"></div>

              <label className="flex items-center gap-2 cursor-pointer bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg border border-slate-600 transition-colors group">
                  <ImageIcon size={16} className="text-green-400 group-hover:scale-110 transition-transform" />
                  <span className="text-sm text-slate-200">上传背景</span>
                  <input type="file" accept="image/*" className="hidden" onChange={handleBgUpload} />
              </label>

              <div className="flex items-center gap-3 bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-600">
                  <span className="text-sm text-slate-300 w-24">缩放: {(scale).toFixed(1)}x</span>
                  <input 
                    type="range" min="0.1" max="2.0" step="0.1" 
                    value={scale} 
                    onChange={(e) => setScale(parseFloat(e.target.value))}
                    className="w-32 h-1.5 bg-slate-600 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                  />
              </div>
           </div>

           <div className="flex items-center gap-4">
               <div className="text-xs text-slate-500 hidden md:block">
                   按住鼠标左键拖动角色
               </div>
               <button 
                onClick={onClose}
                className="p-2 hover:bg-red-500/20 text-slate-400 hover:text-red-400 rounded-full transition-colors"
                >
                <X size={24} />
               </button>
           </div>
       </div>

       {/* Canvas Area */}
       <div className="flex-1 relative overflow-hidden cursor-move bg-slate-950">
           <canvas 
             ref={canvasRef}
             onMouseDown={handleMouseDown}
             onMouseMove={handleMouseMove}
             onMouseUp={handleMouseUp}
             onMouseLeave={handleMouseUp}
             className="block touch-none"
           />
       </div>
    </div>
  );
};

export default FullscreenEditor;