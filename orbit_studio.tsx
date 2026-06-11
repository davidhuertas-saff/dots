import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
    Play, Pause, Download, Image as ImageIcon, Video, Box, 
    Settings, Camera, Sliders, Moon, Sun, Monitor, Type, RefreshCw, 
    Layers, Aperture, Activity, Eye, Zap
} from 'lucide-react';

// --- Configuration & Constants ---
const THEMES = {
    dark: {
        bg: 'bg-zinc-950',
        panel: 'bg-zinc-900',
        border: 'border-zinc-800',
        text: 'text-zinc-100',
        textMuted: 'text-zinc-400',
        accent: 'bg-indigo-600',
        accentHover: 'hover:bg-indigo-500',
        controlBg: 'bg-zinc-950',
        canvasBg: '#09090b'
    },
    light: {
        bg: 'bg-zinc-100',
        panel: 'bg-white',
        border: 'border-zinc-200',
        text: 'text-zinc-900',
        textMuted: 'text-zinc-500',
        accent: 'bg-indigo-600',
        accentHover: 'hover:bg-indigo-500',
        controlBg: 'bg-zinc-100',
        canvasBg: '#f4f4f5'
    }
};

const PALETTES = {
    Monochrome: ['#ffffff', '#aaaaaa', '#555555'],
    Neon: ['#ff0055', '#00ffaa', '#5500ff', '#ffaa00'],
    Cosmic: ['#0b1a30', '#1c3d5a', '#3f5d7d', '#8b5a83', '#d67c8a', '#f9c5b5'],
    Cyberpunk: ['#fdf500', '#ff003c', '#00e6f6', '#000000'],
    Nature: ['#2d4c1e', '#5a7a3b', '#e2d893', '#b86f3b', '#7a3e20'],
    Gold: ['#d4af37', '#aa8c2c', '#ebd57c', '#fff2b2']
};

const PRESETS = {
    'Planetary System': {
        systemType: 'orbit', orbitType: 'elliptical', orbitCount: 8, pointCount: 15000, 
        radius: 10, spacing: 3, eccentricity: 0.4, sizeMin: 0.1, sizeMax: 0.8, 
        cameraZ: 40, cameraRotX: 1.2, appearance: 'soft', palette: 'Cosmic', 
        motionSpeed: 1, turbulence: 0
    },
    'Fibonacci Sphere': {
        systemType: 'sphere', orbitType: 'fibonacci', orbitCount: 1, pointCount: 8000, 
        radius: 15, spacing: 1, eccentricity: 0, sizeMin: 0.2, sizeMax: 0.5, 
        cameraZ: 35, cameraRotX: 0, appearance: 'shaded', palette: 'Neon', 
        motionSpeed: 2, turbulence: 0.1
    },
    'Infinite Cube': {
        systemType: 'grid', orbitType: 'cubic', orbitCount: 10, pointCount: 10000, 
        radius: 20, spacing: 2, eccentricity: 0, sizeMin: 0.1, sizeMax: 0.4, 
        cameraZ: 45, cameraRotX: 0.6, appearance: 'flat', palette: 'Cyberpunk', 
        motionSpeed: 0.5, turbulence: 0
    },
    'Swarm Field': {
        systemType: 'swarm', orbitType: 'noise', orbitCount: 1, pointCount: 20000, 
        radius: 25, spacing: 1, eccentricity: 0, sizeMin: 0.05, sizeMax: 0.3, 
        cameraZ: 30, cameraRotX: 0, appearance: 'soft', palette: 'Neon', 
        motionSpeed: 1.5, turbulence: 2.5
    },
    'Perspective Tunnel': {
        systemType: 'grid', orbitType: 'perspective', orbitCount: 20, pointCount: 5000, 
        radius: 10, spacing: 4, eccentricity: 0, sizeMin: 0.2, sizeMax: 1.0, 
        cameraZ: 5, cameraRotX: 0, appearance: 'shaded', palette: 'Monochrome', 
        motionSpeed: 3, turbulence: 0
    }
};

// --- Custom UI Components ---
const Slider = ({ label, value, min, max, step, onChange, themeColors }) => (
    <div className="mb-4">
        <div className="flex justify-between mb-1">
            <label className={`text-[10px] uppercase font-semibold tracking-wider ${themeColors.textMuted}`}>{label}</label>
            <span className={`text-[10px] font-mono ${themeColors.text}`}>{value}</span>
        </div>
        <input 
            type="range" min={min} max={max} step={step} value={value}
            onChange={(e) => onChange(parseFloat(e.target.value))}
            className="w-full h-1 bg-zinc-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
        />
    </div>
);

