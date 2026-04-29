import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useAuth } from '../App';
import { Camera, AccessPoint, Alert } from '../types';
import { 
  MapPin, ZoomIn, ZoomOut, Layers, Video, Wifi, 
  X, Shield, Activity, Maximize, Lock, Unlock, 
  Crosshair, Target, Archive, ArrowUpRight, Database, Settings2, Building
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
// WE IMPORTED ImageOverlay HERE!
import { MapContainer, TileLayer, Marker, Popup, Polygon, ImageOverlay } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// --- BULLETPROOF GEOMETRIC MATH ENGINE ---
const calculateFovPolygon = (lat: any, lng: any, heading: any, fov: any, radiusMeters: number = 25): [number, number][] => {
  const nLat = Number(lat);
  const nLng = Number(lng);
  const nHeading = Number(heading);
  const nFov = Number(fov);
  
  if (isNaN(nLat) || isNaN(nLng)) return []; 

  const earthRadius = 6378137;
  const points: [number, number][] = [[nLat, nLng]]; 
  
  const startAngle = nHeading - (nFov / 2);
  const endAngle = nHeading + (nFov / 2);
  
  for (let angle = startAngle; angle <= endAngle; angle += 5) {
    const rad = (angle * Math.PI) / 180;
    const dLat = (radiusMeters * Math.cos(rad)) / earthRadius;
    const dLng = (radiusMeters * Math.sin(rad)) / (earthRadius * Math.cos((nLat * Math.PI) / 180));
    points.push([nLat + (dLat * 180) / Math.PI, nLng + (dLng * 180) / Math.PI]);
  }
  return points;
};

const getAimHandlePosition = (lat: any, lng: any, heading: any, radiusMeters: number = 25): [number, number] => {
  const nLat = Number(lat);
  const nLng = Number(lng);
  const nHeading = Number(heading);
  
  if (isNaN(nLat) || isNaN(nLng)) return [0, 0];

  const earthRadius = 6378137;
  const rad = (nHeading * Math.PI) / 180;
  const dLat = (radiusMeters * Math.cos(rad)) / earthRadius;
  const dLng = (radiusMeters * Math.sin(rad)) / (earthRadius * Math.cos((nLat * Math.PI) / 180));
  return [nLat + (dLat * 180) / Math.PI, nLng + (dLng * 180) / Math.PI];
};

// --- ICONS ---
const createAimIcon = () => L.divIcon({
  html: `<div style="width: 16px; height: 16px; background: #eab308; border: 2px solid white; border-radius: 50%; box-shadow: 0 0 10px #eab308; cursor: crosshair;"></div>`,
  className: 'custom-aim-icon', iconSize: [16, 16], iconAnchor: [8, 8]
});

const createAnchorIcon = () => L.divIcon({
  html: `<div style="position: relative;"><div style="position: absolute; width: 60px; height: 60px; background: #eab308; border-radius: 50%; opacity: 0.15; animation: radarPulse 3s infinite; pointer-events: none; left: -18px; top: -18px;"></div><div style="width: 24px; height: 24px; background: #151518; border: 2px solid #eab308; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #eab308; filter: drop-shadow(0 0 8px rgba(234, 179, 8, 0.8)); box-shadow: 0 0 0 2px rgba(0,0,0,0.8); z-index: 9999; cursor: pointer;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="16"></line><line x1="8" y1="12" x2="16" y2="12"></line></svg></div></div>`,
  className: 'custom-anchor-icon', iconSize: [24, 24], iconAnchor: [12, 12],
});

const createEntityIcon = (type: string, status: string, isBlocked: boolean, isSelected: boolean, heading: number = 0) => {
  const isOnline = status === 'online';
  const color = isBlocked ? '#f43f5e' : isOnline ? '#10b981' : '#64748b';
  const glow = isSelected ? `drop-shadow(0 0 12px ${color}) drop-shadow(0 0 24px ${color})` : isOnline && !isBlocked ? 'drop-shadow(0 0 4px rgba(16, 185, 129, 0.5))' : 'none';
  const pulseHtml = isSelected ? `<div style="position: absolute; width: 40px; height: 40px; background: ${color}; border-radius: 50%; opacity: 0.2; animation: radarPulse 2s infinite; pointer-events: none; left: -10px; top: -10px;"></div>` : '';
  const rotation = type === 'Camera' ? (heading - 90) : 0; 
  const innerIcon = type === 'Camera' ? `<div style="display: flex;"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M23 7l-7 5 7 5V7z"></path><rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect></svg></div>` : `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.55a11 11 0 0 1 14.08 0"></path><path d="M1.42 9a16 16 0 0 1 21.16 0"></path><path d="M8.53 16.11a6 6 0 0 1 6.95 0"></path><line x1="12" y1="20" x2="12.01" y2="20"></line></svg>`;

  return L.divIcon({
    html: `<div style="position: relative;">${pulseHtml}<div style="width: 24px; height: 24px; background: #151518; border: 2px solid ${color}; border-radius: ${type === 'Camera' ? '4px' : '50%'}; display: flex; align-items: center; justify-content: center; color: ${color}; filter: ${glow}; transform: rotate(${rotation}deg); box-shadow: 0 0 0 2px rgba(0,0,0,0.8); transition: transform 0.1s ease-out; z-index: ${isSelected ? 1000 : 1}; cursor: pointer;">${innerIcon}</div></div>`,
    className: 'custom-entity-icon', iconSize: [24, 24], iconAnchor: [12, 12],
  });
};

export default function MapView() {
  const { token, socket } = useAuth();
  
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [accessPoints, setAccessPoints] = useState<AccessPoint[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [viewMode, setViewMode] = useState<'all' | 'cameras' | 'aps'>('all');
  const [isEditMode, setIsEditMode] = useState(false);
  
  // NEW STATE: Floor Plan Toggle
  const [showFloorPlan, setShowFloorPlan] = useState(false);
  const [selectedEntity, setSelectedEntity] = useState<{type: 'camera' | 'ap' | 'anchor', data: any} | null>(null);

  const mapRef = useRef<L.Map | null>(null);
  const mapWrapperRef = useRef<HTMLDivElement>(null);
  const liveCoordsRef = useRef<HTMLSpanElement>(null);
  const [mapLayer, setMapLayer] = useState<'dark' | 'satellite' | 'enterprise'>('enterprise');  const [siteAnchor, setSiteAnchor] = useState<[number, number]>(() => {
    try {
      const saved = localStorage.getItem('cctv_site_anchor');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length === 2) {
          return [Number(parsed[0]), Number(parsed[1])];
        }
      }
    } catch (e) { console.error("Corrupted Anchor memory cleared."); }
    return [32.3275, -9.2626]; 
  });

  // --- FLOOR PLAN CONFIGURATION ---
  // These coordinates draw a rectangle exactly where the image will stretch. 
  // It is currently centered around your tactical anchor!
  const floorPlanBounds: L.LatLngBoundsExpression = [
    [siteAnchor[0] + 0.0008, siteAnchor[1] - 0.0012], // North West Corner
    [siteAnchor[0] - 0.0008, siteAnchor[1] + 0.0012]  // South East Corner
  ];
  // Example generic blueprint SVG
  const floorPlanUrl = "https://upload.wikimedia.org/wikipedia/commons/4/4c/Floor_plan_example.svg";

  const toggleLayer = () => setMapLayer(prev => prev === 'dark' ? 'enterprise' : prev === 'enterprise' ? 'satellite' : 'dark');
  const handleZoomIn = () => mapRef.current?.zoomIn();
  const handleZoomOut = () => mapRef.current?.zoomOut();
  const handleRecenter = () => mapRef.current?.flyTo(siteAnchor, 17, { duration: 1.5 });
  const toggleFullScreen = () => !document.fullscreenElement ? mapWrapperRef.current?.requestFullscreen() : document.exitFullscreen();

  useEffect(() => {
    const fetchTopology = async () => {
      try {
         const [camRes, apRes] = await Promise.all([
            fetch('/api/cameras', { headers: { Authorization: `Bearer ${token}` } }),
            fetch('/api/access-points', { headers: { Authorization: `Bearer ${token}` } })
         ]);
         setCameras(await camRes.json());
         setAccessPoints(await apRes.json());
      } catch (err) {} finally { setLoading(false); }
    };
    fetchTopology();
  }, [token]);

  // --- 1. BULLETPROOF BACKGROUND SYNC ---
  useEffect(() => {
    if (isEditMode) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch('/api/cameras', { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) return;
        const freshCameras = await res.json();
        
        setCameras(prevCameras => {
           let hasChanges = false;
           const nextCameras = [...prevCameras];
           
           for (const fresh of freshCameras) {
              const idx = nextCameras.findIndex(c => c.id === fresh.id);
              if (idx !== -1) {
                 // Safely update the status using case-insensitive matching
                 if (String(nextCameras[idx].status).toLowerCase() !== String(fresh.status).toLowerCase()) {
                    nextCameras[idx] = { ...nextCameras[idx], status: fresh.status };
                    hasChanges = true;
                 }
              } else {
                 // IF A BRAND NEW CAMERA WAS JUST ADDED, PULL IT IN IMMEDIATELY!
                 nextCameras.push(fresh);
                 hasChanges = true;
              }
           }
           return hasChanges ? nextCameras : prevCameras;
        });
      } catch (err) {}
    }, 3000); 
    return () => clearInterval(interval);
  }, [token, isEditMode]);

  // --- 2. BULLETPROOF WEBSOCKET LISTENER ---
  useEffect(() => {
    if (!socket) return;
    
    // Listen for direct status overrides
    const handleCameraUpdate = (data: any) => {
      setCameras(prev => prev.map(c => c.id == (data.camera_id || data.id) ? { ...c, ...data } : c));
      setSelectedEntity(prev => (prev && prev.data?.id == (data.camera_id || data.id) && prev.type === 'camera') ? { ...prev, data: { ...prev.data, ...data } } : prev);
    };
    
    // Listen for map movements
    const handleCameraMove = (data: any) => {
      setCameras(prev => prev.map(c => c.id == data.id ? { ...c, lat: Number(data.lat), lng: Number(data.lng), heading: Number(data.heading), fov_angle: Number(data.fov_angle) } : c));
    };
    
    // Listen for backend pings
    const handleTelemetry = (payload: any) => {
      if (payload.status) {
         setCameras(prev => prev.map(c => c.id == payload.camera_id ? { ...c, status: payload.status } : c));
      }
    };

    socket.on("camera_update", handleCameraUpdate);
    socket.on("camera_moved", handleCameraMove);
    socket.on("camera_telemetry_update", handleTelemetry);
    
    return () => { 
      socket.off("camera_update", handleCameraUpdate); 
      socket.off("camera_moved", handleCameraMove); 
      socket.off("camera_telemetry_update", handleTelemetry);
    };
  }, [socket]);

  const deployedEntities = useMemo(() => {
    const list: any[] = [];
    if (viewMode === 'all' || viewMode === 'cameras') {
      cameras.filter(c => c.lat != null && c.lng != null).forEach(c => list.push({ ...c, lat: Number(c.lat), lng: Number(c.lng), heading: Number(c.heading || 0), fov_angle: Number(c.fov_angle || 90), entityType: 'Camera' }));
    }
    if (viewMode === 'all' || viewMode === 'aps') {
      accessPoints.filter(ap => ap.lat != null && ap.lng != null).forEach(ap => list.push({ ...ap, lat: Number(ap.lat), lng: Number(ap.lng), entityType: 'Access Point' }));
    }
    return list;
  }, [cameras, accessPoints, viewMode]);

  const stowedCameras = useMemo(() => {
    return cameras
      .filter(c => c.lat == null || c.lng == null)
      .sort((a, b) => {
        const statusA = String(a.status).toLowerCase();
        const statusB = String(b.status).toLowerCase();
        if (statusA === 'online' && statusB !== 'online') return -1;
        if (statusA !== 'online' && statusB === 'online') return 1;
        return 0;
      });
  }, [cameras]);
  const updateNodeSpatial = async (entity: any, lat: number | null, lng: number | null, heading: number = 0, fov_angle: number = 90) => {
    const nLat = lat != null ? Number(lat) : null;
    const nLng = lng != null ? Number(lng) : null;
    const nHeading = Number(heading);
    const nFov = Number(fov_angle);

    const endpoint = entity.entityType === 'Camera' ? `/api/cameras/${entity.id}/location` : `/api/access-points/${entity.id}/location`;
    
    if (entity.entityType === 'Camera') {
      setCameras(prev => prev.map(c => c.id === entity.id ? { ...c, lat: nLat, lng: nLng, heading: nHeading, fov_angle: nFov } : c));
    } else {
      setAccessPoints(prev => prev.map(a => a.id === entity.id ? { ...a, lat: nLat, lng: nLng } : a));
    }

    setSelectedEntity(prev => (prev && prev.data?.id === entity.id && prev.type === (entity.entityType === 'Camera' ? 'camera' : 'ap')) ? { ...prev, data: { ...prev.data, lat: nLat, lng: nLng, heading: nHeading, fov_angle: nFov } } : prev);

    try {
      await fetch(endpoint, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ lat: nLat, lng: nLng, heading: nHeading, fov_angle: nFov })
      });
    } catch (err) { console.error("Failed to save telemetry:", err); }
  };

  const handleMarkerDragEnd = async (entity: any, e: L.DragEndEvent) => {
    const position = e.target.getLatLng();
    await updateNodeSpatial(entity, position.lat, position.lng, entity.heading, entity.fov_angle);
  };

  const handleStowNode = async (entity: any) => {
    await updateNodeSpatial(entity, null, null, entity.heading, entity.fov_angle);
    setSelectedEntity({ type: 'anchor', data: null });
  };

  const handleDeployNode = async (entity: any) => {
    const [lat, lng] = siteAnchor;
    await updateNodeSpatial(entity, lat, lng, entity.heading || 0, entity.fov_angle || 90);
    setSelectedEntity({ type: entity.entityType === 'Camera' ? 'camera' : 'ap', data: { ...entity, lat, lng, heading: entity.heading || 0, fov_angle: entity.fov_angle || 90 } });
    mapRef.current?.flyTo(siteAnchor, 18, { duration: 1 });
  };

  if (loading) return <div className="h-[700px] flex items-center justify-center bg-brand-bg rounded-3xl border border-white/5 shadow-2xl"><Activity className="animate-pulse text-blue-500" size={48} /></div>;

  return (
    <div className="space-y-8 pb-20">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
           <div className="p-3 bg-blue-600 rounded-2xl shadow-lg shadow-blue-600/20"><MapPin className="text-white" size={24} /></div>
           <div>
             <h2 className="text-2xl font-bold tracking-tight text-white mb-1">Institutional Topology</h2>
             <p className="text-xs text-slate-500 uppercase tracking-widest font-black">Deployment Engine Active</p>
           </div>
        </div>
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-8">
        <div className="xl:col-span-3">
          <div ref={mapWrapperRef} className="relative bg-black rounded-[2.5rem] border border-white/5 h-[700px] overflow-hidden group shadow-[0_30px_100px_rgba(0,0,0,0.5)]">
            <MapContainer center={siteAnchor} zoom={18} ref={mapRef} style={{ height: '100%', width: '100%', filter: mapLayer === 'dark' ? 'brightness(0.7) contrast(1.2) saturate(0.5)' : 'none' }} zoomControl={false} attributionControl={false}>
              <TileLayer url={mapLayer === 'dark' ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" : mapLayer === 'satellite' ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" : "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"} />
              
              {/* --- THE INDOOR FLOOR PLAN OVERLAY --- */}
              {showFloorPlan && (
                <ImageOverlay
                  url={"/blueprint.png"}
                  bounds={floorPlanBounds}
                  className="tactical-blueprint-overlay"
                  zIndex={10}
                />
              )}
              
              <Marker position={siteAnchor} draggable={isEditMode} icon={createAnchorIcon()} eventHandlers={{ click: () => setSelectedEntity({ type: 'anchor', data: null }), dragstart: (e) => e.target.getElement()?.classList.add('marker-dragging'), dragend: (e) => { e.target.getElement()?.classList.remove('marker-dragging'); const newCoords: [number, number] = [Number(e.target.getLatLng().lat), Number(e.target.getLatLng().lng)]; setSiteAnchor(newCoords); localStorage.setItem('cctv_site_anchor', JSON.stringify(newCoords)); } }}>
                {!isEditMode && <Popup className="custom-map-popup" closeButton={false}><div className="p-2 text-center min-w-[120px]"><p className="text-[9px] font-black uppercase tracking-[0.2em] text-amber-500 mb-1">HQ Reference</p><p className="text-xs font-black text-white">Click to Access Bay</p></div></Popup>}
              </Marker>

              {deployedEntities.map((entity) => {
                const isSelected = selectedEntity?.data?.id === entity.id && selectedEntity?.type === (entity.entityType === 'Camera' ? 'camera' : 'ap');
                const heading = entity.heading || 0;
                const fov = entity.fov_angle || 90;
                const color = entity.status === 'online' ? '#10b981' : '#f43f5e';

                return (
                  <React.Fragment key={`${entity.entityType}-${entity.id}`}>
                    <Marker 
                      position={[entity.lat, entity.lng]}
                      draggable={isEditMode} 
                      icon={createEntityIcon(entity.entityType, entity.status, entity.is_blocked, isSelected, heading)}
                      eventHandlers={{
                        click: (e) => { L.DomEvent.stopPropagation(e); setSelectedEntity({ type: entity.entityType === 'Camera' ? 'camera' : 'ap', data: entity }); },
                        dragstart: (e) => e.target.getElement()?.classList.add('marker-dragging'),
                        drag: (e) => { if (liveCoordsRef.current && isSelected) liveCoordsRef.current.innerText = `${e.target.getLatLng().lat.toFixed(4)}, ${e.target.getLatLng().lng.toFixed(4)}`; },
                        dragend: (e) => { e.target.getElement()?.classList.remove('marker-dragging'); handleMarkerDragEnd(entity, e); }
                      }}
                    />

                    {entity.entityType === 'Camera' && (
                      <Polygon 
                        positions={calculateFovPolygon(entity.lat, entity.lng, heading, fov)}
                        pathOptions={{ color: color, fillColor: color, fillOpacity: isSelected ? 0.25 : 0.08, weight: isSelected ? 2 : 1, dashArray: '4, 4' }}
                      />
                    )}

                    {isEditMode && isSelected && entity.entityType === 'Camera' && (
                       <Marker
                         position={getAimHandlePosition(entity.lat, entity.lng, heading)}
                         draggable={true}
                         icon={createAimIcon()}
                         eventHandlers={{
                           drag: (e) => {
                             const handleLatLng = e.target.getLatLng();
                             const dy = handleLatLng.lat - entity.lat;
                             const dx = handleLatLng.lng - entity.lng;
                             let newHeading = Math.atan2(dx, dy) * (180 / Math.PI);
                             if (newHeading < 0) newHeading += 360;
                             setCameras(prev => prev.map(c => c.id === entity.id ? { ...c, heading: newHeading } : c));
                             if (liveCoordsRef.current) liveCoordsRef.current.innerText = `Heading: ${newHeading.toFixed(1)}°`;
                           },
                           dragend: (e) => {
                             const handleLatLng = e.target.getLatLng();
                             const dy = handleLatLng.lat - entity.lat;
                             const dx = handleLatLng.lng - entity.lng;
                             let finalHeading = Math.atan2(dx, dy) * (180 / Math.PI);
                             if (finalHeading < 0) finalHeading += 360;
                             updateNodeSpatial(entity, entity.lat, entity.lng, finalHeading, fov);
                           }
                         }}
                       />
                    )}
                  </React.Fragment>
                );
              })}
            </MapContainer>

            <div className="absolute top-8 left-8 z-[1000] pointer-events-none">
               <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="bg-brand-bg/80 backdrop-blur-2xl border border-white/5 p-6 rounded-[2rem] shadow-2xl pointer-events-auto min-w-[240px]">
                  <div className="flex justify-between items-center mb-1">
                     <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Active Map Nodes</span>
                     <span className="text-[11px] font-mono font-black text-emerald-500">{deployedEntities.length}</span>
                  </div>
               </motion.div>
            </div>

            <div className="absolute bottom-8 left-8 z-[1000] pointer-events-none">
               <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3 pointer-events-auto">
                  <button onClick={() => setIsEditMode(!isEditMode)} className={`p-4 backdrop-blur-2xl border rounded-2xl shadow-2xl transition-all ${isEditMode ? 'bg-amber-500/20 border-amber-500/50 text-amber-400 animate-pulse' : 'bg-brand-bg/80 border-white/5 text-slate-500 hover:text-white hover:bg-white/5'}`} title="Lock/Unlock Topology">
                     {isEditMode ? <Unlock size={20} /> : <Lock size={20} />}
                  </button>
                  <button onClick={toggleLayer} className={`p-4 backdrop-blur-2xl border rounded-2xl shadow-2xl transition-all ${mapLayer === 'satellite' ? 'bg-blue-600/20 border-blue-500/30 text-white' : 'bg-brand-bg/80 border-white/5 text-slate-500 hover:text-white hover:bg-blue-600/20'}`} title="Toggle GPS Tile Layer">
                     <Layers size={20} />
                  </button>
                  {/* NEW BUTTON: Toggles the Architectural Blueprint */}
                  <button onClick={() => setShowFloorPlan(!showFloorPlan)} className={`p-4 backdrop-blur-2xl border rounded-2xl shadow-2xl transition-all ${showFloorPlan ? 'bg-blue-600/20 border-blue-500/30 text-white' : 'bg-brand-bg/80 border-white/5 text-slate-500 hover:text-white hover:bg-white/5'}`} title="Toggle Facility Blueprint">
                     <Building size={20} />
                  </button>
                  <button onClick={handleRecenter} className="p-4 bg-brand-bg/80 backdrop-blur-2xl border border-white/5 rounded-2xl shadow-2xl text-amber-500 hover:text-amber-400 hover:bg-amber-500/10 hover:border-amber-500/30 transition-all" title="Recenter to HQ Anchor">
                     <Target size={20} />
                  </button>
                  <div className="flex bg-brand-bg/80 backdrop-blur-2xl border border-white/5 rounded-2xl shadow-2xl overflow-hidden">
                     <button onClick={handleZoomIn} className="p-4 text-slate-500 hover:text-white hover:bg-white/5 border-r border-white/5"><ZoomIn size={20} /></button>
                     <button onClick={handleZoomOut} className="p-4 text-slate-500 hover:text-white hover:bg-white/5"><ZoomOut size={20} /></button>
                  </div>
               </motion.div>
            </div>
            
            <AnimatePresence>
              {isEditMode && (
                <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="absolute top-8 left-1/2 -translate-x-1/2 z-[1000] bg-amber-500/20 backdrop-blur-md border border-amber-500/50 px-6 py-2 rounded-full flex items-center gap-2 pointer-events-none">
                  <Unlock size={14} className="text-amber-400" />
                  <span className="text-[10px] font-black uppercase tracking-widest text-amber-400">Topology Unlocked - Drag Nodes, Aim Cones</span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* --- DYNAMIC SIDEBAR --- */}
        <div className="space-y-6">
           <AnimatePresence mode="wait">
             {selectedEntity?.type === 'anchor' ? (
               <motion.div key="bay" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="glass-card p-8 flex flex-col h-[700px] bg-brand-bg/50 backdrop-blur-3xl border border-amber-500/20 shadow-[0_20px_100px_rgba(0,0,0,0.5)] overflow-hidden">
                 <div className="flex justify-between items-start mb-8">
                    <div>
                       <span className="text-[10px] font-black text-amber-500 uppercase tracking-[0.3em] mb-1 flex items-center gap-2"><Database size={12} /> Hardware Stash</span>
                       <h3 className="text-lg font-black text-white uppercase tracking-tight">Deployment Bay</h3>
                    </div>
                    <button onClick={() => setSelectedEntity(null)} className="p-3 bg-white/5 hover:bg-rose-500/20 text-slate-500 hover:text-rose-500 rounded-2xl border border-white/5"><X size={20} /></button>
                 </div>
                 
                 <div className="flex-1 overflow-y-auto pr-2 space-y-3 custom-scrollbar">
                   {stowedCameras.length === 0 ? (
                      <div className="p-8 text-center border border-dashed border-white/10 rounded-3xl mt-10">
                         <Archive className="mx-auto text-slate-600 mb-4" size={32} />
                         <p className="text-[11px] font-black text-slate-500 uppercase tracking-widest">All Nodes Deployed</p>
                      </div>
                   ) : (
                     stowedCameras.map(cam => (
                       <div key={cam.id} className="p-4 bg-black/40 border border-white/5 rounded-2xl flex items-center justify-between group hover:border-amber-500/30 transition-all">
                          <div>
                            <p className="text-xs font-black text-white">{cam.name}</p>
                            <span className={`text-[9px] font-black uppercase tracking-widest ${cam.status === 'online' ? 'text-emerald-500' : 'text-slate-500'}`}>{cam.status}</span>
                          </div>
                          <button onClick={() => handleDeployNode({ ...cam, entityType: 'Camera' })} className="px-4 py-2 bg-amber-500/10 text-amber-500 hover:bg-amber-500 hover:text-black rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2">
                            <ArrowUpRight size={14} /> Deploy
                          </button>
                       </div>
                     ))
                   )}
                 </div>
               </motion.div>
             ) : 
             
             selectedEntity ? (
               <motion.div key="details" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="glass-card p-8 flex flex-col h-full bg-brand-bg/50 backdrop-blur-3xl border border-white/10 shadow-[0_20px_100px_rgba(0,0,0,0.5)] overflow-hidden">
                 <div className="flex justify-between items-start mb-6">
                    <div>
                       <span className="text-[10px] font-black text-blue-500 uppercase tracking-[0.3em] mb-1 flex items-center gap-2"><Crosshair size={12} /> {selectedEntity.type} Profile</span>
                       <h3 className="text-lg font-black text-white uppercase tracking-tight">{selectedEntity.data.name}</h3>
                    </div>
                    <button onClick={() => setSelectedEntity(null)} className="p-3 bg-white/5 hover:bg-rose-500/20 text-slate-500 hover:text-rose-500 rounded-2xl border border-white/5"><X size={20} /></button>
                 </div>
                 
                 <div className="aspect-video bg-black rounded-3xl border border-white/10 mb-6 overflow-hidden relative shadow-2xl">
                    {selectedEntity.type === 'camera' ? (
                       <img 
                         src={(selectedEntity.data as Camera).ip_simulated} 
                         crossOrigin="anonymous" 
                         className="w-full h-full object-cover opacity-60" 
                         alt="Stream" 
                         onLoad={() => {
                           if (selectedEntity.data.status !== 'online') {
                             updateNodeSpatial(selectedEntity.data, selectedEntity.data.lat, selectedEntity.data.lng, selectedEntity.data.heading, selectedEntity.data.fov_angle);
                             fetch(`/api/cameras/${selectedEntity.data.id}/status`, { method: 'PUT', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }, body: JSON.stringify({ status: 'online' }) }).catch(() => {});
                           }
                         }}
                         onError={() => {
                           if (selectedEntity.data.status !== 'offline') {
                             updateNodeSpatial(selectedEntity.data, selectedEntity.data.lat, selectedEntity.data.lng, selectedEntity.data.heading, selectedEntity.data.fov_angle);
                             fetch(`/api/cameras/${selectedEntity.data.id}/status`, { method: 'PUT', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }, body: JSON.stringify({ status: 'offline' }) }).catch(() => {});
                           }
                         }}
                       />
                    ) : (
                       <div className="absolute inset-0 flex flex-col items-center justify-center"><Wifi size={48} className="text-blue-500/20" /></div>
                    )}
                 </div>

                 <div className="grid grid-cols-2 gap-4 mb-4">
                    <div className="p-4 bg-white/[0.02] rounded-2xl border border-white/5">
                       <span className="text-[9px] font-black text-slate-600 uppercase block mb-1 tracking-widest">Status</span>
                       <span className={`text-[12px] font-black uppercase tracking-widest ${selectedEntity.data.status === 'online' ? 'text-emerald-500' : 'text-rose-500'}`}>{selectedEntity.data.status}</span>
                    </div>
                    <div className="p-4 bg-white/[0.02] rounded-2xl border border-white/5">
                       <span className="text-[9px] font-black text-slate-600 uppercase block mb-1 tracking-widest">Coordinates</span>
                       <span ref={liveCoordsRef} className="text-[10px] font-mono font-black text-blue-500 tracking-tighter">{Number(selectedEntity.data.lat || 0).toFixed(4)}, {Number(selectedEntity.data.lng || 0).toFixed(4)}</span>
                    </div>
                 </div>

                 {isEditMode && selectedEntity.type === 'camera' && (
                    <div className="p-5 bg-black/40 rounded-2xl border border-white/5 mb-6">
                       <span className="text-[9px] font-black text-slate-500 flex items-center gap-2 uppercase tracking-widest mb-4"><Settings2 size={12}/> FOV Calibration</span>
                       <div className="space-y-4">
                          <div>
                             <div className="flex justify-between mb-1">
                               <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Heading (Azimuth)</span>
                               <span className="text-[10px] text-amber-500 font-mono">{Number(selectedEntity.data.heading || 0).toFixed(0)}°</span>
                             </div>
                             <input type="range" min="0" max="360" value={selectedEntity.data.heading || 0} onChange={(e) => updateNodeSpatial(selectedEntity.data, selectedEntity.data.lat, selectedEntity.data.lng, Number(e.target.value), selectedEntity.data.fov_angle)} className="w-full accent-amber-500" />
                          </div>
                          <div>
                             <div className="flex justify-between mb-1">
                               <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Lens Width (FOV)</span>
                               <span className="text-[10px] text-blue-500 font-mono">{Number(selectedEntity.data.fov_angle || 90).toFixed(0)}°</span>
                             </div>
                             <input type="range" min="15" max="180" value={selectedEntity.data.fov_angle || 90} onChange={(e) => updateNodeSpatial(selectedEntity.data, selectedEntity.data.lat, selectedEntity.data.lng, selectedEntity.data.heading, Number(e.target.value))} className="w-full accent-blue-500" />
                          </div>
                       </div>
                    </div>
                 )}

                 {isEditMode && (
                   <button onClick={() => handleStowNode(selectedEntity.data)} className="mt-auto w-full p-4 bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white rounded-2xl border border-rose-500/30 transition-all font-black text-[11px] uppercase tracking-widest flex items-center justify-center gap-2">
                     <Archive size={16} /> Remove from Map (Stow)
                   </button>
                 )}
               </motion.div>
             ) : (
               <motion.div key="placeholder" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass-card p-10 bg-brand-bg/30 border-dashed border-white/5 flex flex-col items-center justify-center text-center h-[700px]">
                 <div className="p-8 bg-amber-500/5 rounded-full mb-8 border border-amber-500/20 cursor-pointer hover:bg-amber-500/10 transition-all" onClick={() => setSelectedEntity({ type: 'anchor', data: null })}>
                   <Database size={40} className="text-amber-500/50" />
                 </div>
                 <h3 className="text-lg font-black text-slate-500 uppercase tracking-[0.3em] mb-4">Awaiting Command</h3>
                 <p className="text-[11px] font-bold text-slate-600 uppercase tracking-widest leading-relaxed max-w-xs">Select a deployed node for details, or click the yellow Anchor on the map to access the Hardware Deployment Bay.</p>
               </motion.div>
             )}
           </AnimatePresence>
        </div>
      </div>

      <style>{`
        @keyframes radarPulse { 0% { transform: scale(0.5); opacity: 0.8; } 100% { transform: scale(2.5); opacity: 0; } }
        .custom-map-popup .leaflet-popup-content-wrapper { background: rgba(10, 10, 14, 0.9) !important; backdrop-filter: blur(20px) !important; color: white !important; border: 1px solid rgba(255, 255, 255, 0.1) !important; border-radius: 20px !important; padding: 0 !important; box-shadow: 0 20px 50px rgba(0,0,0,0.5) !important; }
        .custom-map-popup .leaflet-popup-content { margin: 12px !important; }
        .custom-map-popup .leaflet-popup-tip { background: rgba(10, 10, 14, 0.9) !important; border: 1px solid rgba(255, 255, 255, 0.1) !important; }
        .leaflet-container { background: #000 !important; font-family: 'Inter', sans-serif !important; }
        .leaflet-bar { border: none !important; box-shadow: 0 20px 50px rgba(0,0,0,0.5) !important; }
        .marker-dragging { filter: drop-shadow(0 15px 15px rgba(0,0,0,0.5)) brightness(1.5) !important; transition: transform 0.1s ease-out; z-index: 10000 !important; }
        .leaflet-tile-pane { transition: filter 0.5s cubic-bezier(0.4, 0, 0.2, 1); }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: rgba(255,255,255,0.02); border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(245, 158, 11, 0.2); border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(245, 158, 11, 0.5); }
        input[type=range] { -webkit-appearance: none; background: rgba(255,255,255,0.1); border-radius: 8px; height: 4px; }
        input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; height: 16px; width: 16px; border-radius: 50%; background: currentColor; cursor: pointer; border: 2px solid #151518; }
        
        /* THE BLUEPRINT CSS MATRIX HACK */
        /* Turns any standard white floor plan into a glowing, dark-mode cyan hologram */
        .tactical-blueprint-overlay {
          filter: invert(1) hue-rotate(180deg) brightness(1.5) contrast(1.2) opacity(0.6) drop-shadow(0 0 10px rgba(59, 130, 246, 0.5));
          mix-blend-mode: screen;
          pointer-events: none; /* Prevents blueprint from blocking camera clicks */
          transition: opacity 0.3s ease;
        }
      `}</style>
    </div>
  );
}