import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Play, Pause, RefreshCw, Zap, Code, Layout, Copy, Check, Upload, Scissors, FileArchive, Film, SkipForward, SkipBack, Grid, EyeOff, Trash2, GripVertical, Plus, Maximize } from 'lucide-react';
import { AnimationConfig, TabOption, SpriteInfo, TimelineFrame } from './types';
import PreviewCanvas from './components/PreviewCanvas';
import FullscreenEditor from './components/FullscreenEditor';
import { SKILL_ANIMATION_CODE, USAGE_EXAMPLE_CODE } from './constants';
import JSZip from 'jszip';
// Import as namespace to handle potential default export issues in certain environments
import * as gifencModule from 'gifenc';

// Safely extract exports whether they are named or on default
// @ts-ignore
const { GIFEncoder, quantize, applyPalette } = gifencModule.default || gifencModule;

const generateId = () => Math.random().toString(36).substring(2, 9);

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabOption>(TabOption.PREVIEW);
  const [copied, setCopied] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Logic State
  const [config, setConfig] = useState<AnimationConfig>({
    fps: 24,
    speed: 1.0,
    loop: true,
    isPlaying: true,
  });
  
  // Source Info (Fixed 4x4)
  const spriteInfo: SpriteInfo = { rows: 4, cols: 4, totalFrames: 16 };
  
  // Timeline State
  const [timelineFrames, setTimelineFrames] = useState<TimelineFrame[]>(
    Array.from({ length: 16 }).map((_, i) => ({
      id: generateId(),
      sourceIndex: i,
      active: true
    }))
  );
  const [currentFrameIndex, setCurrentFrameIndex] = useState<number>(0);

  // Drag and Drop State
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  // Image Processing State
  const DEFAULT_IMAGE = "https://opengameart.org/sites/default/files/explosion_3.png"; 
  const [originalImageSrc, setOriginalImageSrc] = useState<string | null>(null);
  const [processedImageSrc, setProcessedImageSrc] = useState<string | null>(null);
  const [isRemoveBg, setIsRemoveBg] = useState<boolean>(true);
  const [tolerance, setTolerance] = useState<number>(20);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  // Animation Loop Refs
  const requestRef = useRef<number>();
  const lastTimeRef = useRef<number>(0);

  // --- Animation Loop Logic ---
  
  const getNextActiveFrame = (currentIndex: number, direction: 1 | -1 = 1): number => {
    if (timelineFrames.length === 0) return 0;

    let next = currentIndex + direction;
    let loopCount = 0;
    
    // Safety break to prevent infinite loop if all frames disabled
    while (loopCount < timelineFrames.length) {
      if (next >= timelineFrames.length) {
        if (!config.loop && direction === 1) return -1; // Stop at end
        next = 0;
      } else if (next < 0) {
        next = timelineFrames.length - 1;
      }

      if (timelineFrames[next].active) {
        return next;
      }
      next += direction;
      loopCount++;
    }
    return currentIndex; // No other active frames found
  };

  const animate = useCallback((time: number) => {
    if (!config.isPlaying || timelineFrames.length === 0) {
      lastTimeRef.current = time;
      requestRef.current = requestAnimationFrame(animate);
      return;
    }

    const deltaTime = time - lastTimeRef.current;
    const interval = 1000 / (config.fps * config.speed);

    if (deltaTime > interval) {
      const nextFrame = getNextActiveFrame(currentFrameIndex, 1);
      
      if (nextFrame === -1) {
        // End of animation (non-looping)
        setConfig(prev => ({ ...prev, isPlaying: false }));
      } else {
        setCurrentFrameIndex(nextFrame);
      }
      
      lastTimeRef.current = time;
    }

    requestRef.current = requestAnimationFrame(animate);
  }, [config.isPlaying, config.fps, config.speed, config.loop, currentFrameIndex, timelineFrames]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(animate);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [animate]);

  // --- Image Loading & Processing ---

  // Initialize with default image
  useEffect(() => {
    if (!originalImageSrc) {
       const img = new Image();
       img.crossOrigin = "Anonymous";
       img.src = DEFAULT_IMAGE;
       img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0);
            setOriginalImageSrc(canvas.toDataURL());
          }
       };
    }
  }, []);

  // Process image when settings change
  useEffect(() => {
    if (originalImageSrc) {
      processImage(originalImageSrc, isRemoveBg, tolerance);
    }
  }, [originalImageSrc, isRemoveBg, tolerance]);

  const processImage = (src: string, removeBg: boolean, tol: number) => {
    setIsProcessing(true);
    const img = new Image();
    img.src = src;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.drawImage(img, 0, 0);

      if (removeBg) {
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;
        const r0 = data[0];
        const g0 = data[1];
        const b0 = data[2];

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];

          if (
            Math.abs(r - r0) < tol &&
            Math.abs(g - g0) < tol &&
            Math.abs(b - b0) < tol
          ) {
            data[i + 3] = 0; 
            data[i] = 0;
            data[i+1] = 0;
            data[i+2] = 0;
          }
        }
        ctx.putImageData(imageData, 0, 0);
      }

      setProcessedImageSrc(canvas.toDataURL('image/png'));
      setIsProcessing(false);
    };
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        if (e.target?.result) {
          setOriginalImageSrc(e.target.result as string);
          // Reset config
          setCurrentFrameIndex(0);
          setTimelineFrames(Array.from({ length: 16 }).map((_, i) => ({
            id: generateId(),
            sourceIndex: i,
            active: true
          })));
          setConfig(prev => ({ ...prev, isPlaying: true }));
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // --- Timeline Actions ---

  const handleManualStep = (direction: 1 | -1) => {
    setConfig(prev => ({ ...prev, isPlaying: false }));
    const next = getNextActiveFrame(currentFrameIndex, direction);
    if (next !== -1) setCurrentFrameIndex(next);
  };

  const toggleFrameActive = (index: number) => {
    setTimelineFrames(prev => {
      const newFrames = [...prev];
      newFrames[index].active = !newFrames[index].active;
      return newFrames;
    });
  };

  const duplicateFrame = (index: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const frameToCopy = timelineFrames[index];
    const newFrame = { ...frameToCopy, id: generateId() };
    const newFrames = [...timelineFrames];
    newFrames.splice(index + 1, 0, newFrame);
    setTimelineFrames(newFrames);
  };

  const deleteFrame = (index: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (timelineFrames.length <= 1) return; // Prevent deleting last frame
    
    const newFrames = timelineFrames.filter((_, i) => i !== index);
    setTimelineFrames(newFrames);
    if (currentFrameIndex >= newFrames.length) {
      setCurrentFrameIndex(newFrames.length - 1);
    }
  };

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;
    
    const newFrames = [...timelineFrames];
    const draggedItem = newFrames[draggedIndex];
    newFrames.splice(draggedIndex, 1);
    newFrames.splice(index, 0, draggedItem);
    
    setTimelineFrames(newFrames);
    setDraggedIndex(index);
    
    if (currentFrameIndex === draggedIndex) {
        setCurrentFrameIndex(index);
    } else if (currentFrameIndex === index) {
        setCurrentFrameIndex(draggedIndex);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDraggedIndex(null);
  };

  // --- Export Logic ---

  const getFrames = async (): Promise<{ blob: Blob, index: number }[]> => {
    if (!processedImageSrc) return [];
    
    return new Promise((resolve) => {
      const img = new Image();
      img.src = processedImageSrc;
      img.onload = async () => {
        const frameW = img.width / spriteInfo.cols;
        const frameH = img.height / spriteInfo.rows;
        const frames: { blob: Blob, index: number }[] = [];

        // Iterate through timeline, not source indices
        for (let i = 0; i < timelineFrames.length; i++) {
          const tf = timelineFrames[i];
          if (!tf.active) continue; 

          const c = document.createElement('canvas');
          c.width = frameW;
          c.height = frameH;
          const ctx = c.getContext('2d');
          if (!ctx) continue;
          
          // Draw the Source Frame referenced by the Timeline Frame
          const col = tf.sourceIndex % spriteInfo.cols;
          const row = Math.floor(tf.sourceIndex / spriteInfo.cols);
          
          ctx.drawImage(img, col * frameW, row * frameH, frameW, frameH, 0, 0, frameW, frameH);
          
          const blob = await new Promise<Blob | null>(r => c.toBlob(r, 'image/png'));
          if (blob) frames.push({ blob, index: i });
        }
        resolve(frames);
      };
    });
  };

  const downloadPNGs = async () => {
    const frames = await getFrames();
    if (frames.length === 0) return;

    const zip = new JSZip();
    frames.forEach((f, i) => {
      // Re-index for file name sequence (1, 2, 3...)
      const fileName = `frame_${String(i + 1).padStart(2, '0')}.png`;
      zip.file(fileName, f.blob);
    });

    const content = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(content);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sprite_frames.zip';
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadGIF = async () => {
    if (!processedImageSrc) return;
    
    const img = new Image();
    img.src = processedImageSrc;
    img.onload = () => {
        const frameW = img.width / spriteInfo.cols;
        const frameH = img.height / spriteInfo.rows;
        
        const gif = new GIFEncoder();
        const fps = config.fps || 24;
        const delay = Math.round(1000 / fps); 

        const scratchCanvas = document.createElement('canvas');
        scratchCanvas.width = frameW;
        scratchCanvas.height = frameH;
        const ctx = scratchCanvas.getContext('2d');
        if(!ctx) return;

        for (let i = 0; i < timelineFrames.length; i++) {
            const tf = timelineFrames[i];
            if (!tf.active) continue;

            const col = tf.sourceIndex % spriteInfo.cols;
            const row = Math.floor(tf.sourceIndex / spriteInfo.cols);
            
            ctx.clearRect(0,0, frameW, frameH);
            ctx.drawImage(img, col * frameW, row * frameH, frameW, frameH, 0, 0, frameW, frameH);
            
            const imageData = ctx.getImageData(0, 0, frameW, frameH);
            const data = imageData.data;
            const palette = quantize(data, 256);
            const index = applyPalette(data, palette);
            
            let transparentIndex = -1;
            for(let p=0; p<data.length; p+=4) {
                if(data[p+3] === 0) {
                    const pixelIdx = p/4;
                    transparentIndex = index[pixelIdx];
                    break;
                }
            }

            gif.writeFrame(index, frameW, frameH, { 
                palette, 
                delay,
                transparent: transparentIndex !== -1,
                transparentIndex: transparentIndex
            });
        }

        gif.finish();
        const buffer = gif.bytes();
        const blob = new Blob([buffer], { type: 'image/gif' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'animation.gif';
        a.click();
        URL.revokeObjectURL(url);
    };
  };

  const handleCopyCode = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const triggerFileUpload = () => fileInputRef.current?.click();

  const renderContent = () => {
    switch (activeTab) {
      case TabOption.PREVIEW:
        return (
          <div className="flex flex-col md:flex-row gap-6 h-full">
            {/* Left: Canvas & Playback Bar */}
            <div className="flex-1 min-h-[300px] flex flex-col gap-4">
               <div className="flex-1 relative bg-slate-900 rounded-lg overflow-hidden border border-slate-700 shadow-xl min-h-[300px]">
                  <PreviewCanvas 
                    imageSrc={processedImageSrc || ""} 
                    sourceIndex={timelineFrames[currentFrameIndex]?.sourceIndex ?? 0}
                    displayIndex={currentFrameIndex}
                    totalTimelineFrames={timelineFrames.length}
                    spriteInfo={spriteInfo}
                    fps={config.fps}
                    speed={config.speed}
                  />
                  
                  {/* Fullscreen Button */}
                  <button
                    onClick={() => setIsFullscreen(true)}
                    className="absolute top-2 right-2 p-2 bg-slate-800/80 hover:bg-slate-700 text-slate-300 rounded-lg backdrop-blur-sm border border-slate-700 transition-all z-10 group"
                    title="全屏 / 场景模拟"
                  >
                     <Maximize size={20} className="group-hover:text-cyan-400 transition-colors"/>
                  </button>

                  {isProcessing && (
                    <div className="absolute inset-0 bg-slate-900/50 flex items-center justify-center backdrop-blur-sm">
                      <div className="text-white font-medium animate-pulse">处理中...</div>
                    </div>
                  )}
               </div>

               {/* Timeline / Manual Controls */}
               <div className="bg-slate-800 p-4 rounded-xl border border-slate-700 flex items-center gap-4">
                  <button 
                    onClick={() => setConfig(c => ({...c, isPlaying: !c.isPlaying}))}
                    className="p-2 rounded-full bg-cyan-500/10 text-cyan-400 hover:bg-cyan-500/20"
                  >
                    {config.isPlaying ? <Pause size={20} fill="currentColor"/> : <Play size={20} fill="currentColor"/>}
                  </button>

                  <div className="flex-1 flex flex-col justify-center gap-1">
                     <div className="flex justify-between text-xs text-slate-400">
                        <span>帧 {currentFrameIndex + 1}</span>
                        <span>{timelineFrames.length}</span>
                     </div>
                     <input 
                       type="range"
                       min="0"
                       max={Math.max(0, timelineFrames.length - 1)}
                       value={currentFrameIndex}
                       onChange={(e) => {
                         setConfig(c => ({...c, isPlaying: false}));
                         const frame = parseInt(e.target.value);
                         if (timelineFrames[frame].active) setCurrentFrameIndex(frame);
                       }}
                       className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                     />
                  </div>

                  <div className="flex gap-2">
                     <button onClick={() => handleManualStep(-1)} className="p-2 bg-slate-700 rounded hover:bg-slate-600 text-slate-300" title="上一帧">
                        <SkipBack size={16} />
                     </button>
                     <button onClick={() => handleManualStep(1)} className="p-2 bg-slate-700 rounded hover:bg-slate-600 text-slate-300" title="下一帧">
                        <SkipForward size={16} />
                     </button>
                  </div>
               </div>
            </div>

            {/* Right: Controls & Frame Editor */}
            <div className="w-full md:w-80 bg-slate-800 p-6 rounded-xl border border-slate-700 flex flex-col gap-5 overflow-y-auto custom-scrollbar h-auto max-h-[calc(100vh-150px)]">
              
              {/* Upload */}
              <div className="pb-4 border-b border-slate-700 space-y-3">
                <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="image/*" className="hidden" />
                <button 
                  onClick={triggerFileUpload}
                  className="w-full flex items-center justify-center gap-2 p-3 bg-slate-700 hover:bg-slate-600 rounded-lg border border-slate-600 transition-colors text-slate-200 text-sm font-medium group"
                >
                  <Upload size={16} className="text-cyan-400 group-hover:scale-110 transition-transform" />
                  上传精灵图
                </button>
                
                {/* Auto Cutout */}
                <div className="bg-slate-900/50 p-3 rounded-lg border border-slate-700/50 space-y-2">
                    <div className="flex items-center justify-between">
                        <span className="text-sm text-slate-300 flex items-center gap-2">
                            <Scissors size={14} className="text-pink-400" />
                            自动抠图 (透明)
                        </span>
                        <button 
                           onClick={() => setIsRemoveBg(!isRemoveBg)}
                           className={`w-10 h-5 rounded-full relative transition-colors ${isRemoveBg ? 'bg-cyan-500' : 'bg-slate-600'}`}
                        >
                            <div className={`absolute top-1 bottom-1 w-3 bg-white rounded-full transition-all ${isRemoveBg ? 'left-6' : 'left-1'}`}></div>
                        </button>
                    </div>
                </div>
              </div>

              {/* Frame Editor Timeline */}
              <div className="pb-4 border-b border-slate-700">
                <h3 className="text-sm font-semibold text-slate-400 mb-2 flex items-center gap-2">
                   <Grid size={14} /> 帧编辑器 (拖拽排序)
                </h3>
                <div className="grid grid-cols-4 gap-2">
                   {timelineFrames.map((frame, idx) => (
                      <div
                        key={frame.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, idx)}
                        onDragOver={(e) => handleDragOver(e, idx)}
                        onDrop={handleDrop}
                        onClick={() => toggleFrameActive(idx)}
                        className={`aspect-square rounded border relative overflow-hidden transition-all group cursor-move ${
                            frame.active 
                            ? idx === currentFrameIndex ? 'border-cyan-400 ring-2 ring-cyan-400/30' : 'border-slate-600 hover:border-slate-400' 
                            : 'border-slate-800 bg-slate-900 opacity-50'
                        } ${draggedIndex === idx ? 'opacity-30' : ''}`}
                      >
                         {/* CSS Sprite trick for thumbnail using sourceIndex */}
                         {processedImageSrc && (
                            <div 
                                className="w-full h-full pointer-events-none"
                                style={{
                                    backgroundImage: `url(${processedImageSrc})`,
                                    backgroundSize: '400% 400%',
                                    // Use frame.sourceIndex to show the correct image part
                                    backgroundPosition: `${(frame.sourceIndex % 4) * 33.33}% ${Math.floor(frame.sourceIndex / 4) * 33.33}%`,
                                    filter: frame.active ? 'none' : 'grayscale(100%)'
                                }}
                            />
                         )}
                         
                         {/* Frame Number */}
                         <div className="absolute top-0.5 left-1 text-[10px] font-mono text-white/80 bg-black/40 px-1 rounded pointer-events-none">
                             {idx + 1}
                         </div>

                         {/* Hover Controls */}
                         <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1">
                             <div className="flex gap-2">
                                <button 
                                    onClick={(e) => duplicateFrame(idx, e)}
                                    className="p-1.5 bg-blue-500/80 hover:bg-blue-500 rounded text-white" 
                                    title="复制帧"
                                >
                                    <Copy size={12} />
                                </button>
                                <button 
                                    onClick={(e) => deleteFrame(idx, e)}
                                    className="p-1.5 bg-red-500/80 hover:bg-red-500 rounded text-white" 
                                    title="删除帧"
                                >
                                    <Trash2 size={12} />
                                </button>
                             </div>
                             <div className="text-[10px] text-slate-300 mt-1 flex items-center gap-1">
                                <GripVertical size={10} /> 拖动
                             </div>
                         </div>

                         {/* Disabled Indicator */}
                         {!frame.active && (
                            <div className="absolute inset-0 flex items-center justify-center bg-black/20 pointer-events-none">
                                <EyeOff size={16} className="text-red-400" />
                            </div>
                         )}
                      </div>
                   ))}
                   
                   {/* Add Frame Button (Append default) */}
                   <button
                      onClick={() => {
                        setTimelineFrames([...timelineFrames, { 
                            id: generateId(), 
                            sourceIndex: (timelineFrames.length) % 16, 
                            active: true 
                        }]);
                      }}
                      className="aspect-square rounded border border-dashed border-slate-700 hover:border-slate-500 hover:bg-slate-800 flex flex-col items-center justify-center gap-1 text-slate-500 hover:text-slate-300 transition-all"
                   >
                      <Plus size={20} />
                      <span className="text-[10px]">添加</span>
                   </button>
                </div>
              </div>

              {/* Playback Settings */}
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                    <span className="text-sm font-semibold text-slate-400">播放模式</span>
                    <button
                        onClick={() => setConfig({ ...config, loop: !config.loop })}
                        className={`flex items-center gap-2 px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                            config.loop 
                            ? 'bg-blue-500/10 text-blue-400 border border-blue-500/50' 
                            : 'bg-slate-700 text-slate-400'
                        }`}
                    >
                        <RefreshCw size={12} className={config.loop ? '' : 'text-slate-500'} />
                        {config.loop ? '循环播放' : '单次播放'}
                    </button>
                </div>

                <div className="space-y-2">
                    <div className="flex justify-between items-center">
                    <span className="text-xs font-medium text-slate-300 flex items-center gap-2">
                        <Zap size={12} className="text-yellow-400" /> 倍速
                    </span>
                    <span className="text-xs font-mono text-cyan-400">{config.speed.toFixed(1)}x</span>
                    </div>
                    <input
                    type="range"
                    min="0.1" max="3.0" step="0.1"
                    value={config.speed}
                    onChange={(e) => setConfig({ ...config, speed: parseFloat(e.target.value) })}
                    className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                    />
                </div>
                
                <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-medium text-slate-300">帧率 (FPS)</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                    {[12, 24, 60].map(fps => (
                        <button
                            key={fps}
                            onClick={() => setConfig({...config, fps})}
                            className={`text-xs py-1 rounded border transition-all ${
                            config.fps === fps 
                            ? 'bg-pink-500/20 border-pink-500 text-pink-300' 
                            : 'border-slate-600 text-slate-400 hover:border-slate-500'
                            }`}
                        >
                        {fps}
                        </button>
                    ))}
                    </div>
                </div>
              </div>
              
              {/* Export */}
              <div className="mt-auto pt-4 border-t border-slate-700">
                <h3 className="text-sm font-semibold text-slate-400 mb-3 uppercase tracking-wider">导出 (仅有效帧)</h3>
                <div className="grid grid-cols-2 gap-2">
                    <button 
                        onClick={downloadPNGs}
                        disabled={!processedImageSrc || timelineFrames.length === 0}
                        className="flex flex-col items-center justify-center p-3 bg-slate-700 hover:bg-slate-600 rounded-lg border border-slate-600 transition-colors text-slate-300 gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <FileArchive size={20} className="text-orange-400" />
                        <span className="text-xs">PNG 序列</span>
                    </button>
                    <button 
                        onClick={downloadGIF}
                        disabled={!processedImageSrc || timelineFrames.length === 0}
                        className="flex flex-col items-center justify-center p-3 bg-slate-700 hover:bg-slate-600 rounded-lg border border-slate-600 transition-colors text-slate-300 gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <Film size={20} className="text-green-400" />
                        <span className="text-xs">GIF 动图</span>
                    </button>
                </div>
              </div>

            </div>
          </div>
        );
      case TabOption.COMPONENT_CODE:
        return (
          <div className="relative h-full bg-slate-900 rounded-xl overflow-hidden border border-slate-700 flex flex-col">
             <div className="flex items-center justify-between px-4 py-3 bg-slate-800 border-b border-slate-700">
                <span className="text-sm font-mono text-cyan-400">SkillAnimation.ts</span>
                <button 
                  onClick={() => handleCopyCode(SKILL_ANIMATION_CODE)}
                  className="flex items-center gap-2 text-xs font-medium text-slate-300 hover:text-white transition-colors"
                >
                  {copied ? <Check size={14} className="text-green-400" /> : <Copy size={14} />}
                  {copied ? '已复制' : '复制代码'}
                </button>
             </div>
             <pre className="flex-1 p-4 overflow-auto text-sm font-mono text-slate-300 leading-relaxed custom-scrollbar">
               <code>{SKILL_ANIMATION_CODE}</code>
             </pre>
          </div>
        );
      case TabOption.USAGE_CODE:
        return (
          <div className="relative h-full bg-slate-900 rounded-xl overflow-hidden border border-slate-700 flex flex-col">
             <div className="flex items-center justify-between px-4 py-3 bg-slate-800 border-b border-slate-700">
                <span className="text-sm font-mono text-purple-400">GameController.ts</span>
                <button 
                  onClick={() => handleCopyCode(USAGE_EXAMPLE_CODE)}
                  className="flex items-center gap-2 text-xs font-medium text-slate-300 hover:text-white transition-colors"
                >
                  {copied ? <Check size={14} className="text-green-400" /> : <Copy size={14} />}
                  {copied ? '已复制' : '复制代码'}
                </button>
             </div>
             <pre className="flex-1 p-4 overflow-auto text-sm font-mono text-slate-300 leading-relaxed custom-scrollbar">
               <code>{USAGE_EXAMPLE_CODE}</code>
             </pre>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 p-4 md:p-8 font-sans">
      <div className="max-w-6xl mx-auto h-[90vh] flex flex-col">
        {/* Header */}
        <header className="mb-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent flex items-center gap-2">
              <Layout className="text-blue-500" /> Cocos Creator 精灵动画工具
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              单帧编辑、预览 16 帧序列、导出 GIF/PNG 及生成 TypeScript 组件代码
            </p>
          </div>
        </header>

        {/* Navigation Tabs */}
        <nav className="flex gap-1 mb-4 bg-slate-900/50 p-1 rounded-lg w-fit">
          <button
            onClick={() => setActiveTab(TabOption.PREVIEW)}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${
              activeTab === TabOption.PREVIEW 
                ? 'bg-slate-800 text-white shadow-sm ring-1 ring-slate-700' 
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layout size={16} /> 模拟预览 & 导出
          </button>
          <button
             onClick={() => setActiveTab(TabOption.COMPONENT_CODE)}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${
              activeTab === TabOption.COMPONENT_CODE 
                ? 'bg-slate-800 text-cyan-400 shadow-sm ring-1 ring-slate-700' 
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Code size={16} /> 组件代码
          </button>
          <button
             onClick={() => setActiveTab(TabOption.USAGE_CODE)}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${
              activeTab === TabOption.USAGE_CODE 
                ? 'bg-slate-800 text-purple-400 shadow-sm ring-1 ring-slate-700' 
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Code size={16} /> 使用示例
          </button>
        </nav>

        {/* Main Content Area */}
        <main className="flex-1 min-h-0">
          {renderContent()}
        </main>

        {/* Render Fullscreen Overlay if active */}
        {isFullscreen && (
          <FullscreenEditor 
            imageSrc={processedImageSrc || ""} 
            sourceIndex={timelineFrames[currentFrameIndex]?.sourceIndex ?? 0}
            spriteInfo={spriteInfo}
            onClose={() => setIsFullscreen(false)}
          />
        )}
      </div>
    </div>
  );
};

export default App;