const Select = ({ label, value, options, onChange, themeColors }) => (
    <div className="mb-4">
        <label className={`block text-[10px] uppercase font-semibold tracking-wider mb-1 ${themeColors.textMuted}`}>{label}</label>
        <select 
            value={value} onChange={(e) => onChange(e.target.value)}
            className={`w-full p-2 text-xs rounded border ${themeColors.controlBg} ${themeColors.border} ${themeColors.text} focus:outline-none focus:border-indigo-500 transition-colors`}
        >
            {options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
        </select>
    </div>
);

// --- Main Application ---
export default function OrbitStudio() {
    const [theme, setTheme] = useState('dark');
    const [isPlaying, setIsPlaying] = useState(true);
    const [engineLoaded, setEngineLoaded] = useState(false);
    const [isExporting, setIsExporting] = useState(false);
    const [config, setConfig] = useState({ ...PRESETS['Planetary System'] });
    
    const mountRef = useRef(null);
    const engineRef = useRef({});
    const reqRef = useRef(null);
    const configRef = useRef(config); // Keep ref synced for animation loop

    const t = THEMES[theme];

    // Sync state to ref for ThreeJS loop
    useEffect(() => { configRef.current = config; }, [config]);

    // Load Three.js core
    useEffect(() => {
        if (window.THREE) {
            setEngineLoaded(true);
            return;
        }
        const script = document.createElement('script');
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
        script.onload = () => setEngineLoaded(true);
        document.head.appendChild(script);
    }, []);

    // Initialize & Update Three.js Scene
    useEffect(() => {
        if (!engineLoaded || !mountRef.current) return;
        const THREE = window.THREE;

        // One-time setup
        if (!engineRef.current.scene) {
            const scene = new THREE.Scene();
            const camera = new THREE.PerspectiveCamera(45, mountRef.current.clientWidth / mountRef.current.clientHeight, 0.1, 1000);
            
            const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
            renderer.setSize(mountRef.current.clientWidth, mountRef.current.clientHeight);
            renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
            mountRef.current.appendChild(renderer.domElement);

            const geometry = new THREE.BufferGeometry();
            
            // Custom Shader Material
            const material = new THREE.ShaderMaterial({
                uniforms: {
                    time: { value: 0 },
                    style: { value: 0 }, // 0: flat, 1: soft, 2: shaded
                    turbulenceParams: { value: 0 }
                },
                vertexShader: `
                    attribute float size;
                    attribute vec3 customColor;
                    varying vec3 vColor;
                    uniform float time;
                    uniform float turbulenceParams;
                    
                    void main() {
                        vColor = customColor;
                        vec3 pos = position;
                        
                        if (turbulenceParams > 0.0) {
                            pos.x += sin(pos.y * 2.0 + time) * turbulenceParams;
                            pos.y += cos(pos.z * 2.0 + time) * turbulenceParams;
                            pos.z += sin(pos.x * 2.0 + time) * turbulenceParams;
                        }

                        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
                        gl_PointSize = size * (300.0 / -mvPosition.z);
                        gl_Position = projectionMatrix * mvPosition;
                    }
                `,
                fragmentShader: `
                    varying vec3 vColor;
                    uniform int style;
                    
                    void main() {
                        vec2 xy = gl_PointCoord.xy - vec2(0.5);
                        float dist = length(xy);
                        
                        if (style == 0) { // Flat
                            if (dist > 0.5) discard;
                            gl_FragColor = vec4(vColor, 1.0);
                        } else if (style == 1) { // Soft
                            float alpha = smoothstep(0.5, 0.1, dist);
                            if (alpha <= 0.0) discard;
                            gl_FragColor = vec4(vColor, alpha);
                        } else { // Shaded
                            if (dist > 0.5) discard;
                            vec3 normal = vec3(xy * 2.0, 0.0);
                            normal.z = sqrt(1.0 - dot(normal.xy, normal.xy));
                            vec3 light = normalize(vec3(1.0, 1.0, 1.0));
                            float diff = max(0.0, dot(normal, light));
                            gl_FragColor = vec4(vColor * (diff * 0.6 + 0.4), 1.0);
                        }
                    }
                `,
                transparent: true,
                depthWrite: false,
                blending: THREE.AdditiveBlending
            });

            const points = new THREE.Points(geometry, material);
            scene.add(points);

            engineRef.current = { scene, camera, renderer, geometry, material, points, time: 0 };

            const handleResize = () => {
                if (!mountRef.current) return;
                camera.aspect = mountRef.current.clientWidth / mountRef.current.clientHeight;
                camera.updateProjectionMatrix();
                renderer.setSize(mountRef.current.clientWidth, mountRef.current.clientHeight);
            };
            window.addEventListener('resize', handleResize);
        }

        // Configuration Update
        const { scene, camera, renderer, geometry, material, points } = engineRef.current;
        const c = config;

        // Camera Update
        camera.position.set(0, 0, c.cameraZ);
        points.rotation.x = c.cameraRotX;
        
        // Background update
        renderer.setClearColor(THEMES[theme].canvasBg, 1);

        // Material Update
        material.uniforms.style.value = c.appearance === 'flat' ? 0 : c.appearance === 'soft' ? 1 : 2;
        material.uniforms.turbulenceParams.value = c.turbulence;

        // Geometry Generation
        const posArray = new Float32Array(c.pointCount * 3);
        const colArray = new Float32Array(c.pointCount * 3);
        const sizeArray = new Float32Array(c.pointCount);

        const colors = PALETTES[c.palette].map(hex => new THREE.Color(hex));

        for (let i = 0; i < c.pointCount; i++) {
            let x = 0, y = 0, z = 0;
            
            if (c.systemType === 'orbit') {
                const orbitIndex = i % c.orbitCount;
                const r = c.radius + (orbitIndex * c.spacing);
                const angle = (i / (c.pointCount / c.orbitCount)) * Math.PI * 2;
                
                if (c.orbitType === 'elliptical') {
                    x = r * Math.cos(angle) * (1 + c.eccentricity);
                    y = r * Math.sin(angle) * (1 - c.eccentricity);
                } else if (c.orbitType === 'spiral') {
                    const t = i / c.pointCount * Math.PI * 10 * c.orbitCount;
                    x = (t * 0.5) * Math.cos(t);
                    y = (t * 0.5) * Math.sin(t);
                } else { // circular
                    x = r * Math.cos(angle);
                    y = r * Math.sin(angle);
                }
                
                // Add noise/depth based on orbit
                z = (Math.random() - 0.5) * c.spacing * 2;

            } else if (c.systemType === 'sphere') {
                const phi = Math.acos(1 - 2 * (i / c.pointCount));
                const theta = Math.PI * (1 + Math.sqrt(5)) * i;
                x = c.radius * Math.cos(theta) * Math.sin(phi);
                y = c.radius * Math.sin(theta) * Math.sin(phi);
                z = c.radius * Math.cos(phi);
            } else if (c.systemType === 'grid') {
                const side = Math.ceil(Math.pow(c.pointCount, 1/3));
                const step = c.spacing;
                const offset = (side * step) / 2;
                const ix = i % side;
                const iy = Math.floor((i / side)) % side;
                const iz = Math.floor(i / (side * side));
                x = ix * step - offset;
                y = iy * step - offset;
                z = iz * step - offset;
            } else if (c.systemType === 'swarm') {
                x = (Math.random() - 0.5) * c.radius * 2;
                y = (Math.random() - 0.5) * c.radius * 2;
                z = (Math.random() - 0.5) * c.radius * 2;
            }

            posArray[i*3] = x;
            posArray[i*3+1] = y;
            posArray[i*3+2] = z;

            // Color assignment (depth or orbit based)
            const colorFactor = (i / c.pointCount) * colors.length;
            const colorIdx = Math.floor(colorFactor) % colors.length;
            const nextIdx = (colorIdx + 1) % colors.length;
            const mix = colorFactor - Math.floor(colorFactor);
            const finalColor = colors[colorIdx].clone().lerp(colors[nextIdx], mix);

            colArray[i*3] = finalColor.r;
            colArray[i*3+1] = finalColor.g;
            colArray[i*3+2] = finalColor.b;

            // Size
            sizeArray[i] = c.sizeMin + Math.random() * (c.sizeMax - c.sizeMin);
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
        geometry.setAttribute('customColor', new THREE.BufferAttribute(colArray, 3));
        geometry.setAttribute('size', new THREE.BufferAttribute(sizeArray, 1));
        geometry.attributes.position.needsUpdate = true;

    }, [config, engineLoaded, theme]);

    // Animation Loop
    useEffect(() => {
        if (!engineLoaded) return;
        
        const animate = () => {
            reqRef.current = requestAnimationFrame(animate);
            if (!isPlaying) return;
            
            const { points, material, renderer, scene, camera } = engineRef.current;
            const c = configRef.current;
            
            engineRef.current.time += 0.01 * c.motionSpeed;
            points.rotation.y = engineRef.current.time * 0.5;
            points.rotation.z = engineRef.current.time * 0.2;
            material.uniforms.time.value = engineRef.current.time * 2.0;

            renderer.render(scene, camera);
        };
        
        animate();
        return () => cancelAnimationFrame(reqRef.current);
    }, [engineLoaded, isPlaying]);

    // Export Functions
    const exportPNG = () => {
        const { renderer, scene, camera } = engineRef.current;
        renderer.render(scene, camera); // ensure latest frame
        const dataURL = renderer.domElement.toDataURL('image/png');
        downloadFile(dataURL, `orbit-studio-${Date.now()}.png`);
    };

    const exportSVG = () => {
        setIsExporting(true);
        setTimeout(() => {
            const { camera, geometry } = engineRef.current;
            const THREE = window.THREE;
            const pos = geometry.attributes.position.array;
            const col = geometry.attributes.customColor.array;
            const sizes = geometry.attributes.size.array;
            const w = mountRef.current.clientWidth;
            const h = mountRef.current.clientHeight;
            
            let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="background-color:${THEMES[theme].canvasBg}">\n`;
            
            const proj = new THREE.Vector3();
            // Create an array to sort points by Z depth for proper SVG rendering
            const renderPoints = [];
            
            for(let i=0; i<config.pointCount; i++) {
                proj.set(pos[i*3], pos[i*3+1], pos[i*3+2]);
                // Apply current rotations
                const { points } = engineRef.current;
                proj.applyEuler(points.rotation);
                proj.project(camera);
                
                if (proj.z >= -1 && proj.z <= 1) { // In frustum
                    const x2d = (proj.x * 0.5 + 0.5) * w;
                    const y2d = (-(proj.y * 0.5) + 0.5) * h;
                    const r = Math.round(col[i*3]*255);
                    const g = Math.round(col[i*3+1]*255);
                    const b = Math.round(col[i*3+2]*255);
                    // Approximate size based on depth
                    const s = Math.max(0.5, sizes[i] * (2 / (proj.z + 2)) * 2); 
                    
                    renderPoints.push({ x: x2d, y: y2d, z: proj.z, r, g, b, s });
                }
            }
            
            // Sort back to front
            renderPoints.sort((a,b) => b.z - a.z);
            
            renderPoints.forEach(p => {
                svg += `<circle cx="${p.x.toFixed(2)}" cy="${p.y.toFixed(2)}" r="${p.s.toFixed(2)}" fill="rgb(${p.r},${p.g},${p.b})" />\n`;
            });
            
            svg += `</svg>`;
            
            const blob = new Blob([svg], { type: 'image/svg+xml' });
            downloadFile(URL.createObjectURL(blob), `orbit-studio-${Date.now()}.svg`);
            setIsExporting(false);
        }, 100);
    };

    const exportVideo = () => {
        setIsExporting(true);
        const { renderer } = engineRef.current;
        const stream = renderer.domElement.captureStream(60);
        const mediaRecorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
        const chunks = [];
        mediaRecorder.ondataavailable = e => chunks.push(e.data);
        mediaRecorder.onstop = () => {
            const blob = new Blob(chunks, { type: 'video/webm' });
            downloadFile(URL.createObjectURL(blob), `orbit-studio-${Date.now()}.webm`);
            setIsExporting(false);
        };
        mediaRecorder.start();
        // Record for 4 seconds
        setTimeout(() => mediaRecorder.stop(), 4000);
    };

    const downloadFile = (url, filename) => {
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
    };

    if (!engineLoaded) {
        return (
            <div className="flex h-screen items-center justify-center bg-zinc-950 text-white font-mono text-sm">
                <RefreshCw className="animate-spin mr-3 h-5 w-5 text-indigo-500" /> 
                INITIALIZING CORE ENGINE...
            </div>
        );
    }

    return (
        <div className={`flex flex-col h-screen font-sans transition-colors duration-300 ${t.bg} ${t.text}`}>
            
            {/* --- TOP HEADER --- */}
            <header className={`h-14 flex items-center justify-between px-6 border-b ${t.border} ${t.panel} shrink-0`}>
                <div className="flex items-center space-x-2">
                    <Aperture className="h-6 w-6 text-indigo-500" />
                    <span className="font-bold tracking-widest uppercase text-sm">Orbit Studio</span>
                </div>

                <div className="flex items-center space-x-4">
                    <Select 
                        value={Object.keys(PRESETS).find(key => PRESETS[key].systemType === config.systemType) || 'Custom'} 
                        options={Object.keys(PRESETS)} 
                        onChange={(val) => setConfig({...PRESETS[val]})} 
                        themeColors={t}
                    />
                </div>

                <div className="flex items-center space-x-3">
                    <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className={`p-2 rounded hover:bg-zinc-800 transition-colors ${t.textMuted} hover:${t.text}`}>
                        {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                    </button>
                    <div className={`w-px h-6 ${t.border}`}></div>
                    <button onClick={exportSVG} disabled={isExporting} className={`flex items-center px-3 py-1.5 text-xs font-semibold rounded border ${t.border} hover:bg-zinc-800 transition-colors`}>
                        <Box className="h-3.5 w-3.5 mr-2" /> SVG
                    </button>
                    <button onClick={exportPNG} disabled={isExporting} className={`flex items-center px-3 py-1.5 text-xs font-semibold rounded border ${t.border} hover:bg-zinc-800 transition-colors`}>
                        <ImageIcon className="h-3.5 w-3.5 mr-2" /> PNG
                    </button>
                    <button onClick={exportVideo} disabled={isExporting} className={`flex items-center px-3 py-1.5 text-xs font-semibold rounded bg-indigo-600 text-white hover:bg-indigo-500 transition-colors`}>
                        {isExporting ? <RefreshCw className="h-3.5 w-3.5 mr-2 animate-spin" /> : <Video className="h-3.5 w-3.5 mr-2" />}
                        MP4
                    </button>
                </div>
            </header>

            {/* --- MAIN WORKSPACE --- */}
            <div className="flex flex-1 overflow-hidden">
                
                {/* LEFT PANEL: STRUCTURE */}
                <aside className={`w-80 overflow-y-auto border-r ${t.border} ${t.panel} shrink-0 custom-scrollbar`}>
                    <div className="p-6">
                        <div className={`flex items-center mb-6 pb-2 border-b ${t.border}`}>
                            <Layers className="h-4 w-4 mr-2 text-indigo-500" />
                            <h2 className="text-xs font-bold uppercase tracking-widest">Structure</h2>
                        </div>
                        
                        <Select label="System Architecture" value={config.systemType} options={['orbit', 'sphere', 'grid', 'swarm']} 
                                onChange={v => setConfig({...config, systemType: v})} themeColors={t} />
                        
                        {config.systemType === 'orbit' && (
                            <Select label="Orbit Path" value={config.orbitType} options={['circular', 'elliptical', 'spiral']} 
                                    onChange={v => setConfig({...config, orbitType: v})} themeColors={t} />
                        )}

                        <div className="mt-8">
                            <Slider label="Total Points" value={config.pointCount} min={1000} max={50000} step={1000} 
                                    onChange={v => setConfig({...config, pointCount: v})} themeColors={t} />
                            
                            {(config.systemType === 'orbit' || config.systemType === 'grid') && (
                                <Slider label="Modules / Orbits" value={config.orbitCount} min={1} max={50} step={1} 
                                        onChange={v => setConfig({...config, orbitCount: v})} themeColors={t} />
                            )}
                            
                            <Slider label="Scale / Radius" value={config.radius} min={5} max={50} step={1} 
                                    onChange={v => setConfig({...config, radius: v})} themeColors={t} />
                            
                            <Slider label="Distribution Spacing" value={config.spacing} min={0.1} max={10} step={0.1} 
                                    onChange={v => setConfig({...config, spacing: v})} themeColors={t} />

                            {config.orbitType === 'elliptical' && (
                                <Slider label="Eccentricity" value={config.eccentricity} min={0} max={0.9} step={0.1} 
                                        onChange={v => setConfig({...config, eccentricity: v})} themeColors={t} />
                            )}
                        </div>

                        <div className={`flex items-center mt-10 mb-6 pb-2 border-b ${t.border}`}>
                            <Camera className="h-4 w-4 mr-2 text-indigo-500" />
                            <h2 className="text-xs font-bold uppercase tracking-widest">Camera</h2>
                        </div>

                        <Slider label="Z-Distance" value={config.cameraZ} min={10} max={100} step={1} 
                                onChange={v => setConfig({...config, cameraZ: v})} themeColors={t} />
                        <Slider label="X-Rotation (Tilt)" value={config.cameraRotX} min={-Math.PI} max={Math.PI} step={0.1} 
                                onChange={v => setConfig({...config, cameraRotX: v})} themeColors={t} />
                    </div>
                </aside>

                {/* VIEWPORT */}
                <main className="flex-1 relative overflow-hidden bg-black flex flex-col">
                    {/* Viewport overlay labels */}
                    <div className="absolute top-4 left-4 z-10 flex space-x-2 pointer-events-none">
                        <span className={`px-2 py-1 text-[10px] uppercase tracking-wider bg-black/50 backdrop-blur text-white rounded border border-white/10`}>
                            {config.systemType} // {config.pointCount.toLocaleString()} pts
                        </span>
                    </div>
                    
                    <div ref={mountRef} className="flex-1 w-full h-full outline-none cursor-move" />

                    {/* TIMELINE */}
                    <div className={`h-16 border-t ${t.border} ${t.panel} flex items-center px-4 shrink-0`}>
                        <button onClick={() => setIsPlaying(!isPlaying)} className={`p-3 rounded-full ${t.accent} text-white mr-4 shadow-lg hover:scale-105 transition-transform`}>
                            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
                        </button>
                        <div className="flex-1 flex items-center space-x-4">
                            <span className={`text-[10px] font-mono ${t.textMuted}`}>00:00:00</span>
                            <div className="flex-1 h-1.5 bg-zinc-800 rounded-full overflow-hidden relative">
                                <div className={`absolute left-0 top-0 bottom-0 w-1/3 bg-indigo-500 rounded-full ${isPlaying ? 'animate-pulse' : ''}`}></div>
                            </div>
                            <span className={`text-[10px] font-mono ${t.textMuted}`}>LIVE</span>
                        </div>
                    </div>
                </main>

                {/* RIGHT PANEL: APPEARANCE */}
                <aside className={`w-80 overflow-y-auto border-l ${t.border} ${t.panel} shrink-0 custom-scrollbar`}>
                    <div className="p-6">
                        <div className={`flex items-center mb-6 pb-2 border-b ${t.border}`}>
                            <Eye className="h-4 w-4 mr-2 text-indigo-500" />
                            <h2 className="text-xs font-bold uppercase tracking-widest">Appearance</h2>
                        </div>
                        
                        <Select label="Material Style" value={config.appearance} options={['flat', 'soft', 'shaded']} 
                                onChange={v => setConfig({...config, appearance: v})} themeColors={t} />
                        
                        <Select label="Color Palette" value={config.palette} options={Object.keys(PALETTES)} 
                                onChange={v => setConfig({...config, palette: v})} themeColors={t} />

                        {/* Palette Preview */}
                        <div className="flex h-4 rounded overflow-hidden mb-8">
                            {PALETTES[config.palette].map((c, i) => (
                                <div key={i} className="flex-1" style={{ backgroundColor: c }}></div>
                            ))}
                        </div>

                        <Slider label="Min Point Size" value={config.sizeMin} min={0.01} max={1.0} step={0.01} 
                                onChange={v => setConfig({...config, sizeMin: v})} themeColors={t} />
                        <Slider label="Max Point Size" value={config.sizeMax} min={0.1} max={3.0} step={0.1} 
                                onChange={v => setConfig({...config, sizeMax: v})} themeColors={t} />

                        <div className={`flex items-center mt-10 mb-6 pb-2 border-b ${t.border}`}>
                            <Activity className="h-4 w-4 mr-2 text-indigo-500" />
                            <h2 className="text-xs font-bold uppercase tracking-widest">Motion Dynamics</h2>
                        </div>

                        <Slider label="Global Speed" value={config.motionSpeed} min={0} max={5} step={0.1} 
                                onChange={v => setConfig({...config, motionSpeed: v})} themeColors={t} />
                        
                        <Slider label="Noise Turbulence" value={config.turbulence} min={0} max={10} step={0.1} 
                                onChange={v => setConfig({...config, turbulence: v})} themeColors={t} />
                    </div>
                </aside>
            </div>
            
            <style dangerouslySetInnerHTML={{__html:`
                .custom-scrollbar::-webkit-scrollbar { width: 6px; }
                .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
                .custom-scrollbar::-webkit-scrollbar-thumb { background-color: #3f3f46; border-radius: 10px; }
            `}} />
        </div>
    );
}