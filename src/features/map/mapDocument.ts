/**
 * Pàgina de Leaflet que va dins del WebView (telèfon) o d'un iframe (web).
 * L'app hi parla amb missatges: `MapCommand` d'anada i `MapEvent` de tornada.
 */
import { colors, fontFamily, markerPaths, shadows, type RefugeKind } from '../../design-system';
import { LEAFLET_CSS, LEAFLET_HEAT_JS, LEAFLET_JS, MARKERCLUSTER_CSS, MARKERCLUSTER_JS } from '../../vendor/leaflet/leafletAssets';
import type { MapLayer, Representation } from './ExplorerContext';

export interface MapPoint { id: string; lat: number; lng: number; kind: RefugeKind; name: string }
export type MapCommand =
  | { type: 'points'; points: MapPoint[]; representation: Representation }
  | { type: 'select'; id: string | null }
  | { type: 'layer'; layer: MapLayer | 'offline' }
  | { type: 'user'; at: { lat: number; lng: number } | null }
  | { type: 'view'; lat: number; lng: number; zoom: number }
  | { type: 'tile'; key: string; uri: string | null };
export type MapEvent =
  | { type: 'ready' }
  | { type: 'select'; id: string }
  | { type: 'background' }
  | { type: 'move'; lat: number; lng: number }
  | { type: 'user-seen'; seen: boolean }
  | { type: 'tile'; key: string; z: number; x: number; y: number };

const markerSvg = (kind: RefugeKind) =>
  `<path d="${markerPaths[kind].d}" fill="none" stroke="currentColor" stroke-width="${markerPaths[kind].width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const inlineScript = (code: string) => code.replace(/<\/script/gi, '<\\/script');
const KINDS: RefugeKind[] = ['open', 'orri', 'emergency', 'shepherd', 'closed'];
/** Els Pirineus sencers. */
export const DEFAULT_VIEW = { lat: 42.6, lng: 0.7, zoom: 8 };
const MARKER_SHADOW = shadows.marker;

export interface MapDocumentOptions { view: { lat: number; lng: number; zoom: number }; layer: MapLayer | 'offline'; picker: boolean }

export function buildMapDocument({ view, layer, picker }: MapDocumentOptions): string {
  const glyphs = Object.fromEntries(KINDS.map((kind) => [kind, markerSvg(kind)]));
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<style>${LEAFLET_CSS}</style><style>${MARKERCLUSTER_CSS}</style>
<style>
html,body,#map{height:100%;margin:0;background:${colors.surfaceAccent};-webkit-tap-highlight-color:transparent}
.hit{display:flex;align-items:center;justify-content:center;color:${colors.textOnBrand}}
.dot{width:34px;height:34px;box-sizing:border-box;border-radius:50%;background:${colors.accent};border:2.5px solid ${colors.surface};box-shadow:${MARKER_SHADOW};display:flex;align-items:center;justify-content:center}
.group{width:100%;height:100%;box-sizing:border-box;border-radius:50%;background:${colors.brandDark};border:2.5px solid ${colors.surface};box-shadow:${MARKER_SHADOW};color:${colors.textOnBrand};display:flex;align-items:center;justify-content:center;font:700 16px '${fontFamily.bold}',system-ui,sans-serif;font-variant-numeric:tabular-nums}
.chosen{width:60px;height:60px;box-sizing:border-box;border-radius:50%;background:${colors.surface};border:5px solid ${colors.accent};color:${colors.accent};box-shadow:0 4px 14px rgba(20,31,27,.36);display:flex;align-items:center;justify-content:center;animation:grow .32s cubic-bezier(.23,1,.32,1)}
.me{width:18px;height:18px;box-sizing:border-box;border-radius:50%;background:${colors.accent};border:3px solid ${colors.surface};box-shadow:0 0 0 8px rgba(25,112,83,.2),${MARKER_SHADOW}}
.leaflet-marker-icon:focus-visible{outline:3px solid ${colors.accent};outline-offset:2px;border-radius:50%}
@keyframes grow{from{transform:scale(.6)}}
@media (prefers-reduced-motion:reduce){.chosen{animation:none}}
</style>
<script>${inlineScript(LEAFLET_JS)}</script><script>${inlineScript(LEAFLET_HEAT_JS)}</script><script>${inlineScript(MARKERCLUSTER_JS)}</script>
</head><body><div id="map"></div><script>
(function(){
  var glyphs=${JSON.stringify(glyphs)};
  function send(event){var text=JSON.stringify(event);if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(text);else window.parent.postMessage({source:'refugis-map',text:text},window.origin);}
  var map=L.map('map',{attributionControl:false,zoomControl:false,minZoom:6}).setView([${view.lat},${view.lng}],${view.zoom});
  var waiting={};
  var Offline=L.GridLayer.extend({createTile:function(c,done){
    var img=document.createElement('img');img.alt='';var key=c.z+'_'+c.x+'_'+c.y;
    waiting[key]=function(uri){delete waiting[key];if(!uri)return done(new Error('no tile'),img);img.onload=function(){done(null,img)};img.src=uri;};
    send({type:'tile',key:key,z:c.z,x:c.x,y:c.y});return img;}});
  var layers={
    osm:function(){return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19})},
    topo:function(){return L.tileLayer('https://a.tile.opentopomap.org/{z}/{x}/{y}.png',{maxZoom:19,maxNativeZoom:17})},
    offline:function(){return new Offline({maxZoom:17,maxNativeZoom:14})}
  };
  var base=layers['${layer}']().addTo(map);
  var svg=function(kind,size){return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24">'+(glyphs[kind]||glyphs.open)+'</svg>'};
  function icon(kind){return L.divIcon({className:'hit',iconSize:[44,44],html:'<div class="dot">'+svg(kind,24)+'</div>'})}
  function chosenIcon(kind){return L.divIcon({className:'hit',iconSize:[60,60],html:'<div class="chosen">'+svg(kind,38)+'</div>'})}
  function groupIcon(cluster){var n=cluster.getChildCount();var s=groupSize(n);return L.divIcon({className:'',iconSize:[s,s],html:'<div class="group" style="font-size:'+Math.round(16+(s-44)/8)+'px">'+n+'</div>'})}
  // Més refugis, bola més gran. S'atura a 86 perquè no tapi les del costat, i a 44 perquè es pugui tocar
  function groupSize(n){return Math.min(86,Math.max(44,Math.round(36+2.7*Math.sqrt(n))))}
  var points=[],byId={},shown=null,mode='cluster',chosen=null,me=null;
  // El mapa de calor ensenya els refugis, ja separats, un zoom abans que els grups: a l'11 les taques quasi no es veuen
  var HEAT_END=11,GROUPS_END=12;
  function plain(){
    var group=L.markerClusterGroup({maxClusterRadius:78,disableClusteringAtZoom:mode==='heatmap'?HEAT_END:GROUPS_END,showCoverageOnHover:false,spiderfyOnMaxZoom:false,iconCreateFunction:groupIcon,animate:!matchMedia('(prefers-reduced-motion:reduce)').matches});
    group.addLayers(points.map(function(p){var m=L.marker([p.lat,p.lng],{icon:icon(p.kind),title:p.name,alt:p.name});m.on('click',function(){send({type:'select',id:p.id})});return m}));
    return group;}
  function heat(){return L.heatLayer(points.map(function(p){return[p.lat,p.lng,.5]}),{radius:25,blur:15,max:2.5,minOpacity:.35,maxZoom:GROUPS_END,gradient:{0:'${colors.heatLow}',.4:'${colors.heatHigh}',.7:'${colors.accent}',1:'${colors.brandDark}'}})}
  function draw(){if(shown)map.removeLayer(shown);shown=(mode==='heatmap'&&map.getZoom()<HEAT_END?heat():plain()).addTo(map)}
  var hot=map.getZoom()<HEAT_END;
  map.on('zoomend',function(){var now=map.getZoom()<HEAT_END;if(mode==='heatmap'&&now!==hot)draw();hot=now});
  map.on('click',function(){send({type:'background'})});
  ${picker ? "map.on('moveend',function(){var c=map.getCenter();send({type:'move',lat:c.lat,lng:c.lng})});" : ''}
  // Per saber si el botó d'ubicació ha de tornar a centrar o apagar-la
  function seen(){send({type:'user-seen',seen:!!me&&map.getBounds().contains(me.getLatLng())})}
  map.on('moveend',function(){if(me)seen()});
  var run={
    points:function(c){points=c.points;mode=c.representation;byId={};points.forEach(function(p){byId[p.id]=p});draw()},
    select:function(c){if(chosen){map.removeLayer(chosen);chosen=null}var p=c.id&&byId[c.id];if(p){chosen=L.marker([p.lat,p.lng],{icon:chosenIcon(p.kind),zIndexOffset:1000,alt:p.name}).addTo(map);
      var at=map.latLngToContainerPoint([p.lat,p.lng]),h=map.getSize().y;if(at.y>h*.55||at.y<h*.2||at.x<30||at.x>map.getSize().x-80)map.panTo(map.containerPointToLatLng([at.x,at.y+h*.12]))}},
    layer:function(c){map.removeLayer(base);base=layers[c.layer]().addTo(map)},
    user:function(c){if(me)map.removeLayer(me);me=null;if(c.at)me=L.marker([c.at.lat,c.at.lng],{icon:L.divIcon({className:'',iconSize:[18,18],html:'<div class="me"></div>'}),interactive:false,keyboard:false}).addTo(map);seen()},
    view:function(c){map.setView([c.lat,c.lng],c.zoom)},
    tile:function(c){if(waiting[c.key])waiting[c.key](c.uri)}
  };
  window.__map=function(command){if(run[command.type])run[command.type](command)};
  window.addEventListener('message',function(e){if(e.origin===window.origin&&e.source===window.parent&&e.data&&e.data.source==='refugis-app')window.__map(e.data.command)});
  new ResizeObserver(function(){map.invalidateSize()}).observe(document.getElementById('map'));
  send({type:'ready'});
  ${picker ? "send({type:'move',lat:map.getCenter().lat,lng:map.getCenter().lng});" : ''}
})();
</script></body></html>`;
}
