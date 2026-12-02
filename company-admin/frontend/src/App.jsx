import BragReport from './BragReport.jsx';
import RagReport from './RagReport.jsx';
import FleetReport from './FleetReport.jsx';
import LanguagePreferences,{useLanguageSetting,useText} from './LanguagePreferences.jsx';
import {readClientPage,pushClientPage} from './client-routing.mjs';
import {FormSection,VehicleAppearance,LoginVisual,LoginAppLinks,LoginSupportLinks,LoginRecoveryLink,LoginBadge,LoginCaptcha,readLoginCaptchaToken,VehicleSymbol} from './FleetAppearance.jsx';
import {DeviceModelFields,SensorsIoPanel} from './DeviceProfiles.jsx';
import {profileRequest} from './api.js';
import {DriverIdentifiers,CurrentDriver,DriverIdentificationSettings,useDriverUpdates} from './DriverIdentification.jsx';
import AssignedSensors from './AssignedSensors.jsx';
import RowActionMenu from './RowActionMenu.jsx';
import {trailLimit} from './speed-trail.mjs';
import LiveSpeed from './LiveSpeed.jsx';
import LiveSensorIcons from './LiveSensorIcons.jsx';
import {compactProfile} from './settings-save.mjs';
import DriverDutyFields from './DriverDutyFields.jsx';
import {dutyDriving} from '../../../backend/driver-duty.mjs';
import ReportExport from './ReportExport.jsx';
import {ExportDialogHost,requestExport} from './ExportDialog.jsx';
import SensorConfigForm from './SensorConfigForm.jsx';
import VehicleSelect from './VehicleSelect.jsx';
import {reportSummary} from '../../../backend/report-metrics.mjs';
import {EngineIndicator,StopDuration} from './EngineIndicator';
import {stoppedAgo} from './stop-duration.mjs';
import GeofenceEditor from './GeofenceEditor';
import {searchLocations} from './location';
import {validGeofence} from '../../../backend/geofences.mjs';
import {SmoothMarker} from './SmoothMarker';
import MyLocation from './MyLocation';
import {companyAlerts,dedupeAlerts,normalizeAlertRules,unreadAlertCount} from './alert-notifications.mjs';
import AlertPopups from './AlertPopups.jsx';
import Address from './Address.jsx';
import {BrandLoading} from './LoadingStatus.jsx';
import {sensorPresets,digitalSensor,sensorReading,ruleThresholds,ignitionState,engineState} from './sensor-model.mjs';
import AlertDiagnostics from './AlertDiagnostics.jsx';
import AlertsManagerPage from './AlertsManagerPage.jsx';
import Basemap,{useMapConfig} from './Basemap.jsx';
import {mapVehicleSvg} from './vehicle-icon.mjs';
import AlertSoundControls,{useAlertSound} from './AlertSound';
import LiveTrail from './LiveTrail';
import DriverPhotoCrop from './DriverPhotoCrop.jsx';
import MapRecordedEvents from './MapRecordedEvents';
import VehiclesReference from './VehiclesReference';
import ImmobilizerControl from './ImmobilizerControl.jsx';
import {latestCommunicationTime,mapStatus,reportedHeading} from './map-status.mjs';
import {buildReport,reportTypes} from './reports';
import {calibrate} from './calibration.mjs';
import Playback from './Playback';
import {PrivacyPolicyPage,DataDeletionPage} from './PrivacyPolicy.jsx';
import CompanySettingsPage from './CompanySettingsPage.jsx';
import {buildCompanyExport} from './company-data-export.mjs';
import {withCompanySettingsSnapshot} from './company-settings-snapshot.mjs';
import React,{useEffect,useLayoutEffect,useMemo,useRef,useState}from'react';
import{createPortal}from'react-dom';
import{MapContainer,TileLayer,Marker,Popup,Polyline,Circle,Polygon,ZoomControl,useMap,useMapEvents}from'react-leaflet';
import L from'leaflet';
import{
  Activity,AlertTriangle,BatteryCharging,Bell,BusFront,CalendarDays,Car,Check,CheckCircle2,ChevronDown,ChevronLeft,ChevronRight,Cog,
  CircleDot,ClipboardCheck,ClipboardList,Clock3,Download,Edit3,Eye,FileSpreadsheet,FileText,Filter,Fuel,Gauge,Globe2,GraduationCap,History,
  Image as ImageIcon,Info,KeyRound,Lock,Layers3,Leaf,LocateFixed,LogOut,Mail,Map as MapIcon,MapPin,Maximize,Menu,MoreHorizontal,Navigation,EyeOff,
  LayoutDashboard,PackageCheck,Pause,Phone,Play,Plus,Power,Radio,RefreshCw,Route,Save,ScanLine,Search,Send,Settings,ShieldCheck,Signal,SlidersHorizontal,
  Trash2,Upload,UserCog,UserRound,UserRoundCheck,Users,Wrench,X,Zap,Megaphone,ChevronUp
}from'lucide-react';
import{api,setAuthToken,subscribeVehicles,isSchoolPortal}from'./api';
import{addAudit,addRow,deleteRow,ensureCompany,id,loadStore,saveStore,updateRow}from'./store';
import SchoolBusesPage from './SchoolBusesPage.jsx';
import SchoolBusMapPage from './SchoolBusMapPage.jsx';

const DAY=86400000;
const mapHasPosition=vehicle=>{
 const latitude=vehicle?.position?.latitude,longitude=vehicle?.position?.longitude;
 const lat=Number(latitude),lng=Number(longitude);
 return latitude!==null&&latitude!==undefined&&latitude!==''&&longitude!==null&&longitude!==undefined&&longitude!==''&&Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180;
};
const platformDateLocale=format=>format==='MM-DD-YYYY'?'en-US':format==='YYYY-MM-DD'?'en-CA':'en-GB';
const fmtDate=v=>{if(!v)return'—';const setting=readGlobalBranding();return new Date(v).toLocaleDateString(platformDateLocale(setting.dateFormat),{timeZone:setting.timezone||'Asia/Qatar'})};
const fmtDateTime=v=>{if(!v)return'—';const setting=readGlobalBranding();return new Date(v).toLocaleString(platformDateLocale(setting.dateFormat),{timeZone:setting.timezone||'Asia/Qatar',year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:setting.timeFormat==='12h'})};
const kmh=p=>Math.round((Number(p?.speed)||0)*1.852);
const ageMs=p=>p?Date.now()-new Date(p.serverTime||p.deviceTime||p.fixTime||0).getTime():Infinity;
const ageLabel=p=>{const m=Math.max(0,Math.round(ageMs(p)/60000));if(!Number.isFinite(m))return'No data';if(m<1)return'Just now';if(m<60)return`${m} min ago`;const h=Math.round(m/60);if(h<24)return`${h} hr${h===1?'':'s'} ago`;return`${Math.round(h/24)} day${Math.round(h/24)===1?'':'s'} ago`};
const communicationAgeLabel=v=>{const time=latestCommunicationTime(v);return time?ageLabel({serverTime:time}):'No data'};
const cardUpdatedAt=v=>{const time=latestCommunicationTime(v);if(!time)return 'No data';const d=new Date(time);return Number.isNaN(d.getTime())?'No data':d.toISOString().slice(0,19).replace('T',' ')};
const attr=(p,...keys)=>{for(const k of keys)if(p?.attributes?.[k]!==undefined&&p.attributes[k]!==null)return p.attributes[k];return null};
const boolText=v=>v===true?'ON':v===false?'OFF':v??'Not available';
const normalize=s=>String(s||'').trim().toLowerCase();
const catEmoji=c=>{const x=normalize(c);if(x.includes('motor'))return'🏍️';if(x.includes('ambul')||x.includes('emerg'))return'🚑';if(x.includes('bus'))return'🚌';if(x.includes('van'))return'🚐';if(x.includes('heavy')||x.includes('equipment'))return'🚜';if(x.includes('refriger'))return'🚚';if(x.includes('tanker'))return'🚛';if(x.includes('trailer'))return'🚛';if(x.includes('truck'))return'🚚';if(x.includes('pickup'))return'🛻';return'🚗'};
const POI_ICONS=['🏢','⛽','🏠','🏥','🅿️','🔧','🏪','🏫','🍽️','🏭','📦','🏦','✈️','⚓','🚧','⭐'];
const GLOBAL_BRAND_KEY='inviha_global_branding';
const readGlobalBranding=()=>{try{return JSON.parse(localStorage.getItem(GLOBAL_BRAND_KEY)||'{}')||{}}catch{return{}}};
const applyBrowserBranding=(company)=>{const g=readGlobalBranding();const fav=company?.faviconData||g.faviconData||'/favicon.svg';if(fav){let l=document.querySelector('link[rel~=\"icon\"]');if(!l){l=document.createElement('link');l.rel='icon';document.head.appendChild(l)}l.href=fav}document.title=g.companyBrowserTitle||g.portalTitle||company?.name||'MASAR TRACK'};
const poiIcon=v=>v||'📍';
function poiMarkerIcon(icon,name='POI'){const label=String(name||'POI').replace(/[<>&"']/g,'');return L.divIcon({className:'poi-marker-wrap',html:`<div class="poi-marker"><div class="poi-pop">${label}</div><div class="poi-pin">${poiIcon(icon)}</div></div>`,iconSize:[80,60],iconAnchor:[40,48]})}
function schoolLocationIcon(kind,name=''){const label=String(name||(kind==='home'?'Parent home':'School')).replace(/[<>&"']/g,'');const home=kind==='home';return L.divIcon({className:'school-location-marker-wrap',html:`<div class="school-location-marker-label">${label}</div><div class="school-location-marker ${home?'home':'school'}">${home?'🏠':'🏫'}</div>`,iconSize:[150,62],iconAnchor:[75,52],popupAnchor:[0,-44]})}

const stateOf=(d,p,offlineMin=300,noSignalMin=5,untrackedMinutes)=>{const status=mapStatus({device:d,position:p},{offlineMinutes:offlineMin,noSignalMinutes:noSignalMin,untrackedMinutes});return status.group};
const stateLabel=s=>({expired:'Expired · Please renew',untracked:'Currently Untracked',never:'Not Tracked Yet',nosignal:'No GPS Signal',online:'Online',moving:'Moving',idle:'Idle',parked:'Parked',stopped:'Stopped',offline:'Offline'})[s]||s;
const stateColor=s=>({expired:'#dc2626',moving:'#16b364',idle:'#f5a524',parked:'#7c5ce0',stopped:'#7b6fe5',offline:'#ef5350',online:'#16b364'})[s]||'#8da0ae';
const fileDownload=(name,body,type='text/plain')=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
const csv=v=>`"${String(v??'').replaceAll('"','""')}"`;
const hav=(a,b)=>{const R=6371000,toR=n=>n*Math.PI/180,dLat=toR(b.lat-a.lat),dLon=toR(b.lng-a.lng),la1=toR(a.lat),la2=toR(b.lat);const q=Math.sin(dLat/2)**2+Math.cos(la1)*Math.cos(la2)*Math.sin(dLon/2)**2;return 2*R*Math.asin(Math.sqrt(q))};
const clusterVehicleRows=(rows,zoom=11)=>{
  const groups=[];
  rows.forEach(vehicle=>{
    const lat=Number(vehicle.position?.latitude),lng=Number(vehicle.position?.longitude);
    if(!Number.isFinite(lat)||!Number.isFinite(lng))return;
    const group=groups.find(item=>{
      const latitude=(item.center.lat+lat)/2;
      const metersPerPixel=156543.03392*Math.cos(latitude*Math.PI/180)/2**zoom;
      const radiusMeters=72*metersPerPixel;
      return hav(item.center,{lat,lng})<=radiusMeters;
    });
    if(!group){groups.push({center:{lat,lng},items:[vehicle]});return}
    group.items.push(vehicle);
    group.center={
      lat:group.items.reduce((sum,item)=>sum+Number(item.position.latitude),0)/group.items.length,
      lng:group.items.reduce((sum,item)=>sum+Number(item.position.longitude),0)/group.items.length
    };
  });
  return groups;
};
const inPoly=(p,pts)=>{let inside=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const xi=pts[i][1],yi=pts[i][0],xj=pts[j][1],yj=pts[j][0];const cross=((yi>p.lat)!==(yj>p.lat))&&(p.lng<(xj-xi)*(p.lat-yi)/(yj-yi||1e-12)+xi);if(cross)inside=!inside}return inside};

const imageOf=v=>v?.local?.imageUrl||v?.local?.imageData||v?.imageUrl||'';
function VehicleImage({v}){const src=imageOf(v);return src?<img className="canonical-vehicle-image" src={src} alt={v.name||'Vehicle'} onError={e=>{e.currentTarget.style.display='none'}}/>:<VehicleSymbol category={v.category||v.local?.category}/>}
function vehicleHeading(v){return reportedHeading(v)}

const markerCache=new Map();function markerIcon(category,state,name,speed=0,image='',fresh=false,heading=null){const key=JSON.stringify([category,state,name,speed,fresh,heading]);if(markerCache.has(key))return markerCache.get(key);const icon=createMarkerIcon(category,state,name,speed,image,fresh,heading);markerCache.set(key,icon);if(markerCache.size>256)markerCache.delete(markerCache.keys().next().value);return icon}
function createMarkerIcon(category,state,name,speed=0,image='',fresh=false,heading=null){
  const label=String(name||'Vehicle').replace(/[<>&"']/g,'');
  const safeState=String(state||'offline').toLowerCase().replace(/[^a-z0-9_-]/g,'');
  const speedValue=Number(speed);
  const speedText=Number.isFinite(speedValue)?Math.round(speedValue):'�';

  const headingValue=Number(heading);
  const hasHeading=heading!==null&&heading!==undefined&&heading!==''&&Number.isFinite(headingValue);
  const angle=hasHeading?((headingValue%360)+360)%360:null;

  const shouldGlow=true;

  return L.divIcon({
    className:'fleet-marker-wrap',
    html:`
      <div class="fleet-marker ${safeState} ${shouldGlow?'live-glow':''}">
        <div class="marker-pop">${label} <b>${speedText} km/h</b></div>

        <div class="vehicle-map-shell">
          <div
            class="vehicle-map-icon ${hasHeading?'has-heading':''}"
            ${hasHeading?`style="transform:rotate(${angle}deg)"`:''}
          >
            ${mapVehicleSvg(category,{statusColor:true})}
          </div>
        </div>
      </div>
    `,
    iconSize:[130,86],
    iconAnchor:[65,62]
  });
}

function referenceMapMarker(category,state,name,speed=0,image='',fresh=false){
 const label=String(name||'Vehicle').replace(/[<>&"']/g,'');
 const color=state==='moving'?'#008e36':state==='idle'?'#ec8b2b':state==='parked'?'#188afa':'#75828d';
 const glow=fresh&&(state==='moving'||state==='idle');
 return L.divIcon({className:'reference-map-marker',html:
 '<div class="referenceMarkerLabel">'+label+' ('+(speed==null?'—':Math.round(Number(speed)))+' km/h)</div>'+
 '<div class="referencePin '+(glow?'communicating':'')+'" style="--pin-color:'+color+'"><span>'+
 (state==='parked'?'P':'<svg viewBox="0 0 24 24"><path fill="currentColor" d="M5 5h14l3 7v7h-3v-2H5v2H2v-7zm2 2-2 5h14l-2-5zm-1 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm12 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"/></svg>')+
 '</span></div>',iconSize:[150,82],iconAnchor:[75,76],popupAnchor:[0,-60]});
}

function MapFocus({pos,follow=false,points=[]}){const map=useMap(),fitted=useRef(false),focused=useRef(null);useEffect(()=>{map.invalidateSize()},[map]);useEffect(()=>{if(Number.isFinite(pos?.latitude)&&Number.isFinite(pos?.longitude)){const changed=focused.current!==pos.deviceId;if(changed||follow){map.setView([pos.latitude,pos.longitude],changed?14:map.getZoom(),{animate:false});focused.current=pos.deviceId}}else if(!fitted.current&&points.length){const bounds=L.latLngBounds(points);if(bounds.isValid()){map.fitBounds(bounds,{padding:[40,40],maxZoom:13,animate:false});fitted.current=true}}},[pos?.deviceId,pos?.latitude,pos?.longitude,follow,points.length,map]);return null}
function MapDefaultView({center,zoom,enabled}){const map=useMap(),applied=useRef('');useEffect(()=>{if(!enabled||!Array.isArray(center)||center.length!==2||!center.every(Number.isFinite))return;const key=`${center[0]}:${center[1]}:${zoom}`;if(applied.current===key)return;map.setView(center,zoom,{animate:false});applied.current=key},[map,enabled,center?.[0],center?.[1],zoom]);return null}
function MapZoomTracker({onZoomChange}){const map=useMap();useEffect(()=>{const update=()=>onZoomChange(map.getZoom());update();map.on('zoomend',update);return()=>map.off('zoomend',update)},[map,onZoomChange]);return null}

function FitFleetRequest({points,request}){const map=useMap();useEffect(()=>{if(request&&points.length){const bounds=L.latLngBounds(points);if(bounds.isValid())map.fitBounds(bounds,{padding:[80,80],maxZoom:16})}},[request,map]);return null}
function PickMap({mode,onCircle,onPolygon}){useMapEvents({click:e=>mode==='circle'?onCircle(e.latlng):onPolygon(e.latlng)});return null}

function Logo({company,compact=false}){const g=readGlobalBranding();const demoLogo=company?.name==='Demo Fleet Services'?'/masar-tracking-logo.png':'';const demoCollapsed=company?.name==='Demo Fleet Services'?'/masar-collapsed-logo.png':'';const full=company?.logoData||demoLogo||g.logoData||'';const collapsed=company?.collapsedLogoData||demoCollapsed||g.collapsedLogoData||full||'';const brandName=company?.name||g.portalTitle||'MASAR TRACK';return <div className={`company-logo ${compact?'compact':''} ${full?'imageOnly':''}`}>{full?<img className="fullBrandImage" src={full} alt="Company logo"/>:<div className="fallbackBrandText"><b>{brandName}</b></div>}{collapsed?<img className="compactBrandImage" src={collapsed} alt="Collapsed company logo"/>:<span className="compactBrandMark"><Leaf/></span>}</div>}
function useStableSidebar(){const[expanded,setExpanded]=useState(false),timers=useRef({enter:null,leave:null});const onMouseEnter=()=>{clearTimeout(timers.current.leave);clearTimeout(timers.current.enter);timers.current.enter=setTimeout(()=>setExpanded(true),20)};const onMouseLeave=()=>{clearTimeout(timers.current.enter);clearTimeout(timers.current.leave);timers.current.leave=setTimeout(()=>setExpanded(false),20)};const onNavigate=()=>{clearTimeout(timers.current.enter);clearTimeout(timers.current.leave);setExpanded(false)};useEffect(()=>()=>{clearTimeout(timers.current.enter);clearTimeout(timers.current.leave)},[]);return{expanded,onMouseEnter,onMouseLeave,onNavigate}}
function Toast({t}){return t?<div className="toast"><CheckCircle2/>{t}</div>:null}
function Modal({title,subtitle,onClose,children,wide=false,className=''}){const t=useText(),body=useRef(null);useEffect(()=>{body.current?.scrollTo({top:0,left:0})},[title]);return <div className="modalShade" onMouseDown={e=>e.target===e.currentTarget&&onClose()} onKeyDown={e=>e.key==='Escape'&&onClose()}><section className={`modal ${wide?'wide':''} ${className}`.trim()} role="dialog" aria-modal="true" aria-label={t(title)}><div className="modalHead"><div><h2>{t(title)}</h2>{subtitle&&<p>{subtitle}</p>}</div><button type="button" aria-label="Close" onClick={onClose}><X/></button></div><div className="modalBody" ref={body}>{children}</div></section></div>}
function Drawer({title,onClose,children}){return <aside className="drawer"><div className="drawerHead"><h3>{title}</h3><button onClick={onClose}><X/></button></div>{children}</aside>}
function Pill({children,type='ok'}){return <span className={`pill ${type}`}>{children}</span>}
function Empty({text='Nothing here yet'}){return <div className="empty"><CircleDot/><b>{text}</b></div>}
function Field({label,children,wide=false}){const t=useText();return <label className={wide?'wide':''}><span>{t(label)}</span>{children}</label>}

function LogisticsPlaceholder({title,description,icon:Icon=PackageCheck}){return <section className="page logisticsDeliveryPage"><div className="pageHead"><div><h1>{title}</h1><p>{description}</p></div></div><div className="card logisticsComingSoon"><Icon/><h2>{title}</h2><p>This page is ready for the upcoming implementation.</p><span>Coming soon</span></div></section>}

const schoolLocationPoint=value=>{const label=typeof value==='string'?value:String(value?.label||'').trim(),match=label.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/),lat=Number(value?.lat??match?.[1]),lng=Number(value?.lng??match?.[2]);return label&&Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180?{label,lat,lng}:label?{label}:null};
function SchoolLocationMapEvents({onPick}){useMapEvents({click:event=>onPick({lat:event.latlng.lat,lng:event.latlng.lng})});return null}
function SchoolLocationMapController({point}){const map=useMap(),lastPan=useRef(point.pan||0);useEffect(()=>{if((point.pan||0)!==lastPan.current){map.flyTo([point.lat,point.lng],15,{duration:.45});lastPan.current=point.pan}},[map,point.lat,point.lng,point.pan]);return null}
function SchoolLocationMapPicker({initial,locationKind,onClose,onSelect}){
 const start=schoolLocationPoint(initial)||{label:'',lat:25.2854,lng:51.531};
 const[point,setPoint]=useState({label:start.label||'',lat:start.lat??25.2854,lng:start.lng??51.531,pan:0});
 const[query,setQuery]=useState(start.label||''),[results,setResults]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const skipSearch=useRef(false);
 useEffect(()=>{const text=query.trim();if(skipSearch.current){skipSearch.current=false;setResults([]);return}if(text.length<3){setResults([]);setError('');return}const timer=setTimeout(async()=>{setBusy(true);setError('');try{setResults(await searchLocations(text))}catch(e){setResults([]);setError(e.message||'Location search unavailable')}finally{setBusy(false)}},320);return()=>clearTimeout(timer)},[query]);
 const title=locationKind==='home'?'Choose home location':'Choose school location';
 const pickResult=row=>{const lat=Number(row.lat),lng=Number(row.lng);if(!Number.isFinite(lat)||!Number.isFinite(lng))return;skipSearch.current=true;setQuery(row.label);setResults([]);setPoint(current=>({label:row.label,lat,lng,pan:(current.pan||0)+1}))};
 const pickMapPoint=coords=>{const label=coords.lat.toFixed(6)+', '+coords.lng.toFixed(6);skipSearch.current=true;setQuery(label);setResults([]);setPoint(current=>({...current,...coords,label}))};
 return <div className="schoolLocationPickerOverlay" role="presentation" onMouseDown={event=>event.target===event.currentTarget&&onClose()} onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();onClose()}}}><section className="schoolLocationPicker" role="dialog" aria-modal="true" aria-label={title} onMouseDown={event=>event.stopPropagation()}><header><div><h2>{title}</h2><p>Search for a place, or click the map to pin the exact location.</p></div><button type="button" aria-label="Close map picker" onClick={onClose}><X/></button></header><div className="schoolLocationPickerSearch"><div><Search/><input value={query} onChange={event=>{skipSearch.current=false;setQuery(event.target.value)}} placeholder="Search school, address, or landmark" aria-label="Search map location"/>{busy&&<small>Searching…</small>}</div>{results.length>0&&<div className="schoolLocationPickerResults">{results.map((row,index)=><button type="button" key={`${row.label}-${index}`} onClick={()=>pickResult(row)}><MapPin/><span>{row.label}</span></button>)}</div>}{error&&<small className="schoolLocationPickerError">{error}</small>}</div><div className="schoolLocationPickerMap"><MapContainer center={[point.lat,point.lng]} zoom={point.label?14:11} zoomControl scrollWheelZoom><Basemap/><SchoolLocationMapController point={point}/><SchoolLocationMapEvents onPick={pickMapPoint}/><Marker position={[point.lat,point.lng]}/></MapContainer><div className="schoolLocationPickerCoordinates"><MapPin/>{point.label||`${point.lat.toFixed(6)}, ${point.lng.toFixed(6)}`}</div></div><footer><span>Selected coordinates: {point.lat.toFixed(6)}, {point.lng.toFixed(6)}</span><div><button type="button" onClick={onClose}>Cancel</button><button type="button" className="primary" onClick={()=>onSelect({label:point.label||`${point.lat.toFixed(6)}, ${point.lng.toFixed(6)}`,lat:point.lat,lng:point.lng})}><MapPin/>Use this location</button></div></footer></section></div>
}
function SchoolLocationField({label,value,onChange,placeholder,locationKind}){
 const[query,setQuery]=useState(()=>String(value?.label||'')),[results,setResults]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[pickerOpen,setPickerOpen]=useState(false);
 useEffect(()=>{setQuery(String(value?.label||''))},[value?.label]);
 useEffect(()=>{const text=query.trim();if(text.length<3){setResults([]);setError('');return}const timer=setTimeout(async()=>{setBusy(true);setError('');try{const rows=await searchLocations(text);setResults(rows)}catch(e){setResults([]);setError(e.message||'Search unavailable')}finally{setBusy(false)}},320);return()=>clearTimeout(timer)},[query]);
 const parsed=schoolLocationPoint(query);
 const selectPoint=point=>{setQuery(point.label);setResults([]);onChange(point);setPickerOpen(false)};
 return <><Field label={label} wide><div className="schoolLocationField"><div className="schoolLocationInput"><input value={query} onChange={event=>{const next=event.target.value;setQuery(next);onChange({label:next})}} placeholder={placeholder}/>{busy&&<span className="schoolLocationBusy">Searching…</span>}</div><div className="schoolLocationActions"><button type="button" className="schoolMapChoice" onClick={()=>setPickerOpen(true)}><MapIcon/>Choose on map</button></div>{error&&<small className="schoolLocationError">{error}</small>}{results.length>0&&<div className="schoolLocationResults">{results.map(row=><button type="button" key={row.label} onClick={()=>{setQuery(row.label);setResults([]);onChange({label:row.label,lat:row.lat,lng:row.lng})}}><MapPin/><span>{row.label}</span></button>)}</div>}{parsed?.lat!==undefined&&<button type="button" className="schoolCoordinateChoice" onClick={()=>onChange(parsed)}><MapPin/>Use coordinates {parsed.lat.toFixed(6)}, {parsed.lng.toFixed(6)}</button>}<small className="schoolLocationHint">Choose a search result, or paste latitude,longitude. A circle geofence will be saved automatically.</small></div></Field>{pickerOpen&&<SchoolLocationMapPicker initial={value||{label:query}} locationKind={locationKind} onClose={()=>setPickerOpen(false)} onSelect={selectPoint}/>}</>
}

const preserveLocalSchoolState=(base,local)=>{const next={...base};for(const key of ['schoolBuses','schoolBranches','schoolChildren','schoolParents','schoolScans','schoolRoutes','drivers','schoolAttenders','schoolCoordinators','schoolRfidCards','schoolRfidReaders'])if((local?.[key]||[]).length&&!(next[key]||[]).length)next[key]=local[key];if(local?.schoolSettings&&Object.keys(next.schoolSettings||{}).length===0)next.schoolSettings=local.schoolSettings;return next};

function SchoolBusCreateForm({company,vehicles,children,scans,store,setStore,setPage,onClose,toast}){
  const[vehicleId,setVehicleId]=useState('');
  const[now,setNow]=useState(()=>new Date());
  useEffect(()=>{const timer=window.setInterval(()=>setNow(new Date()),1000);return()=>window.clearInterval(timer)},[]);
  const bus=vehicles.find(v=>String(v.id)===String(vehicleId));
  const linkedChildren=children.filter(child=>String(child.vehicleId)===String(vehicleId));
  const linkedScans=scans.filter(scan=>String(scan.vehicleId||scan.busId)===String(vehicleId)||String(scan.vehicleName||'')===String(bus?.name||''));
  const childScans=child=>linkedScans.filter(scan=>String(scan.childId||'')===String(child.id)||String(scan.childName||'')===String(child.name||''));
  const lastEvent=(child,kind)=>childScans(child).filter(scan=>{const type=String(scan.eventType||'').toLowerCase();return kind==='exit'?/(exit|alight|drop|off)/.test(type):!/(exit|alight|drop|off)/.test(type)}).sort((a,b)=>new Date(b.scannedAt||b.createdAt||0)-new Date(a.scannedAt||a.createdAt||0))[0];
  const entryCount=bus?linkedChildren.filter(child=>lastEvent(child,'entry')).length:0;
  const exitCount=bus?linkedChildren.filter(child=>lastEvent(child,'exit')).length:0;
  const dateLabel=now.toLocaleDateString(undefined,{day:'2-digit',month:'short',year:'numeric'}),timeLabel=now.toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit',second:'2-digit'});
  const submit=async e=>{e.preventDefault();if(!bus)return;const row={companyId:company.id,vehicleId:Number(bus.id),vehicleName:bus.name,plateNumber:bus.plate||'',childCount:linkedChildren.length,updatedAt:new Date().toISOString()};const existing=(store.schoolBuses||[]).find(item=>String(item.companyId)===String(company.id)&&String(item.vehicleId)===String(bus.id));const next=existing?updateRow(store,'schoolBuses',existing.id,row):addRow(store,'schoolBuses',row);if(!await setStore(next))return;toast(`Bus saved on this PC: ${bus.name}`);onClose()};
  return <form onSubmit={submit} className="schoolBusCreateForm"><div className="schoolBusSelectorBlock"><Field label="Vehicle / bus *" wide><select required autoFocus value={vehicleId} onChange={e=>setVehicleId(e.target.value)}><option value="">Choose a vehicle</option>{vehicles.map(v=><option key={v.id} value={v.id}>{v.name}{v.plate?` · ${v.plate}`:''} · ID {v.id}</option>)}</select></Field><p>Select one vehicle to see the children assigned to this bus.</p></div>{bus&&<div className="schoolBusOverview"><div className="schoolBusOverviewHead"><div><span className="schoolBusEyebrow">Tracked bus</span><h3>{bus.name}</h3><small>{bus.plate||'No plate'} · Vehicle ID {bus.id}</small></div></div><div className="schoolBusMetrics" aria-label="Bus tracking summary"><div><b>{linkedChildren.length}</b><span>Total children</span></div><div><b>{entryCount}</b><span>Entry count</span></div><div><b>{exitCount}</b><span>Exit count</span></div><div><b>{dateLabel}</b><span>Date</span></div><div><b>{timeLabel}</b><span>Time</span></div></div><div className="schoolBusChildren">{linkedChildren.length?linkedChildren.map(child=>{const entry=lastEvent(child,'entry'),exit=lastEvent(child,'exit');return <article className="schoolBusChildRow" key={child.id}><div className="schoolBusChildIdentity"><b>{child.name}</b><small>{child.grade||child.className||'Student'}{child.rfidIdentifier?` · RFID ${child.rfidIdentifier}`:''}</small></div><div className="schoolBusEvent"><span className="schoolBusEventLabel entry">Entry</span><b>{entry?.scannedAt?new Date(entry.scannedAt).toLocaleString():'No entry yet'}</b></div><div className="schoolBusEvent"><span className="schoolBusEventLabel exit">Exit</span><b>{exit?.scannedAt?new Date(exit.scannedAt).toLocaleString():'No exit yet'}</b></div></article>}) : <Empty text="No children are assigned to this vehicle yet."/>}</div></div>}<div className="modalActions"><button type="button" onClick={onClose}>Cancel</button><button type="button" className="schoolMapButton" disabled={!bus} onClick={()=>{if(bus){localStorage.setItem('inviha.schoolMapVehicleId',String(bus.id));setPage('map')}}}><MapIcon/>Open route map</button><button className="primary" disabled={!bus}><Save/>Save bus tracking</button></div></form>
}

function SchoolChildForm({initial={},company,vehicles,branches=[],rfidCards=[],children=[],store,setStore,geofences=[],defaultSchoolRadius=250,defaultHomeRadius=100,onSaved,onClose,toast}){
  const initialBranch=branches.find(branch=>String(branch.id)===String(initial.branchId))||branches.find(branch=>String(branch.name||'').trim().toLowerCase()===String(initial.branchName||initial.schoolName||'').trim().toLowerCase());
  const initialSchool=initial.schoolLocation||initial.metadata?.schoolLocation||initialBranch?.location||schoolLocationPoint(initial.schoolName)||{label:initial.schoolName||''},initialHome=initial.homeLocation||initial.metadata?.homeLocation||schoolLocationPoint(initial.homeStop)||{label:initial.homeStop||''};
  const normalizeTag=value=>String(value||'').trim().toUpperCase().replace(/\s+/g,'');
  const currentTag=normalizeTag(initial.rfidIdentifier),initialCard=rfidCards.find(card=>normalizeTag(card.tagNumber||card.rfidIdentifier)===currentTag);
  const[d,setD]=useState({...initial,name:initial.name||'',grade:initial.grade||'',className:initial.className||'',branchId:initial.branchId||initialBranch?.id||'',rfidIdentifier:initialCard?.tagNumber||initial.rfidIdentifier||'',vehicleId:initial.vehicleId||'',schoolLocation:initialSchool,homeLocation:initialHome}),[error,setError]=useState('');
  const f=(k,v)=>setD(x=>({...x,[k]:v}));
  const selectableCards=rfidCards.filter(card=>{const tag=normalizeTag(card.tagNumber||card.rfidIdentifier),assigned=children.find(child=>normalizeTag(child.rfidIdentifier)===tag);return tag&&(card.status==='Active'||tag===currentTag)&&(!assigned||String(assigned.id)===String(initial.id))});
  async function save(e){
    e.preventDefault();setError('');
    try{
      const branch=branches.find(item=>String(item.id)===String(d.branchId)),school=branch?.location||schoolLocationPoint(d.schoolLocation),home=schoolLocationPoint(d.homeLocation),bus=vehicles.find(v=>String(v.id)===String(d.vehicleId)),localId=d.id||id(),selectedTag=normalizeTag(d.rfidIdentifier),selectedCard=rfidCards.find(card=>normalizeTag(card.tagNumber||card.rfidIdentifier)===selectedTag);
      if(branches.length&&!branch)throw Error('Choose the school branch for this child.');
      if(selectedTag&&!selectedCard)throw Error('Choose a card from the RFID inventory.');
      if(selectedTag&&selectedCard.status!=='Active'&&selectedTag!==currentTag)throw Error('This RFID card is inactive. Choose an active card.');
      if(selectedTag&&children.some(child=>String(child.id)!==String(initial.id||'')&&normalizeTag(child.rfidIdentifier)===selectedTag))throw Error('This RFID card is already assigned to another child.');
      const metadata={...(d.metadata||{}),rfidStatus:selectedCard?.status||null,rfidPersonnelNumber:selectedCard?.personnelNumber||'',schoolBranchId:branch?.id||null,schoolLocation:school||null,homeLocation:home||null};
      const row={...d,id:localId,companyId:company.id,name:d.name,grade:d.grade,className:d.className,branchId:branch?.id||null,branchName:branch?.name||'',rfidIdentifier:selectedCard?.tagNumber||'',vehicleId:d.vehicleId?Number(d.vehicleId):null,vehicleName:bus?.name||'',plateNumber:bus?.plate||'',schoolName:branch?.name||school?.label||d.schoolLocation?.label||'',homeStop:home?.label||d.homeLocation?.label||'',metadata,updatedAt:new Date().toISOString()};
      let next=d.id?updateRow(store,'schoolChildren',d.id,row):addRow(store,'schoolChildren',row);if(!await setStore(next))throw Error('Unable to save child locally');
      const upsert=(kind,location,radius)=>{if(!location||location.lat===undefined)return;const existing=(next.localGeofences||[]).find(g=>String(g.companyId)===String(company.id)&&String(g.metadata?.schoolChildId)===String(localId)&&g.metadata?.locationType===kind),geo={companyId:company.id,name:location.label||d.name+' '+(kind==='school'?'School':'Home'),type:'circle',lat:location.lat,lng:location.lng,radius,active:true,entryAlert:true,exitAlert:true,vehicleIds:d.vehicleId?[Number(d.vehicleId)]:[],metadata:{...(existing?.metadata||{}),schoolChildId:localId,locationType:kind,source:'school-child'}};next=existing?updateRow(next,'localGeofences',existing.id,geo):addRow(next,'localGeofences',geo)};if(!branch)upsert('school',school,defaultSchoolRadius);upsert('home',home,defaultHomeRadius);if(next.localGeofences!==store.localGeofences)await setStore(next);
        let serverWarning='';try{const payload={companyId:company.id,name:d.name,grade:d.grade,className:d.className,rfidIdentifier:row.rfidIdentifier,metadata},serverId=d.serverId||(Number.isSafeInteger(Number(d.id))?Number(d.id):null),remote=serverId?await api.updateSchoolChild(serverId,payload):await api.createSchoolChild(payload);if(d.vehicleId&&remote?.id)await api.assignSchoolBus(remote.id,{companyId:company.id,vehicleId:Number(d.vehicleId),schoolName:row.schoolName,homeStop:row.homeStop});if(remote?.id){const latest=loadStore(),savedChild=(latest.schoolChildren||[]).find(child=>String(child.id)===String(localId));if(savedChild&&!savedChild.serverId)await setStore(updateRow(latest,'schoolChildren',localId,{serverId:Number(remote.id)}))}}catch(error){serverWarning=' Local copy is saved; server sync needs attention.'}
       toast(serverWarning?'Child saved locally.'+serverWarning:'Child saved.');onSaved();
    }catch(error){const message=error.message||'Unable to save child';setError(message);toast(message)}
  }
  return <form onSubmit={save}>{error&&<div className="formError">{error}</div>}<div className="formGrid schoolFormGrid"><Field label="Child full name *" wide><input required value={d.name} onChange={e=>f('name',e.target.value)} placeholder="e.g. Sara Ahmed"/></Field><Field label="Grade"><input value={d.grade} onChange={e=>f('grade',e.target.value)} placeholder="Grade 5"/></Field><Field label="Class"><input value={d.className} onChange={e=>f('className',e.target.value)} placeholder="5-A"/></Field><Field label={branches.length?'School branch *':'School branch'}><select required={branches.length>0} value={d.branchId||''} onChange={e=>{const branch=branches.find(item=>String(item.id)===String(e.target.value));setD(current=>({...current,branchId:e.target.value,schoolLocation:branch?.location||current.schoolLocation}))}}><option value="">{branches.length?'Choose branch':'Add branches first'}</option>{branches.map(branch=><option key={branch.id} value={branch.id}>{branch.name}{branch.code?` · ${branch.code}`:''}</option>)}</select></Field><Field label="Assigned RFID card"><select value={d.rfidIdentifier||''} onChange={e=>f('rfidIdentifier',e.target.value)}><option value="">No card assigned</option>{selectableCards.map(card=>{const tag=card.tagNumber||card.rfidIdentifier;return <option key={card.id||tag} value={tag}>{tag}{card.personnelNumber?` · Personnel ${card.personnelNumber}`:''}{card.status!=='Active'?' · Inactive (current assignment)':''}</option>})}</select></Field><Field label="Assigned bus"><select value={d.vehicleId||''} onChange={e=>f('vehicleId',e.target.value)}><option value="">Not assigned yet</option>{vehicles.map(v=><option key={v.id} value={v.id}>{v.name} · ID {v.id}{v.plate?' · '+v.plate:''}</option>)}</select></Field>{branches.length?<div className="schoolPortalFormNote wide"><MapPin/>{branches.find(branch=>String(branch.id)===String(d.branchId))?.location?.label||'Select a branch to use its saved school location and geofence.'} · Manage campus locations on the Schools &amp; Branches page.</div>:<SchoolLocationField locationKind="school" label="School location" value={d.schoolLocation} onChange={value=>f('schoolLocation',value)} placeholder="Search school, e.g. Bin Mahmoud"/>}<SchoolLocationField locationKind="home" label="Parent home location" value={d.homeLocation} onChange={value=>f('homeLocation',value)} placeholder="Search home or landmark, e.g. Bin Mahmoud"/></div><div className="modalActions"><button type="button" onClick={onClose}>Cancel</button><button className="primary"><Save/>{d.id?'Save changes':'Add child'}</button></div></form>
}
function SchoolBranchForm({initial={},company,branches=[],store,setStore,geofences=[],defaultRadius=250,onSaved,onClose,toast}){
  const[d,setD]=useState({name:initial.name||'',code:initial.code||'',location:initial.location||{label:initial.address||''},status:initial.status||'Active'}),[error,setError]=useState('');
  const save=async event=>{
    event.preventDefault();setError('');
    const name=String(d.name||'').trim(),code=String(d.code||'').trim(),location=schoolLocationPoint(d.location);
    if(!name){setError('Enter a branch name.');return}
    if(!location||location.lat===undefined||location.lng===undefined){setError('Choose a map search result or enter latitude,longitude so this branch gets its own school geofence.');return}
    if(branches.some(branch=>String(branch.id)!==String(initial.id||'')&&String(branch.name||'').trim().toLowerCase()===name.toLowerCase())){setError('A branch with this name already exists.');return}
    const now=new Date().toISOString(),branchId=initial.id||id(),previous=(store.schoolBranches||[]).find(branch=>String(branch.id)===String(branchId)),geo=geofences.find(item=>String(item.id)===String(previous?.geofenceId)||String(item.metadata?.schoolBranchId)===String(branchId)),branch={...(previous||initial),id:branchId,companyId:company.id,name,code,location,address:location?.label||'',status:d.status==='Inactive'?'Inactive':'Active',geofenceId:geo?.id||null,updatedAt:now};
    let next=previous?updateRow(store,'schoolBranches',branchId,branch):addRow(store,'schoolBranches',branch);
    if(location?.lat!==undefined&&location?.lng!==undefined){const circle={companyId:company.id,name:`${name} — School`,type:'circle',lat:location.lat,lng:location.lng,radius:defaultRadius,active:branch.status==='Active',entryAlert:true,exitAlert:true,vehicleIds:[],metadata:{...(geo?.metadata||{}),schoolBranchId:branchId,locationType:'school-branch',source:'school-branch'}};const savedGeo=geo?updateRow(next,'localGeofences',geo.id,circle):addRow(next,'localGeofences',circle),geofenceId=geo?.id||savedGeo.localGeofences?.at(-1)?.id;next={...savedGeo,schoolBranches:(savedGeo.schoolBranches||[]).map(row=>String(row.id)===String(branchId)?{...row,geofenceId}:row)}}
    if(!await setStore(next))return;toast(`Branch saved: ${name}`);onSaved();
  };
  return <form onSubmit={save}>{error&&<div className="formError">{error}</div>}<div className="formGrid schoolFormGrid"><Field label="Branch name *" wide><input required autoFocus value={d.name} onChange={event=>setD(current=>({...current,name:event.target.value}))} placeholder="e.g. Lebanese School · Al Rayyan Branch"/></Field><Field label="Branch code"><input value={d.code} onChange={event=>setD(current=>({...current,code:event.target.value}))} placeholder="e.g. BR-01"/></Field><Field label="Status"><select value={d.status} onChange={event=>setD(current=>({...current,status:event.target.value}))}><option>Active</option><option>Inactive</option></select></Field><SchoolLocationField locationKind="school" label="Branch location *" value={d.location} onChange={location=>setD(current=>({...current,location}))} placeholder="Search school branch or landmark"/><div className="schoolPortalFormNote wide"><MapPin/> Save a map location to create or update this branch’s school geofence. Children and routes can then use the branch location.</div></div><div className="modalActions"><button type="button" onClick={onClose}>Cancel</button><button className="primary"><Save/>{initial.id?'Save branch':'Add branch'}</button></div></form>
}
function SchoolParentForm({initial={},company,children,store,setStore,onSaved,onClose,toast}){
  const serverId=initial?.serverId||initial?.id,isEditing=Boolean(serverId&&/^\d+$/.test(String(serverId))),preferences=initial?.notificationPreferences||initial?.metadata?.notificationPreferences||{},initialChildIds=initial?.childIds||initial?.children?.map(child=>child.childId).filter(Boolean)||[],selectedInitialIds=children.filter(child=>initialChildIds.some(value=>String(value)===String(child.id)||String(value)===String(child.serverId))).map(child=>child.id);
  const[d,setD]=useState({name:initial?.name||'',email:initial?.email||'',password:'',childIds:selectedInitialIds,notificationsEnabled:preferences.enabled!==false,notifyBoarding:preferences.boarding!==false,notifyDropoff:preferences.dropoff!==false}),[childSearch,setChildSearch]=useState(''),[saving,setSaving]=useState(false);
  const f=(k,v)=>setD(x=>({...x,[k]:v}));
  const toggle=childId=>setD(x=>({...x,childIds:x.childIds.includes(childId)?x.childIds.filter(v=>v!==childId):[...x.childIds,childId]}));
  const matchingChildren=children.filter(child=>`${child.name||''} ${child.grade||child.className||''} ${child.vehicleName||''}`.toLowerCase().includes(childSearch.trim().toLowerCase()));
  async function save(e){
    e.preventDefault();if(saving)return;
    if(!d.childIds.length){toast('Select at least one child for this parent account.');return}
    if(!isEditing&&!/^[A-Za-z0-9]{4,}$/.test(d.password)){toast('Password must be at least 4 letters or numbers.');return}
    if(isEditing&&d.password&&!/^[A-Za-z0-9]{4,}$/.test(d.password)){toast('A new password must be at least 4 letters or numbers.');return}
    const selectedChildren=children.filter(child=>d.childIds.includes(child.id)),serverChildIds=[...new Set(selectedChildren.map(child=>Number(child.serverId||child.id)).filter(Number.isSafeInteger))];
    if(serverChildIds.length!==selectedChildren.length){toast('Save the selected children to the server first, then link them to the parent.');return}
    const notificationPreferences={enabled:d.notificationsEnabled!==false,boarding:d.notifyBoarding!==false,dropoff:d.notifyDropoff!==false},payload={companyId:company.id,name:d.name.trim(),email:d.email.trim(),childIds:serverChildIds,notificationPreferences};if(d.password)payload.password=d.password;
    setSaving(true);
    try{
      if(isEditing)await api.updateSchoolParent(serverId,payload);else await api.createSchoolParent(payload);
      const latest=loadStore(),emails=new Set([String(initial?.email||'').trim().toLowerCase(),d.email.trim().toLowerCase()].filter(Boolean));await setStore({...latest,schoolParents:(latest.schoolParents||[]).filter(parent=>String(parent.companyId)!==String(company.id)||!emails.has(String(parent.email||'').trim().toLowerCase()))});
      toast(isEditing?'Parent account updated on the server.':'Parent account created on the server.');onSaved();
    }catch(error){toast(error.message||'Could not save the parent account to the server.')}finally{setSaving(false)}
  }
  return <form className="schoolParentForm" onSubmit={save}><div className="formGrid schoolFormGrid"><Field label="Parent name *" wide><input required value={d.name} onChange={e=>f('name',e.target.value)} placeholder="Parent full name"/></Field><Field label="Email address *"><input required type="email" value={d.email} onChange={e=>f('email',e.target.value)} placeholder="parent@example.com"/></Field><Field label={isEditing?'New password (optional)':'Temporary password *'}><input required={!isEditing} minLength={isEditing?undefined:4} maxLength="64" pattern="[A-Za-z0-9]+" title="Use at least 4 letters or numbers." type="password" value={d.password} onChange={e=>f('password',e.target.value)} placeholder={isEditing?'Leave blank to keep current password':'At least 4 letters or numbers'}/></Field><Field label="Notification controls" wide><div className="schoolNotificationChoices"><label><input type="checkbox" checked={d.notificationsEnabled!==false} onChange={e=>f('notificationsEnabled',e.target.checked)}/><span>Send notifications</span></label>{d.notificationsEnabled!==false&&<><label><input type="checkbox" checked={d.notifyBoarding!==false} onChange={e=>f('notifyBoarding',e.target.checked)}/><span>Boarding alerts</span></label><label><input type="checkbox" checked={d.notifyDropoff!==false} onChange={e=>f('notifyDropoff',e.target.checked)}/><span>Drop-off alerts</span></label></>}</div></Field><Field label="Children *" wide><div className="schoolParentChildrenPicker"><details className="schoolParentChildrenDropdown"><summary><span className="schoolParentChildrenSummaryText"><b>{d.childIds.length?`${d.childIds.length} child${d.childIds.length===1?'':'ren'} selected`:'Choose children'}</b><small>{d.childIds.length?children.filter(child=>d.childIds.includes(child.id)).slice(0,2).map(child=>child.name).join(' · ')+(d.childIds.length>2?' …':''):'Select the children linked to this parent'}</small></span><ChevronDown/></summary><div className="schoolParentChildrenMenu"><div className="schoolParentChildrenHeader"><b>Available children</b><span>{d.childIds.length} selected</span></div><input className="schoolParentChildrenSearch" type="search" value={childSearch} onChange={event=>setChildSearch(event.target.value)} placeholder="Search by child, branch, or bus"/><div className="schoolParentChildrenList">{matchingChildren.map(child=>{const checked=d.childIds.includes(child.id);return <label key={child.id} className={`schoolParentChildChoice${checked?' selected':''}`}><input type="checkbox" checked={checked} onChange={()=>toggle(child.id)}/><span className="schoolParentChildIdentity"><b>{child.name}</b><small>{[child.grade||child.className,child.branchName||child.schoolName].filter(Boolean).join(' · ')||'Student'}</small></span><small className="schoolParentChildBus">{child.vehicleName||'Bus not assigned'}</small></label>})}{!children.length&&<p>No children yet. Add a child first.</p>}{children.length>0&&!matchingChildren.length&&<p>No children match that search.</p>}</div></div></details></div></Field></div><div className="modalActions"><button type="button" onClick={onClose} disabled={saving}>Cancel</button><button className="primary" disabled={saving||!d.childIds.length||(!isEditing&&!/^[A-Za-z0-9]{4,}$/.test(d.password))}><Save/>{saving?'Saving…':isEditing?'Save changes':'Create parent'}</button></div></form>
}
function SchoolRouteForm({initial={},company,vehicles,geofences,store,setStore,onSaved,onClose,toast}){const[d,setD]=useState({name:'',vehicleId:'',schoolGeofenceId:'',stopGeofenceIds:[],active:true,...initial});const f=(k,v)=>setD(x=>({...x,[k]:v}));const toggle=id=>setD(x=>({...x,stopGeofenceIds:x.stopGeofenceIds.includes(id)?x.stopGeofenceIds.filter(v=>v!==id):[...x.stopGeofenceIds,id]}));const routeStops=geofences.filter(g=>String(g.id)!==String(d.schoolGeofenceId));async function save(e){e.preventDefault();if(!d.name||!d.vehicleId||!d.schoolGeofenceId||!d.stopGeofenceIds.length){toast('Enter a route name, bus, school geofence, and at least one home stop.');return}const row={...d,companyId:company.id,vehicleId:Number(d.vehicleId),schoolGeofenceId:Number(d.schoolGeofenceId),stopGeofenceIds:d.stopGeofenceIds.map(Number),updatedAt:new Date().toISOString()};if(!await setStore(d.id?updateRow(store,'schoolRoutes',d.id,row):addRow(store,'schoolRoutes',row))){return}toast('School route saved');onSaved()}return <form className="schoolRouteForm" onSubmit={save}><div className="formGrid schoolFormGrid"><Field label="Route name *" wide><input required value={d.name} onChange={e=>f('name',e.target.value)} placeholder="Morning route - Bus 10"/></Field><Field label="Bus *"><select required value={d.vehicleId||''} onChange={e=>f('vehicleId',e.target.value)}><option value="">Choose bus</option>{vehicles.map(v=><option key={v.id} value={v.id}>{v.name} · ID {v.id}</option>)}</select></Field><Field label="Status"><select value={d.active?'Active':'Inactive'} onChange={e=>f('active',e.target.value==='Active')}><option>Active</option><option>Inactive</option></select></Field><Field label="School geofence *" wide><select required value={d.schoolGeofenceId||''} onChange={e=>f('schoolGeofenceId',e.target.value)}><option value="">Choose school geofence</option>{geofences.map(g=><option key={g.id} value={g.id}>{g.name} · {g.type==='circle'?'Circle':'Polygon'}</option>)}</select></Field><Field label="Home stop geofences *" wide><div className="schoolRouteStopsPicker"><div className="schoolRouteStopsHeader"><b>Select the home stops on this route</b><span>{d.stopGeofenceIds.length} selected</span></div><div className="schoolRouteStopsList">{routeStops.map(g=><label key={g.id} className={`schoolRouteStopOption${d.stopGeofenceIds.includes(g.id)?' selected':''}`}><input type="checkbox" checked={d.stopGeofenceIds.includes(g.id)} onChange={()=>toggle(g.id)}/><span><b>{g.name}</b><small>{g.type==='circle'?`Circle · ${g.radius||500} m`:`Polygon · ${g.points?.length||0} points`}</small></span></label>)}{!routeStops.length&&<p>Create home-stop geofences first.</p>}</div></div></Field></div><div className="modalActions"><button type="button" onClick={onClose}>Cancel</button><button className="primary" disabled={!vehicles.length||!routeStops.length}><Save/>Save route</button></div></form>}

function SchoolGeofencePanel({company,vehicles,geofences,store,setStore,toast,onClose,onDelete}){const[editing,setEditing]=useState(null);return <aside className="schoolGeoSide"><div className="schoolGeoSideHead"><div><h3>School geofences</h3><p>Create school and parent home boundaries without leaving this page.</p></div><button type="button" aria-label="Close geofences" onClick={onClose}><X/></button></div><div className="schoolGeoSideBody">{geofences.length?geofences.map(g=><div className="schoolGeoRow" key={g.id}><span className={`schoolGeoDot ${g.active===false?'inactive':''}`}/><div className="schoolGeoRowInfo"><b>{g.name}</b><small>{g.type==='circle'?`Circle · ${g.radius||500} m`:`Polygon · ${g.points?.length||0} points`}</small></div><div className="schoolGeoRowActions"><button type="button" title="Edit geofence" onClick={()=>setEditing(g)}><Edit3/></button><button type="button" title={g.active===false?'Activate':'Deactivate'} onClick={()=>{const active=g.active===false;setStore(updateRow(store,'localGeofences',g.id,{active}));toast(active?'Geofence activated':'Geofence deactivated')}}><Pause/></button>{onDelete&&<button type="button" title="Delete geofence" onClick={()=>onDelete(g)}><Trash2/></button>}</div></div>):<Empty text="No geofences yet. Add the school boundary first."/>}</div><div className="schoolGeoSideFoot"><button type="button" onClick={onClose}>Close</button><button type="button" className="primary" onClick={()=>setEditing({})}><Plus/>Add geofence</button></div>{editing!==null&&<Modal title={editing.id?'Edit Geofence':'Add Geofence'} subtitle="Create a school or home boundary for bus routes." onClose={()=>setEditing(null)} wide><GeofenceForm initial={editing} company={company} vehicles={vehicles} store={store} setStore={setStore} onClose={()=>setEditing(null)} toast={toast}/></Modal>}</aside>}

const SCHOOL_PORTAL_NAV=[['dashboard','Dashboard',LayoutDashboard],['map','Live Map',MapPin],['buses','Buses',BusFront],['routes','Routes & Stops',Route],['branches','Schools & Branches',MapPin],['drivers','Drivers',UserRound],['attenders','Attenders',UserRoundCheck],['coordinators','Coordinators',Users],['children','Children',GraduationCap],['parents','Parents',Users],['rfid','RFID Management',ScanLine],['attendance','Attendance',ClipboardCheck],['reports','Reports',FileText],['settings','Settings',Settings]];

function SchoolPortalShell({company,user,page,setPage,onLogout,children}){
  useEffect(()=>applyBrowserBranding(company),[company?.id,company?.name,company?.logoData,company?.faviconData,JSON.stringify(readGlobalBranding())]);
  const[profileOpen,setProfileOpen]=useState(false);
  const profileRef=useRef();
  useEffect(()=>{const close=e=>{if(profileRef.current&&!profileRef.current.contains(e.target))setProfileOpen(false)};document.addEventListener('mousedown',close);return()=>document.removeEventListener('mousedown',close)},[]);
  const heading=page==='map'?{title:'Live Map',subtitle:'Track school buses, routes, students and stops in real time.'}:{title:'School Bus',subtitle:'Safe journeys, clear updates'};
  const schoolName=String(company?.schoolName||company?.name||'School Bus').trim()||'School Bus';
  return <div className="schoolPortalShell"><aside className="schoolPortalSidebar"><div className="schoolPortalBrand"><img src="/masar-tracking-logo.png" alt="Masar Tracking"/></div><nav aria-label="School bus navigation">{SCHOOL_PORTAL_NAV.map(([key,label,Icon])=><button key={key} className={page===key?'active':''} onClick={()=>setPage(key)}><Icon/><span>{label}</span></button>)}</nav><div className="schoolPortalBuilding" aria-hidden="true"><img src="/assets/school-campus-blue.svg" alt=""/></div><button className="schoolPortalLogout" onClick={onLogout}><LogOut/><span>Logout</span></button></aside><header className="schoolPortalTop"><div className="schoolPortalTitle"><b title={schoolName}>{schoolName}</b><span>{heading.title==='Live Map'?'Live Map':'School Bus · Safe journeys, clear updates'}</span></div><div className="schoolPortalTopActions"><button className="schoolPortalNotice" type="button" aria-label="Open attendance notifications" title="Open attendance" onClick={()=>setPage('attendance')}><Bell/></button><div className="schoolPortalProfile" ref={profileRef}><button type="button" onClick={()=>setProfileOpen(value=>!value)}><span className="schoolPortalAvatar">{(user?.name||company?.name||'M')[0]}</span><span><b>{user?.name||company?.adminName||'Company admin'}</b><small>{company?.name||'School portal'}</small></span><ChevronDown/></button>{profileOpen&&<div className="schoolPortalMenu"><button type="button" onClick={onLogout}><LogOut/>Logout</button></div>}</div></div></header><main className="schoolPortalMain">{children}</main></div>
}

function parseSchoolCsv(text){const rows=[];let row=[],cell='',quoted=false;for(let i=0;i<text.length;i++){const ch=text[i],next=text[i+1];if(ch==='"'&&quoted&&next==='"'){cell+='"';i++;continue}if(ch==='"'){quoted=!quoted;continue}if(ch===','&&!quoted){row.push(cell.trim());cell='';continue}if((ch==='\n'||ch==='\r')&&!quoted){if(ch==='\r'&&next==='\n')i++;row.push(cell.trim());cell='';if(row.some(value=>value!==''))rows.push(row);row=[];continue}cell+=ch}if(cell!==''||row.length){row.push(cell.trim());if(row.some(value=>value!==''))rows.push(row)}if(!rows.length)return[];const headers=rows.shift().map((value,index)=>index===0?value.trim().replace(/^\uFEFF/,''):value.trim());return rows.map(values=>Object.fromEntries(headers.map((header,index)=>[header,values[index]??''])))}
function schoolCsvBody(columns,rows=[]){return '\uFEFF'+[columns.map(column=>csv(column.label)).join(','),...rows.map(row=>columns.map(column=>csv(row[column.key]??'')).join(','))].join('\r\n')}
function schoolCsvValue(row,column){return typeof column.value==='function'?column.value(row):row?.[column.key]??''}
function SchoolCsvActions({entity,rows,columns,onImport,toast,showTemplate=true,showImport=true,showExport=true}){
  const inputRef=useRef(),[busy,setBusy]=useState(false),[preview,setPreview]=useState(null);
  const downloadTemplate=()=>fileDownload(entity+'-template.csv',schoolCsvBody(columns),'text/csv;charset=utf-8');
  const exportData=()=>{const exportRows=rows.map(row=>Object.fromEntries(columns.map(column=>[column.key,schoolCsvValue(row,column)]))),labels=Object.fromEntries(columns.map(column=>[column.key,column.label]));requestExport(entity+'-export',exportRows,{formats:['pdf','csv','xlsx','html'],labels})};
  const chooseFile=()=>inputRef.current?.click();
  const onFile=async event=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;setBusy(true);try{const imported=parseSchoolCsv(await file.text());if(!imported.length){toast('The CSV file is empty.');return}setPreview({fileName:file.name,rows:imported})}catch(error){toast(error.message||'Unable to read CSV file.')}finally{setBusy(false)}};
  const commit=async()=>{if(!preview)return;setBusy(true);try{const saved=await onImport(preview.rows);if(saved===false)throw Error('The records were not saved. Please check your connection and try again.');toast(preview.rows.length+' '+entity+' records imported.');setPreview(null)}catch(error){toast(error.message||'Unable to import CSV file.')}finally{setBusy(false)}};
  const headers=preview?.rows?.[0]?Object.keys(preview.rows[0]):[];
  return <><div className="schoolPortalCsvActions">{showTemplate&&<button type="button" onClick={downloadTemplate}><Download/>Template</button>}{showImport&&<button type="button" onClick={chooseFile} disabled={busy}><Upload/>{busy?'Reading…':'Import CSV'}</button>}{showExport&&<button type="button" onClick={exportData}><Download/>Export</button>}<input ref={inputRef} type="file" accept=".csv,text/csv" onChange={onFile} hidden/></div>{preview&&<div className="schoolCsvPreviewOverlay"><section className="schoolCsvPreview" role="dialog" aria-modal="true" aria-label="Review CSV import"><header><div><h2>Review {entity} import</h2><p>{preview.fileName} · {preview.rows.length} rows ready to check</p></div><button type="button" aria-label="Close" onClick={()=>setPreview(null)}><X/></button></header><div className="schoolCsvPreviewTable"><table><thead><tr>{headers.map(header=><th key={header}>{header}</th>)}</tr></thead><tbody>{preview.rows.slice(0,5).map((row,index)=><tr key={index}>{headers.map(header=><td key={header}>{row[header]||'—'}</td>)}</tr>)}</tbody></table>{preview.rows.length>5&&<p>Showing the first 5 rows. All {preview.rows.length} rows will be imported.</p>}</div><footer><button type="button" onClick={()=>setPreview(null)}>Cancel</button><button type="button" className="primary" disabled={busy} onClick={commit}><Upload/>Import {preview.rows.length} rows</button></footer></section></div>}</>
}
function SchoolDriverForm({initial={},company,vehicles,store,setStore,onSaved,onClose,toast}){const[d,setD]=useState({name:'',employeeId:'',mobile:'',email:'',status:'Active',assignedVehicleId:'',...initial});const f=(key,value)=>setD(current=>({...current,[key]:value}));const save=async e=>{e.preventDefault();if(!d.name.trim()){toast('Enter a driver name.');return}const row={...d,id:d.id||id(),companyId:company.id,name:d.name.trim(),updatedAt:new Date().toISOString()},next=d.id?updateRow(store,'drivers',d.id,row):addRow(store,'drivers',row);if(!await setStore(next))return;toast('Driver saved.');onSaved()};return <form onSubmit={save} className="formGrid schoolFormGrid"><Field label="Driver name *" wide><input required value={d.name} onChange={e=>f('name',e.target.value)} placeholder="Driver full name"/></Field><Field label="Driver ID"><input value={d.employeeId} onChange={e=>f('employeeId',e.target.value)} placeholder="QID or employee ID"/></Field><Field label="Mobile number"><input value={d.mobile} onChange={e=>f('mobile',e.target.value)} placeholder="+974 5000 0000"/></Field><Field label="Email"><input type="email" value={d.email} onChange={e=>f('email',e.target.value)} placeholder="driver@example.com"/></Field><Field label="Assigned bus"><select value={d.assignedVehicleId||''} onChange={e=>f('assignedVehicleId',e.target.value)}><option value="">Not assigned</option>{vehicles.map(vehicle=><option key={vehicle.id} value={vehicle.id}>{vehicle.name} · ID {vehicle.id}</option>)}</select></Field><Field label="Status"><select value={d.status} onChange={e=>f('status',e.target.value)}><option>Active</option><option>Inactive</option><option>Off Duty</option></select></Field><div className="modalActions wide"><button type="button" onClick={onClose}>Cancel</button><button className="primary"><Save/>{d.id?'Save changes':'Add driver'}</button></div></form>}
function SchoolAttenderForm({initial={},company,vehicles,store,setStore,onSaved,onClose,toast}){const[d,setD]=useState({name:'',employeeId:'',mobile:'',assignedVehicleId:'',assignedRoute:'',status:'Active',...initial});const f=(key,value)=>setD(current=>({...current,[key]:value}));const save=async e=>{e.preventDefault();if(!d.name.trim()){toast('Enter an attender name.');return}const bus=vehicles.find(row=>String(row.id)===String(d.assignedVehicleId)),row={...d,id:d.id||id(),companyId:company.id,name:d.name.trim(),vehicleName:bus?.name||'',updatedAt:new Date().toISOString()},next=d.id?updateRow(store,'schoolAttenders',d.id,row):addRow(store,'schoolAttenders',row);if(!await setStore(next))return;toast('Attender saved.');onSaved()};return <form onSubmit={save} className="formGrid schoolFormGrid"><Field label="Attender name *" wide><input required value={d.name} onChange={e=>f('name',e.target.value)} placeholder="Attender full name"/></Field><Field label="Attender ID"><input value={d.employeeId} onChange={e=>f('employeeId',e.target.value)} placeholder="Employee ID"/></Field><Field label="Mobile number *"><input required value={d.mobile} onChange={e=>f('mobile',e.target.value)} placeholder="+974 5000 0000"/></Field><Field label="Assigned bus"><select value={d.assignedVehicleId||''} onChange={e=>f('assignedVehicleId',e.target.value)}><option value="">Not assigned</option>{vehicles.map(vehicle=><option key={vehicle.id} value={vehicle.id}>{vehicle.name} · ID {vehicle.id}</option>)}</select></Field><Field label="Assigned route"><input value={d.assignedRoute} onChange={e=>f('assignedRoute',e.target.value)} placeholder="Route name"/></Field><Field label="Status"><select value={d.status} onChange={e=>f('status',e.target.value)}><option>Active</option><option>Inactive</option></select></Field><div className="modalActions wide"><button type="button" onClick={onClose}>Cancel</button><button className="primary"><Save/>{d.id?'Save changes':'Add attender'}</button></div></form>}
function SchoolAttendanceForm({company,children,vehicles,store,setStore,onSaved,onClose,toast,correctedBy}){const[d,setD]=useState({childId:'',eventType:'boarded',scannedAt:new Date().toISOString().slice(0,16),reason:''});const f=(key,value)=>setD(current=>({...current,[key]:value}));const child=children.find(row=>String(row.id)===String(d.childId)),vehicle=vehicles.find(row=>String(row.id)===String(child?.vehicleId));const save=async e=>{e.preventDefault();if(!child){toast('Choose a child first.');return}if(!d.reason.trim()){toast('Enter a reason for this manual attendance correction.');return}const row={id:id(),companyId:company.id,childId:child.id,childName:child.name,vehicleId:vehicle?.id||child.vehicleId||null,vehicleName:vehicle?.name||child.vehicleName||'',eventType:d.eventType,scannedAt:new Date(d.scannedAt).toISOString(),source:'manual_correction',verificationMethod:'Manual correction',correctionReason:d.reason.trim(),correctedBy:correctedBy||'School administrator',createdAt:new Date().toISOString()};if(!await setStore(addRow(store,'schoolScans',row)))return;toast('Manual attendance correction saved with its reason.');onSaved()};return <form onSubmit={save} className="formGrid schoolFormGrid"><Field label="Child *" wide><select required value={d.childId} onChange={e=>f('childId',e.target.value)}><option value="">Choose child</option>{children.map(row=><option key={row.id} value={row.id}>{row.name}{row.vehicleName?` · ${row.vehicleName}`:''}</option>)}</select></Field><Field label="Verified event *"><select value={d.eventType} onChange={e=>f('eventType',e.target.value)}><option value="boarded">Boarded</option><option value="alighted">Got off</option></select></Field><Field label="Event date and time"><input type="datetime-local" value={d.scannedAt} onChange={e=>f('scannedAt',e.target.value)}/></Field><Field label="Correction reason *" wide><input required value={d.reason} onChange={e=>f('reason',e.target.value)} placeholder="Why is this attendance record being added?"/></Field>{child&&<div className="schoolPortalFormNote wide"><CheckCircle2/> {child.name} · {vehicle?.name||child.vehicleName||'Bus not assigned'} · This adds an auditable correction and does not send a parent notification.</div>}<div className="modalActions wide"><button type="button" onClick={onClose}>Cancel</button><button className="primary" disabled={!child}><Save/>Save correction</button></div></form>}
function SchoolMultiBusSelect({vehicles,value=[],onChange}){const[open,setOpen]=useState(false),root=useRef(null),selected=(value||[]).map(String);useEffect(()=>{if(!open)return;const outside=event=>{if(!root.current?.contains(event.target))setOpen(false)},escape=event=>{if(event.key==='Escape')setOpen(false)};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape)}},[open]);const toggle=vehicleId=>{const key=String(vehicleId);onChange(selected.includes(key)?selected.filter(id=>id!==key).map(Number):[...selected,key].map(Number))};return <div className="schoolMultiBusSelect" ref={root}><button type="button" className="schoolMultiBusTrigger" aria-expanded={open} aria-controls="school-multi-bus-options" onClick={()=>setOpen(value=>!value)}><span>{selected.length?`${selected.length} bus${selected.length===1?'':'es'} selected`:'Select buses'}</span><ChevronDown/></button>{open&&<div id="school-multi-bus-options" className="schoolMultiBusOptions" role="group" aria-label="Assigned buses">{vehicles.length?vehicles.map(vehicle=><label key={vehicle.id} className="schoolMultiBusOption"><input type="checkbox" checked={selected.includes(String(vehicle.id))} onChange={()=>toggle(vehicle.id)}/><span>{vehicle.name} · ID {vehicle.id}</span></label>):<div className="schoolMultiBusEmpty">No buses available</div>}</div>}</div>}
function SchoolCoordinatorForm({initial={},company,vehicles,branches=[],store,setStore,onSaved,onClose,toast}){const[d,setD]=useState({name:'',coordinatorId:'',email:'',mobile:'',schoolName:'',assignedVehicleIds:[],status:'Active',...initial});const f=(key,value)=>setD(current=>({...current,[key]:value}));const save=async e=>{e.preventDefault();if(!d.name.trim()){toast('Enter a coordinator name.');return}const row={...d,id:d.id||id(),companyId:company.id,role:'Coordinator',name:d.name.trim(),updatedAt:new Date().toISOString()},next=d.id?updateRow(store,'schoolCoordinators',d.id,row):addRow(store,'schoolCoordinators',row);if(!await setStore(next))return;toast('Coordinator saved.');onSaved()};return <form onSubmit={save} className="formGrid schoolFormGrid"><Field label="Coordinator name *" wide><input required value={d.name} onChange={e=>f('name',e.target.value)} placeholder="Coordinator full name"/></Field><Field label="Coordinator ID"><input value={d.coordinatorId} onChange={e=>f('coordinatorId',e.target.value)} placeholder="Employee ID"/></Field>{branches.length?<Field label="School branch"><select value={d.schoolName||''} onChange={e=>f('schoolName',e.target.value)}><option value="">School-wide</option>{branches.map(branch=><option key={branch.id} value={branch.name}>{branch.name}</option>)}</select></Field>:<Field label="School"><input value={d.schoolName} onChange={e=>f('schoolName',e.target.value)} placeholder="School name"/></Field>}<Field label="Email"><input type="email" value={d.email} onChange={e=>f('email',e.target.value)} placeholder="coordinator@example.com"/></Field><Field label="Mobile number"><input value={d.mobile} onChange={e=>f('mobile',e.target.value)} placeholder="+974 5000 0000"/></Field><Field label="Assigned buses" wide><SchoolMultiBusSelect vehicles={vehicles} value={d.assignedVehicleIds} onChange={value=>f('assignedVehicleIds',value)}/></Field><Field label="Status"><select value={d.status} onChange={e=>f('status',e.target.value)}><option>Active</option><option>Inactive</option></select></Field><div className="modalActions wide"><button type="button" onClick={onClose}>Cancel</button><button className="primary"><Save/>{d.id?'Save changes':'Add coordinator'}</button></div></form>}
function SchoolRfidForm({initial={},cards=[],children=[],company,store,setStore,onSaved,onClose,toast}){
  const[d,setD]=useState({tagNumber:initial.tagNumber||initial.rfidIdentifier||'',personnelNumber:initial.personnelNumber||'',status:initial.status||'Active'}),[error,setError]=useState('');
  const f=(key,value)=>setD(current=>({...current,[key]:value}));
  const normalizeTag=value=>String(value||'').trim().toUpperCase().replace(/\s+/g,'');
  const save=async event=>{
    event.preventDefault();setError('');
    const tagNumber=normalizeTag(d.tagNumber),normalized=tagNumber,personnelNumber=String(d.personnelNumber||'').trim();
    if(!normalized){setError('Enter the RFID tag number.');return}
    if(!personnelNumber){setError('Enter the RFID personnel number.');return}
    const original=normalizeTag(initial.tagNumber||initial.rfidIdentifier),existing=(store.schoolRfidCards||[]).find(card=>String(card.companyId)===String(company.id)&&(String(card.id)===String(initial.id)||normalizeTag(card.tagNumber||card.rfidIdentifier)===original));
    if(cards.some(card=>normalizeTag(card.tagNumber||card.rfidIdentifier)===normalized&&normalizeTag(card.tagNumber||card.rfidIdentifier)!==original)){setError('This RFID tag number already exists.');return}
    if(children.some(child=>normalizeTag(child.rfidIdentifier)===normalized&&normalized!==original)){setError('This RFID tag is already assigned.');return}
    const card={...(existing||{}),id:existing?.id||initial.id||id(),companyId:company.id,tagNumber,personnelNumber,status:d.status==='Inactive'?'Inactive':'Active',updatedAt:new Date().toISOString()},allCards=[...(store.schoolRfidCards||[])],index=allCards.findIndex(row=>String(row.id)===String(card.id));if(index<0)allCards.push(card);else allCards[index]=card;
    let next={...store,schoolRfidCards:allCards};
    const assigned=children.filter(child=>normalizeTag(child.rfidIdentifier)===original&&original);
    for(const child of assigned){const updated={...child,rfidIdentifier:tagNumber,metadata:{...(child.metadata||{}),rfidStatus:card.status,rfidPersonnelNumber}};next=updateRow(next,'schoolChildren',child.id,updated)}
    if(!await setStore(next))return;
    const results=await Promise.allSettled(assigned.map(child=>{const serverId=child.serverId||(Number.isSafeInteger(Number(child.id))?Number(child.id):null);return serverId?api.updateSchoolChild(serverId,{companyId:company.id,name:child.name,grade:child.grade,className:child.className,rfidIdentifier:tagNumber,metadata:{...(child.metadata||{}),rfidStatus:card.status,rfidPersonnelNumber}}):Promise.resolve()}));
    toast(results.some(result=>result.status==='rejected')?'RFID card saved on this PC. Server sync needs attention.':'RFID card saved.');onSaved();
  };
  return <form onSubmit={save} className="formGrid schoolFormGrid">{error&&<div className="formError wide">{error}</div>}<Field label="RFID tag number *" wide><input required value={d.tagNumber} onChange={event=>f('tagNumber',event.target.value)} placeholder="Enter or scan the card UID" autoFocus/></Field><Field label="RFID personnel number *"><input required value={d.personnelNumber} onChange={event=>f('personnelNumber',event.target.value)} placeholder="Student or staff number"/></Field><Field label="Status"><select value={d.status} onChange={event=>f('status',event.target.value)}><option>Active</option><option>Inactive</option></select></Field><div className="schoolPortalFormNote wide"><Radio/> Cards are registered here first. Assign an active, unassigned card from the child form.</div><div className="modalActions wide"><button type="button" onClick={onClose}>Cancel</button><button className="primary"><Save/>{initial.id?'Save card':'Add RFID card'}</button></div></form>
}

function SchoolReportsPage({scans,vehicles,children}){const[filters,setFilters]=useState({from:'',to:'',vehicleId:'',childId:''});const f=(key,value)=>setFilters(current=>({...current,[key]:value}));const rows=scans.filter(row=>{const time=row.scannedAt?new Date(row.scannedAt):null;return(!filters.from||time&&time>=new Date(filters.from+'T00:00:00'))&&(!filters.to||time&&time<new Date(filters.to+'T23:59:59'))&&(!filters.vehicleId||String(row.vehicleId)===String(filters.vehicleId))&&(!filters.childId||String(row.childId)===String(filters.childId))}).sort((a,b)=>new Date(b.scannedAt||0)-new Date(a.scannedAt||0));const boarded=rows.filter(row=>String(row.eventType).toLowerCase()==='boarded').length,alighted=rows.filter(row=>String(row.eventType).toLowerCase()==='alighted').length,columns=[{key:'scannedAt',label:'Date and time'},{key:'childName',label:'Student'},{key:'childId',label:'Student ID'},{key:'vehicleName',label:'Bus'},{key:'eventType',label:'Event'},{key:'verificationMethod',label:'Verification'},{key:'correctionReason',label:'Reason'}],exportRows=rows.map(row=>({scannedAt:row.scannedAt?fmtDateTime(row.scannedAt):'',childName:row.childName||children.find(child=>String(child.id)===String(row.childId))?.name||'',childId:row.childId||'',vehicleName:row.vehicleName||vehicles.find(vehicle=>String(vehicle.id)===String(row.vehicleId))?.name||'',eventType:row.eventType||'',verificationMethod:row.verificationMethod||row.source||'RFID',correctionReason:row.correctionReason||''})),exportReport=()=>requestExport('school-attendance-report',exportRows,{formats:['pdf','csv','xlsx','html'],labels:Object.fromEntries(columns.map(column=>[column.key,column.label]))});return <section className="schoolPortalPage"><div className="schoolPortalPageHead"><div><h1>Reports</h1><p>Filter attendance events and export the records currently shown.</p></div><div className="schoolPortalPageActions"><button type="button" onClick={exportReport}><Download/>Export</button></div></div><div className="schoolPortalReportFilters"><Field label="Start date"><input type="date" value={filters.from} onChange={e=>f('from',e.target.value)}/></Field><Field label="End date"><input type="date" value={filters.to} onChange={e=>f('to',e.target.value)}/></Field><Field label="Bus"><select value={filters.vehicleId} onChange={e=>f('vehicleId',e.target.value)}><option value="">All buses</option>{vehicles.map(vehicle=><option key={vehicle.id} value={vehicle.id}>{vehicle.name}</option>)}</select></Field><Field label="Student"><select value={filters.childId} onChange={e=>f('childId',e.target.value)}><option value="">All students</option>{children.map(child=><option key={child.id} value={child.id}>{child.name}</option>)}</select></Field></div><div className="schoolPortalStats schoolPortalReportStats"><div className="schoolPortalStatCard"><span><CheckCircle2/></span><div><small>Attendance events</small><b>{rows.length}</b><em>Matching current filters</em></div></div><div className="schoolPortalStatCard"><span><Users/></span><div><small>Boardings</small><b>{boarded}</b><em>Verified entry events</em></div></div><div className="schoolPortalStatCard"><span><LogOut/></span><div><small>Alightings</small><b>{alighted}</b><em>Verified exit events</em></div></div></div><section className="schoolPortalCard schoolPortalTableCard">{rows.length?<div className="tableWrap"><table><thead><tr><th>Date and time</th><th>Student</th><th>Bus</th><th>Event</th><th>Verification</th><th>Reason</th></tr></thead><tbody>{rows.map(row=><tr key={row.id}><td>{row.scannedAt?fmtDateTime(row.scannedAt):'—'}</td><td><b>{row.childName||children.find(child=>String(child.id)===String(row.childId))?.name||'—'}</b></td><td>{row.vehicleName||vehicles.find(vehicle=>String(vehicle.id)===String(row.vehicleId))?.name||'—'}</td><td>{row.eventType||'—'}</td><td>{row.verificationMethod||row.source||'RFID'}</td><td>{row.correctionReason||'—'}</td></tr>)}</tbody></table></div>:<Empty text="No attendance events match these filters."/>}</section></section>}
function SchoolSettingsPage({store,setStore,toast}){const saved=store.schoolSettings||{},[form,setForm]=useState({schoolGeofenceRadius:Number(saved.schoolGeofenceRadius)||250,homeGeofenceRadius:Number(saved.homeGeofenceRadius)||100,attendanceMode:saved.attendanceMode||'Attender confirmation'});const f=(key,value)=>setForm(current=>({...current,[key]:value}));const save=async event=>{event.preventDefault();if(!await setStore({...store,schoolSettings:{...form,updatedAt:new Date().toISOString()}}))return;toast('School settings saved. New child geofences will use these default radii.')};return <section className="schoolPortalPage"><div className="schoolPortalPageHead"><div><h1>Settings</h1><p>Set default school bus attendance and location behavior.</p></div></div><section className="schoolPortalCard schoolPortalSettingsCard"><form onSubmit={save} className="formGrid schoolFormGrid"><Field label="Default school radius (meters)"><input type="number" min="25" max="2000" required value={form.schoolGeofenceRadius} onChange={event=>f('schoolGeofenceRadius',Number(event.target.value))}/></Field><Field label="Default home stop radius (meters)"><input type="number" min="25" max="2000" required value={form.homeGeofenceRadius} onChange={event=>f('homeGeofenceRadius',Number(event.target.value))}/></Field><Field label="Attendance verification mode" wide><select value={form.attendanceMode} onChange={event=>f('attendanceMode',event.target.value)}><option>Attender confirmation</option><option>Two readers</option><option>Manual correction only</option></select></Field><div className="schoolPortalFormNote wide"><ShieldCheck/> Geofence arrival is recorded separately and does not mark a child as boarded or dropped off.</div><div className="modalActions wide"><button className="primary"><Save/>Save settings</button></div></form></section></section>}
function SchoolPortalCount({value}){
  const target=Math.max(0,Number(value)||0),[display,setDisplay]=useState(0),current=useRef(0);
  useEffect(()=>{
    const start=current.current;
    if(start===target)return;
    if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){current.current=target;setDisplay(target);return}
    let frame=0,startedAt=0;
    const tick=now=>{
      if(!startedAt)startedAt=now;
      const progress=Math.min(1,(now-startedAt)/850),eased=1-Math.pow(1-progress,3),next=Math.round(start+(target-start)*eased);
      current.current=next;setDisplay(next);
      if(progress<1)frame=requestAnimationFrame(tick);else{current.current=target;setDisplay(target)}
    };
    frame=requestAnimationFrame(tick);
    return()=>cancelAnimationFrame(frame);
  },[target]);
  return <b aria-label={target.toLocaleString('en-US')}>{display.toLocaleString('en-US')}</b>;
}

function SchoolPortalWorkspace({page,company,store,setStore,toast,setPage,user,fleetVehicles,fleetLoading=false}){
  const[children,setChildren]=useState(()=>((store.schoolChildren||[]).filter(row=>String(row.companyId)===String(company.id))));
  const[parents,setParents]=useState(()=>((store.schoolParents||[]).filter(row=>String(row.companyId)===String(company.id))));
  const[scans,setScans]=useState([]),[scanSync,setScanSync]=useState({status:'connecting',updatedAt:null});
  const[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[childForm,setChildForm]=useState(null),[branchForm,setBranchForm]=useState(null),[selectedChildBranch,setSelectedChildBranch]=useState(''),[parentForm,setParentForm]=useState(false),[driverForm,setDriverForm]=useState(null),[attenderForm,setAttenderForm]=useState(null),[attendanceForm,setAttendanceForm]=useState(false),[coordinatorForm,setCoordinatorForm]=useState(null),[rfidForm,setRfidForm]=useState(null),[routeForm,setRouteForm]=useState(null),[geoOpen,setGeoOpen]=useState(false),[busForm,setBusForm]=useState(false),[deleteCandidate,setDeleteCandidate]=useState(null),[deleting,setDeleting]=useState(false);
  useEffect(()=>{setChildForm(null);setBranchForm(null);setParentForm(false);setDriverForm(null);setAttenderForm(null);setAttendanceForm(false);setCoordinatorForm(null);setRfidForm(null);setRouteForm(null);setGeoOpen(false);setBusForm(false);setDeleteCandidate(null);setSummarySelection(null)},[page]);
  const vehicles=fleetVehicles===undefined?(store.vehicles||[]).filter(v=>String(v.companyId)===String(company.id)):fleetVehicles;
  const geofences=(store.localGeofences||[]).filter(g=>String(g.companyId)===String(company.id));
  const coordinators=(store.schoolCoordinators||[]).filter(row=>String(row.companyId)===String(company.id));
  const attenders=(store.schoolAttenders||[]).filter(row=>String(row.companyId)===String(company.id));
  const localRows=key=>(store[key]||[]).filter(row=>String(row.companyId)===String(company.id));
  const storedBranches=localRows('schoolBranches');
  const branchKey=value=>String(value||'').trim().toLocaleLowerCase();
  const storedBranchNames=new Set(storedBranches.map(branch=>branchKey(branch.name)));
  const legacyBranches=[...new Map(children.filter(child=>String(child.branchId||'').startsWith('legacy-branch-')||(!child.branchId&&String(child.branchName||child.schoolName||'').trim()&&!storedBranchNames.has(branchKey(child.branchName||child.schoolName)))).map(child=>{const name=String(child.branchName||child.schoolName||'').trim(),key=branchKey(name);return[key,{id:child.branchId||`legacy-branch-${company.id}-${encodeURIComponent(key)}`,companyId:company.id,name,code:'',location:child.schoolLocation||child.metadata?.schoolLocation||schoolLocationPoint(name)||{label:name},address:child.schoolLocation?.label||child.metadata?.schoolLocation?.label||name,status:'Active',geofenceId:null,updatedAt:child.updatedAt||child.createdAt||''}] })).values()];
  const branches=[...storedBranches,...legacyBranches.filter(branch=>!storedBranchNames.has(branchKey(branch.name)))];
  const visibleChildren=selectedChildBranch?children.filter(child=>String(child.branchId)===String(selectedChildBranch)||branchKey(child.branchName||child.schoolName)===branchKey(branches.find(branch=>String(branch.id)===String(selectedChildBranch))?.name)):children;
  const legacyBranchKey=legacyBranches.map(branch=>`${branch.id}:${branch.name}`).join('|');
  useEffect(()=>{if(!legacyBranches.length)return;const latest=loadStore(),rows=[...(latest.schoolBranches||[])],knownIds=new Set(rows.map(branch=>String(branch.id))),knownNames=new Set(rows.filter(branch=>String(branch.companyId)===String(company.id)).map(branch=>branchKey(branch.name)));let changed=false;for(const branch of legacyBranches)if(!knownIds.has(String(branch.id))&&!knownNames.has(branchKey(branch.name))){rows.push(branch);knownIds.add(String(branch.id));knownNames.add(branchKey(branch.name));changed=true}if(changed)void setStore({...latest,schoolBranches:rows})},[company.id,legacyBranchKey]);
  const mergeRows=(remote,local)=>{const rows=[...local,...(Array.isArray(remote)?remote:[])];return [...new Map(rows.map(row=>[String(row.serverId||row.id),row])).values()]};
  const load=async()=>{setBusy(true);setMessage('');const localStore=loadStore(),localChildren=(localStore.schoolChildren||[]).filter(row=>String(row.companyId)===String(company.id)),localParents=(localStore.schoolParents||[]).filter(row=>String(row.companyId)===String(company.id));try{const[outChildren,outParents]=await Promise.all([api.schoolChildren().catch(()=>null),api.schoolParents().catch(()=>null)]);setChildren(mergeRows(outChildren,localChildren));setParents(mergeRows(outParents,localParents));if(!outChildren&&!outParents)setMessage('Could not refresh school records from the server.')}catch{setChildren(localChildren);setParents(localParents);setMessage('Could not refresh school records from the server.')}finally{setBusy(false)}};
  useEffect(()=>{void load()},[company.id]);
  useEffect(()=>{if(!['buses','attendance','dashboard','map'].includes(page))return;let active=true,inFlight=false;const refreshScans=async()=>{if(inFlight)return;inFlight=true;try{const rows=await api.schoolScans(200);if(active){setScans(Array.isArray(rows)?rows:[]);setScanSync({status:'live',updatedAt:new Date().toISOString()})}}catch{if(active)setScanSync(current=>({...current,status:'offline'}))}finally{inFlight=false}};void refreshScans();const timer=window.setInterval(refreshScans,5000);return()=>{active=false;window.clearInterval(timer)}},[company.id,page]);
  const normalizeRfidTag=value=>String(value||'').trim().toUpperCase().replace(/\s+/g,'');
  const storedRfidCards=localRows('schoolRfidCards');
  const storedRfidTags=new Set(storedRfidCards.map(card=>normalizeRfidTag(card.tagNumber||card.rfidIdentifier)));
  const legacyRfidCards=children.filter(child=>normalizeRfidTag(child.rfidIdentifier)&&!storedRfidTags.has(normalizeRfidTag(child.rfidIdentifier))).map(child=>({id:`legacy-rfid-${company.id}-${encodeURIComponent(normalizeRfidTag(child.rfidIdentifier))}`,companyId:company.id,tagNumber:String(child.rfidIdentifier).trim(),personnelNumber:child.metadata?.rfidPersonnelNumber||'',status:['Inactive','Disabled','Lost'].includes(child.metadata?.rfidStatus)?'Inactive':'Active',updatedAt:child.updatedAt||child.createdAt||''}));
  const legacyRfidKey=legacyRfidCards.map(card=>normalizeRfidTag(card.tagNumber)).join('|');
  useEffect(()=>{if(!legacyRfidCards.length)return;const latest=loadStore(),cards=[...(latest.schoolRfidCards||[])],known=new Set(cards.filter(card=>String(card.companyId)===String(company.id)).map(card=>normalizeRfidTag(card.tagNumber||card.rfidIdentifier)));let changed=false;for(const card of legacyRfidCards){const tag=normalizeRfidTag(card.tagNumber);if(tag&&!known.has(tag)){cards.push(card);known.add(tag);changed=true}}if(changed)void setStore({...latest,schoolRfidCards:cards})},[company.id,legacyRfidKey]);
  const childCountForBus=vehicleId=>children.filter(child=>String(child.vehicleId)===String(vehicleId)).length;
  const driverRows=(()=>{const rows=store.drivers.filter(row=>String(row.companyId)===String(company.id));const known=new Set(rows.map(row=>String(row.assignedVehicleId||'')));vehicles.forEach(vehicle=>{if((vehicle.driverName||vehicle.driverMobile)&&!known.has(String(vehicle.id)))rows.push({id:`vehicle-${vehicle.id}`,name:vehicle.driverName||'Driver not named',mobile:vehicle.driverMobile||vehicle.driverPhone||'',assignedVehicleId:vehicle.id,vehicleName:vehicle.name})});return rows})();
  const closeChild=()=>{setChildForm(null);void load()};
  const closeBranch=()=>{setBranchForm(null);void load()};
  const closeParent=()=>{setParentForm(false);void load()};
  const closeDriver=()=>{setDriverForm(null);void load()};
  const closeAttender=()=>{setAttenderForm(null);void load()};
  const closeAttendance=()=>{setAttendanceForm(false);void load()};
  const closeCoordinator=()=>{setCoordinatorForm(null);void load()};
  const closeRfid=()=>{setRfidForm(null);void load()};
  const closeRoute=()=>{setRouteForm(null);void load()};
  const closeBus=()=>{setBusForm(false);void load()};
  const pageHead=(title,subtitle,action)=><div className="schoolPortalPageHead"><div><h1>{title}</h1><p>{subtitle}</p></div>{action&&<div className="schoolPortalPageActions">{action}</div>}</div>;
  const tableEmpty=text=><Empty text={text}/>;
  const requestSchoolDelete=(kind,row)=>{
    if(kind==='geofence'){
      const isBranch=branches.some(branch=>String(branch.id)===String(row.metadata?.schoolBranchId));
      const isChild=children.some(child=>String(child.id)===String(row.metadata?.schoolChildId));
      const hasRoutes=routes.some(route=>String(route.schoolGeofenceId)===String(row.id)||(route.stopGeofenceIds||[]).some(id=>String(id)===String(row.id)));
      if(isBranch||isChild||hasRoutes){toast('Remove this location from its branch, child, or route before deleting the geofence.');return}
    }
    if(kind==='branch'){
      const branchGeo=geofences.find(geo=>String(geo.id)===String(row.geofenceId)||String(geo.metadata?.schoolBranchId)===String(row.id));
      const hasChildren=children.some(child=>String(child.branchId)===String(row.id)||branchKey(child.branchName||child.schoolName)===branchKey(row.name));
      const hasRoutes=!!branchGeo&&routes.some(route=>String(route.schoolGeofenceId)===String(branchGeo.id)||(route.stopGeofenceIds||[]).some(id=>String(id)===String(branchGeo.id)));
      if(hasChildren||hasRoutes){toast('Move the branch’s children and routes before deleting this branch.');return}
    }
    if(kind==='rfid'&&row.assignedChild){toast('Unassign this RFID card from the child before deleting it.');return}
    if(kind==='driver'&&String(row.id).startsWith('vehicle-')){toast('This driver is configured on the fleet vehicle. Edit it from the vehicle page.');return}
    setDeleteCandidate({kind,row});
  };
  const rowDelete=(kind,row)=><div className="schoolPortalRowActions">{kind==='parent'&&<button type="button" className="schoolPortalRowButton" onClick={()=>setParentForm({...row})}><Edit3/>Edit</button>}<button type="button" className="schoolPortalRowButton schoolPortalRowDelete" aria-label={`Delete ${row.name||row.tagNumber||row.childName||'record'}`} onClick={()=>requestSchoolDelete(kind,row)}><Trash2/>Delete</button></div>;
  const confirmSchoolDelete=async()=>{
    if(!deleteCandidate||deleting)return;
    const {kind,row}=deleteCandidate,recordId=String(row.id),serverRecordId=String(row.serverId||row.id),recordIds=new Set([recordId,serverRecordId]),numericId=/^\d+$/.test(serverRecordId);
    setDeleting(true);
    try{
      if(kind==='child'&&numericId)await api.deleteSchoolChild(serverRecordId,company.id);
      if(kind==='parent'&&numericId)await api.deleteSchoolParent(serverRecordId,company.id);
      if(kind==='attendance'&&numericId)await api.deleteSchoolScan(serverRecordId,company.id);
      let next=loadStore();
      const removeOwned=key=>(next[key]||[]).filter(item=>!(String(item.companyId)===String(company.id)&&(recordIds.has(String(item.id))||recordIds.has(String(item.serverId)))));
      if(kind==='child'){
        next.schoolChildren=removeOwned('schoolChildren');
        next.schoolParents=(next.schoolParents||[]).map(parent=>String(parent.companyId)===String(company.id)?{...parent,childIds:(parent.childIds||[]).filter(id=>!recordIds.has(String(id))),children:(parent.children||[]).filter(child=>!recordIds.has(String(child.childId)))}:parent);
        setChildren(current=>current.filter(item=>!recordIds.has(String(item.id))&&!recordIds.has(String(item.serverId))));
        setParents(current=>current.map(parent=>String(parent.companyId)===String(company.id)?{...parent,childIds:(parent.childIds||[]).filter(id=>!recordIds.has(String(id))),children:(parent.children||[]).filter(child=>!recordIds.has(String(child.childId)))}:parent));
      }else if(kind==='parent'){
        next.schoolParents=removeOwned('schoolParents');
        setParents(current=>current.filter(item=>!recordIds.has(String(item.id))&&!recordIds.has(String(item.serverId))));
      }else if(kind==='attendance'){
        next.schoolScans=removeOwned('schoolScans');
        setScans(current=>current.filter(item=>!recordIds.has(String(item.id))&&!recordIds.has(String(item.serverId))));
      }else if(kind==='branch'){
        next.schoolBranches=removeOwned('schoolBranches');
        next.localGeofences=(next.localGeofences||[]).filter(geo=>!(String(geo.companyId)===String(company.id)&&String(geo.metadata?.schoolBranchId)===recordId));
      }else if(kind==='geofence')next.localGeofences=removeOwned('localGeofences');
      else if(kind==='rfid')next.schoolRfidCards=removeOwned('schoolRfidCards');
      else if(kind==='route')next.schoolRoutes=removeOwned('schoolRoutes');
      else if(kind==='attender')next.schoolAttenders=removeOwned('schoolAttenders');
      else if(kind==='driver')next.drivers=removeOwned('drivers');
      else if(kind==='coordinator')next.schoolCoordinators=removeOwned('schoolCoordinators');
      await setStore(next);
      setDeleteCandidate(null);
      toast(`${deleteCandidate.kind==='attendance'?'Attendance record':deleteCandidate.kind[0].toUpperCase()+deleteCandidate.kind.slice(1)} deleted.`);
    }catch(error){toast(error?.message||'This record could not be deleted. Refresh the page and try again.');}
    finally{setDeleting(false);}
  };
  const [summarySelection,setSummarySelection]=useState(null);
  const rfidCards=[...storedRfidCards,...legacyRfidCards];
  const rfidRows=rfidCards.map(card=>{const tag=normalizeRfidTag(card.tagNumber||card.rfidIdentifier),assignedChild=children.find(child=>normalizeRfidTag(child.rfidIdentifier)===tag),lastScan=scans.filter(scan=>(assignedChild&&(String(scan.childId)===String(assignedChild.id)||String(scan.childName||'')===String(assignedChild.name)))||normalizeRfidTag(scan.rfidIdentifier||scan.rfidUid)===tag).sort((a,b)=>new Date(b.scannedAt||0)-new Date(a.scannedAt||0))[0];return {...card,tagNumber:card.tagNumber||card.rfidIdentifier,assignedChild,busName:assignedChild?.vehicleName||vehicles.find(vehicle=>String(vehicle.id)===String(assignedChild?.vehicleId))?.name||'Not assigned',lastScan}});
  const coordinatorRows=coordinators;
  const summaryCards=[{key:'buses',label:'Total buses',value:vehicles.length,icon:PackageCheck,page:'buses',description:'Configured school vehicles'},{key:'children',label:'Total children',value:children.length,icon:Users,page:'children',description:'Registered students'},{key:'schools',label:'School branches',value:branches.length,icon:ShieldCheck,page:'branches',description:'Campuses under this school'},{key:'parents',label:'Total parents',value:parents.length,icon:UserRound,page:'parents',description:'Parent accounts'},{key:'attenders',label:'Bus attenders',value:attenders.length,icon:CheckCircle2,page:'attenders',description:'Bus supervision staff'},{key:'rfid',label:'RFID cards',value:rfidRows.length,icon:Radio,page:'rfid',description:'Registered RFID inventory'},{key:'coordinators',label:'Coordinators',value:coordinatorRows.length,icon:UserCog,page:'coordinators',description:'Coordinator accounts'}];
  const summaryRows=key=>key==='buses'?vehicles.map(vehicle=>({id:vehicle.id,title:vehicle.name,subtitle:vehicle.plate||`Vehicle ID ${vehicle.id}`,meta:`${childCountForBus(vehicle.id)} children`,page:'buses'})):key==='children'?children.map(child=>({id:child.id,title:child.name,subtitle:child.vehicleName||'Bus not assigned',meta:child.rfidIdentifier||'No RFID card',page:'children'})):key==='schools'?branches.map(branch=>({id:branch.id,title:branch.name,subtitle:branch.location?.label||branch.address||branch.code||'School branch',meta:`${children.filter(child=>String(child.branchId)===String(branch.id)||branchKey(child.branchName||child.schoolName)===branchKey(branch.name)).length} children`,page:'branches'})):key==='parents'?parents.map(row=>({id:row.id,title:row.name,subtitle:row.email,meta:`${(row.childIds||[]).length} children`,page:'parents'})):key==='attenders'?attenders.map(row=>({id:row.id,title:row.name,subtitle:row.vehicleName||'Bus not assigned',meta:row.status||'Active',page:'attenders'})):key==='coordinators'?coordinatorRows.map(row=>({id:row.id,title:row.name||row.email,subtitle:row.schoolName||row.email||'Coordinator',meta:`${(row.assignedVehicleIds||[]).length} buses`,page:'coordinators'})):key==='rfid'?rfidRows.map(card=>({id:card.id,title:card.tagNumber,subtitle:card.personnelNumber||'No personnel number',meta:card.assignedChild?.name||'Available',page:'rfid'})):[];
  const selectedSummaryCard=summaryCards.find(card=>card.key===summarySelection);
  const selectedSummaryRows=summarySelection?summaryRows(summarySelection):[];
  const childCsvColumns=[{key:'name',label:'Child name',example:'Sara Ahmed'},{key:'grade',label:'Grade',example:'Grade 5'},{key:'className',label:'Class',example:'5-A'},{key:'rfidIdentifier',label:'RFID card',example:'RFID-1001'},{key:'vehicleName',label:'Bus name',example:'Bus 10'},{key:'branchName',label:'School branch',example:'Lebanese School · Al Rayyan'},{key:'schoolName',label:'School location',example:'Al Masar School'},{key:'schoolLatitude',label:'School latitude',value:row=>row.schoolLocation?.lat??row.metadata?.schoolLocation?.lat??'',example:'25.2854'},{key:'schoolLongitude',label:'School longitude',value:row=>row.schoolLocation?.lng??row.metadata?.schoolLocation?.lng??'',example:'51.5310'},{key:'homeStop',label:'Parent home location',example:'Bin Mahmoud'},{key:'homeLatitude',label:'Home latitude',value:row=>row.homeLocation?.lat??row.metadata?.homeLocation?.lat??'',example:'25.2860'},{key:'homeLongitude',label:'Home longitude',value:row=>row.homeLocation?.lng??row.metadata?.homeLocation?.lng??'',example:'51.5320'}];
  const driverCsvColumns=[{key:'name',label:'Driver name',example:'Ahmed Ali'},{key:'employeeId',label:'Driver ID',example:'QID-1001'},{key:'mobile',label:'Mobile',example:'+974 5000 0000'},{key:'email',label:'Email',example:'driver@example.com'},{key:'status',label:'Status',example:'Active'},{key:'assignedVehicleId',label:'Bus ID',example:'16'}];
  const parentCsvColumns=[{key:'name',label:'Parent name',example:'Mohammed Ahmed'},{key:'email',label:'Email',example:'parent@example.com'},{key:'childIds',label:'Child IDs',example:''},{key:'notificationsEnabled',label:'Notifications enabled',example:'true'}];
  const attenderCsvColumns=[{key:'name',label:'Attender name',example:'Ahmed Ali'},{key:'employeeId',label:'Attender ID',example:'ATT-1001'},{key:'mobile',label:'Mobile',example:'+974 5000 0000'},{key:'assignedVehicleId',label:'Bus ID',example:'16'},{key:'assignedRoute',label:'Route',example:'Morning route'},{key:'status',label:'Status',example:'Active'}];
  const attendanceCsvColumns=[{key:'childName',label:'Child name',example:'Sara Ahmed'},{key:'vehicleName',label:'Bus name',example:'Bus 10'},{key:'eventType',label:'Event',example:'boarded'},{key:'scannedAt',label:'Date and time',example:new Date().toISOString()},{key:'verificationMethod',label:'Verification method',example:'RFID'}];
  const coordinatorCsvColumns=[{key:'name',label:'Coordinator name',example:'Mariam Hassan'},{key:'coordinatorId',label:'Coordinator ID',example:'CO-1001'},{key:'email',label:'Email',example:'coordinator@example.com'},{key:'mobile',label:'Mobile',example:'+974 5000 0000'},{key:'schoolName',label:'School',example:'Al Masar School'},{key:'assignedVehicleIds',label:'Bus IDs',example:'16;17'},{key:'status',label:'Status',example:'Active'}];
  const rfidCsvColumns=[{key:'tagNumber',label:'RFID tag number',example:'04A1B2C3'},{key:'personnelNumber',label:'RFID personnel number',example:'STU-1001'},{key:'status',label:'Status',example:'Active'}];
  const routeCsvColumns=[{key:'name',label:'Route name',example:'Morning route'},{key:'vehicleId',label:'Bus ID',example:'16'},{key:'schoolGeofenceId',label:'School geofence ID',example:'1'},{key:'stopGeofenceIds',label:'Home geofence IDs (separate with |)',example:'2|3'},{key:'active',label:'Active',example:'true'}];
  const branchCsvColumns=[{key:'name',label:'Branch name',example:'Lebanese School · Al Rayyan'},{key:'code',label:'Branch code',example:'BR-01'},{key:'address',label:'Address / landmark',example:'Al Rayyan, Doha'},{key:'latitude',label:'Latitude',value:row=>row.location?.lat??'',example:'25.2854'},{key:'longitude',label:'Longitude',value:row=>row.location?.lng??'',example:'51.5310'},{key:'status',label:'Status',example:'Active'}];
  const busCsvColumns=[{key:'vehicleId',label:'Vehicle ID',example:'16'}];
  const routes=(store.schoolRoutes||[]).filter(row=>String(row.companyId)===String(company.id));
  const importRows=(collection,rows,mapper)=>{const valid=rows.filter(row=>Object.values(normalizeImported(row)).some(value=>String(value||'').trim()));if(!valid.length)throw Error('No data rows were found in the CSV.');const mapped=valid.map((row,index)=>{try{const record=mapper(row),identity=record?.name||record?.readerId||record?.childName||record?.attenderName||record?.routeName;if(!String(identity||'').trim())throw Error('A required name or ID is missing.');return record}catch(error){throw Error(`Row ${index+2}: ${error.message}`)}});return setStore({...store,[collection]:[...(store[collection]||[]),...mapped]});};
  const importSchoolBuses=async rows=>{const vehiclesToLink=rows.map((row,index)=>{const value=normalizeImported(row),vehicleId=String(value.vehicleid||value.busid||'').trim(),vehicle=vehicles.find(item=>String(item.id)===vehicleId);if(!vehicle)throw Error(`Row ${index+2}: Vehicle ID ${vehicleId||'(blank)'} is not in the registered fleet.`);return vehicle});const next=[...(store.schoolBuses||[])];for(const vehicle of vehiclesToLink){const index=next.findIndex(row=>String(row.companyId)===String(company.id)&&String(row.vehicleId)===String(vehicle.id)),previous=index>=0?next[index]:{},record={...previous,id:previous.id||`school-bus-${vehicle.id}`,companyId:Number(company.id),vehicleId:Number(vehicle.id),vehicleName:vehicle.name,plateNumber:vehicle.plate||vehicle.plateNumber||'',childCount:children.filter(child=>String(child.vehicleId)===String(vehicle.id)).length,updatedAt:new Date().toISOString()};if(index>=0)next[index]=record;else next.push(record)}return setStore({...store,schoolBuses:next})};
  const importBranchRows=async rows=>{let next={...store},known=new Set(branches.map(branch=>branchKey(branch.name))),radius=Number(store.schoolSettings?.schoolGeofenceRadius)||250;for(const[index,row]of rows.entries()){const value=normalizeImported(row),name=String(value.branchname||value.name||'').trim(),key=branchKey(name);if(!name)throw Error(`Row ${index+2}: branch name is required.`);if(known.has(key))throw Error(`Row ${index+2}: branch “${name}” already exists.`);known.add(key);const address=String(value.address||value.location||value.landmark||'').trim(),lat=Number(value.latitude),lng=Number(value.longitude),hasCoords=String(value.latitude||'').trim()!==''&&String(value.longitude||'').trim()!==''&&Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180;if(!hasCoords)throw Error(`Row ${index+2}: valid latitude and longitude are required to create the branch geofence.`);const location={label:address||name,lat,lng},branchId=id(),branch={id:branchId,companyId:company.id,name,code:String(value.branchcode||value.code||'').trim(),location,address:location.label,status:String(value.status||'Active').toLowerCase()==='inactive'?'Inactive':'Active',geofenceId:null,createdAt:new Date().toISOString()};next=addRow(next,'schoolBranches',branch);const geo={companyId:company.id,name:`${name} — School`,type:'circle',lat,lng,radius,active:branch.status==='Active',entryAlert:true,exitAlert:true,vehicleIds:[],metadata:{schoolBranchId:branchId,locationType:'school-branch',source:'school-branch-import'}},saved=addRow(next,'localGeofences',geo),geofenceId=saved.localGeofences?.at(-1)?.id;next={...saved,schoolBranches:(saved.schoolBranches||[]).map(item=>String(item.id)===String(branchId)?{...item,geofenceId}:item)}}return setStore(next)};
  const importRouteRows=rows=>importRows('schoolRoutes',rows,row=>{const value=normalizeImported(row),vehicle=vehicles.find(item=>String(item.id)===String(value.busid||value.vehicleid)||item.name.toLowerCase()===String(value.busname||'').toLowerCase()),schoolGeo=geofences.find(item=>String(item.id)===String(value.schoolgeofenceid)||item.name.toLowerCase()===String(value.schoolgeofence||'').toLowerCase()),stopGeofenceIds=String(value.stopgeofenceids||'').split(/[|;]/).map(item=>item.trim()).filter(Boolean).map(item=>geofences.find(geo=>String(geo.id)===item||geo.name.toLowerCase()===item.toLowerCase())?.id).filter(Boolean);if(!vehicle||!schoolGeo||!stopGeofenceIds.length)throw Error('Each route needs a valid bus, school geofence, and at least one home geofence.');return{id:id(),companyId:company.id,name:value.routename||value.name||'School route',vehicleId:vehicle.id,schoolGeofenceId:schoolGeo.id,stopGeofenceIds,active:String(value.active||'true').toLowerCase()!=='false',createdAt:new Date().toISOString()}});
  const importChildrenRows=async rows=>{const mapped=rows.map((row,index)=>{const value=normalizeImported(row),vehicle=vehicles.find(item=>String(item.name).toLowerCase()===String(value.busname||'').toLowerCase()||String(item.id)===String(value.busid||'')),name=(value.childname||value.name||'').trim();if(!name)throw Error(`Row ${index+2}: every child row needs a child name.`);const branchLabel=String(value.branchname||value.schoolbranch||value.branch||value.schoolname||'').trim(),branch=branches.find(item=>branchKey(item.name)===branchKey(branchLabel)||branchKey(item.code)===branchKey(branchLabel)||String(item.id)===branchLabel);if(branches.length&&!branch)throw Error(`Row ${index+2}: choose a valid school branch in the Branch name column.`);const schoolLabel=(branch?.location?.label||value.schoollocation||value.schoolname||'').trim(),homeLabel=(value.parenthomelocation||value.homelocation||value.homestop||'').trim(),location=(label,lat,lng)=>{const hasCoordinates=String(lat??'').trim()!==''&&String(lng??'').trim()!=='';const latitude=hasCoordinates?Number(lat):NaN,longitude=hasCoordinates?Number(lng):NaN;if(Number.isFinite(latitude)&&Number.isFinite(longitude)&&Math.abs(latitude)<=90&&Math.abs(longitude)<=180)return{label:label||`${latitude},${longitude}`,lat:latitude,lng:longitude};return schoolLocationPoint(label)||{label}};const schoolLocation=branch?.location||location(schoolLabel,value.schoollatitude,value.schoollongitude),homeLocation=location(homeLabel,value.homelatitude,value.homelongitude);return{id:id(),companyId:company.id,name,grade:value.grade||'',className:value.class||value.classname||'',branchId:branch?.id||null,branchName:branch?.name||'',rfidIdentifier:value.rfidcard||value.rfidtagnumber||value.rfididentifier||'',vehicleId:vehicle?.id||null,vehicleName:vehicle?.name||value.busname||'',schoolName:branch?.name||schoolLocation?.label||schoolLabel,homeStop:homeLocation?.label||homeLabel,metadata:{schoolBranchId:branch?.id||null,schoolLocation,homeLocation},createdAt:new Date().toISOString()}});const assignedUids=new Set(children.map(child=>normalizeRfidTag(child.rfidIdentifier)).filter(Boolean));for(const [index,row] of mapped.entries()){const uid=normalizeRfidTag(row.rfidIdentifier);if(!uid)continue;const card=rfidCards.find(item=>normalizeRfidTag(item.tagNumber||item.rfidIdentifier)===uid);if(!card)throw Error('Row '+(index+2)+': RFID card '+row.rfidIdentifier+' is not registered in RFID Management.');if(card.status!=='Active')throw Error('Row '+(index+2)+': RFID card '+row.rfidIdentifier+' is inactive.');if(assignedUids.has(uid))throw Error('Row '+(index+2)+': RFID card '+row.rfidIdentifier+' is already assigned.');assignedUids.add(uid);row.rfidIdentifier=card.tagNumber||card.rfidIdentifier;row.metadata={...row.metadata,rfidStatus:card.status,rfidPersonnelNumber:card.personnelNumber||''}}let syncFailed=false;for(const row of mapped){try{const remote=await api.createSchoolChild({companyId:company.id,name:row.name,grade:row.grade,className:row.className,rfidIdentifier:row.rfidIdentifier,metadata:row.metadata});if(remote?.id){row.serverId=Number(remote.id);if(row.vehicleId)await api.assignSchoolBus(remote.id,{companyId:company.id,vehicleId:Number(row.vehicleId),schoolName:row.schoolName,homeStop:row.homeStop})}}catch{syncFailed=true}}let next={...store,schoolChildren:[...(store.schoolChildren||[]),...mapped]};const saveLocation=(child,kind,point,radius)=>{if(!point||point.lat===undefined||point.lng===undefined||child.branchId&&kind==='school')return;const existing=(next.localGeofences||[]).find(geo=>String(geo.companyId)===String(company.id)&&String(geo.metadata?.schoolChildId)===String(child.id)&&geo.metadata?.locationType===kind),geo={companyId:company.id,name:point.label||`${child.name} ${kind==='school'?'School':'Home'}`,type:'circle',lat:point.lat,lng:point.lng,radius,active:true,entryAlert:true,exitAlert:true,vehicleIds:child.vehicleId?[Number(child.vehicleId)]:[],metadata:{...(existing?.metadata||{}),schoolChildId:child.id,locationType:kind,source:'school-child-import'}};next=existing?updateRow(next,'localGeofences',existing.id,geo):addRow(next,'localGeofences',geo)};mapped.forEach(child=>{saveLocation(child,'school',child.metadata.schoolLocation,250);saveLocation(child,'home',child.metadata.homeLocation,100)});if(!await setStore(next))return false;if(syncFailed)toast('Children imported and saved on this PC. Some records still need server sync.');return true};
  const normalizeImported=row=>{const out={};Object.entries(row).forEach(([key,value])=>{const normalized=key.replace(/\s+/g,'').toLowerCase();out[normalized]=String(value||'').trim()});return out};
  const importRfidRows=async rows=>{const cards=[...(store.schoolRfidCards||[])],known=new Set(cards.filter(card=>String(card.companyId)===String(company.id)).map(card=>normalizeRfidTag(card.tagNumber||card.rfidIdentifier)));for(const child of children){const tag=normalizeRfidTag(child.rfidIdentifier);if(tag)known.add(tag)}const additions=[];for(const [index,row] of rows.entries()){const value=normalizeImported(row),tagNumber=normalizeRfidTag(value.rfidtagnumber||value.tagnumber||value.rfiduid||value.rfididentifier||''),personnelNumber=String(value.rfidpersonnelnumber||value.personnelnumber||value.personnelid||'').trim(),normalized=tagNumber;if(!normalized)throw Error(`Row ${index+2}: RFID tag number is required.`);if(!personnelNumber)throw Error(`Row ${index+2}: RFID personnel number is required.`);if(known.has(normalized))throw Error(`Row ${index+2}: RFID tag ${tagNumber} already exists.`);known.add(normalized);additions.push({id:id(),companyId:company.id,tagNumber,personnelNumber,status:['inactive','disabled','lost'].includes(String(value.status||'Active').toLowerCase())?'Inactive':'Active',createdAt:new Date().toISOString()})}return setStore({...store,schoolRfidCards:[...cards,...additions]})};
  let content;
  if(page==='dashboard')content=<section className="schoolPortalPage schoolPortalDashboard">{pageHead('Dashboard','A complete view of buses, children, schools, attendance, RFID cards, and coordinators.',<button className="primary" onClick={()=>setPage('children')}><Plus/>Add child</button>)}<div className="schoolPortalStats">{summaryCards.map(card=>{const Icon=card.icon;return <button type="button" className={`schoolPortalStatCard ${summarySelection===card.key?'selected':''}`} key={card.key} onClick={()=>setSummarySelection(card.key)}><span><Icon/></span><div><small>{card.label}</small><SchoolPortalCount value={card.value}/><em>{card.description}</em></div><ChevronRight/></button>})}</div><div className="schoolPortalGrid"><section className="schoolPortalCard"><header><div><h2>Recent boarding activity</h2><p>Latest RFID entry and exit records.</p></div><button onClick={()=>setPage('buses')}>View buses</button></header>{scans.length?<div className="schoolPortalActivity">{scans.slice(0,6).map(row=><div key={row.id}><span className="schoolPortalActivityIcon"><Check/></span><div><b>{row.childName||'Child'}</b><small>{row.vehicleName||'Bus'} · {row.eventType||'Scan'}</small></div><time>{row.scannedAt?fmtDateTime(row.scannedAt):'—'}</time></div>)}</div>:tableEmpty('No boarding events yet.')}</section><section className="schoolPortalCard"><header><div><h2>Bus overview</h2><p>Configured buses and assigned children.</p></div><button onClick={()=>setPage('buses')}>Open buses</button></header>{vehicles.length?<div className="schoolPortalBusList">{vehicles.slice(0,6).map(vehicle=><div key={vehicle.id}><span className="schoolPortalBusIcon"><PackageCheck/></span><div><b>{vehicle.name}</b><small>{vehicle.plate||`Vehicle ID ${vehicle.id}`}</small></div><strong>{childCountForBus(vehicle.id)} children</strong></div>)}</div>:tableEmpty('No buses are configured yet.')}</section></div></section>;
  else if(page==='children')content=<section className="schoolPortalPage">{pageHead('Children','Manage each child’s bus, RFID card, branch, and home stop.',<><select aria-label="Filter children by branch" value={selectedChildBranch} onChange={event=>setSelectedChildBranch(event.target.value)}><option value="">All branches</option>{branches.map(branch=><option key={branch.id} value={branch.id}>{branch.name}</option>)}</select><SchoolCsvActions entity="children" rows={children} columns={childCsvColumns} toast={toast} onImport={importChildrenRows}/><button className="primary" onClick={()=>setChildForm({})}><Plus/>Add child</button></>)}<section className="schoolPortalCard schoolPortalTableCard">{visibleChildren.length?<div className="tableWrap"><table><thead><tr><th>Child</th><th>RFID</th><th>Bus</th><th>School branch / home</th><th>Action</th></tr></thead><tbody>{visibleChildren.map(row=><tr key={row.id}><td><b>{row.name}</b><small>{row.grade||row.className||'—'}</small></td><td>{row.rfidIdentifier||'—'}</td><td>{row.vehicleName||'Not assigned'}</td><td>{row.branchName||row.schoolName||'—'}<small>{row.homeStop||'No home stop'}</small></td><td><div className="schoolPortalRowActions"><button className="schoolPortalRowButton" onClick={()=>setChildForm({...row})}><Edit3/>Edit</button>{rowDelete('child',row)}</div></td></tr>)}</tbody></table></div>:tableEmpty(selectedChildBranch?'No children are assigned to this branch yet.':'No children have been added yet.')}</section></section>;

  else if(page==='branches')content=<section className="schoolPortalPage">{pageHead('Schools & Branches','Manage multiple campuses under this school login. Each branch has its own location and school geofence.',<><SchoolCsvActions entity="school-branches" rows={branches} columns={branchCsvColumns} toast={toast} onImport={importBranchRows}/><button className="primary" onClick={()=>setBranchForm({})}><Plus/>Add branch</button></>)}<section className="schoolPortalCard schoolPortalTableCard">{branches.length?<div className="tableWrap"><table><thead><tr><th>Branch</th><th>Code</th><th>Location</th><th>Children</th><th>Assigned buses</th><th>School geofence</th><th>Status</th><th>Actions</th></tr></thead><tbody>{branches.map(branch=>{const branchChildren=children.filter(child=>String(child.branchId)===String(branch.id)||branchKey(child.branchName||child.schoolName)===branchKey(branch.name)),branchGeo=geofences.find(geo=>String(geo.id)===String(branch.geofenceId)||String(geo.metadata?.schoolBranchId)===String(branch.id)),busNames=[...new Set([...branchChildren.map(child=>child.vehicleName||vehicles.find(vehicle=>String(vehicle.id)===String(child.vehicleId))?.name),...routes.filter(route=>String(route.schoolGeofenceId)===String(branchGeo?.id)).map(route=>vehicles.find(vehicle=>String(vehicle.id)===String(route.vehicleId))?.name)].filter(Boolean))];return <tr key={branch.id}><td><b>{branch.name}</b></td><td>{branch.code||'—'}</td><td>{branch.location?.label||branch.address||'Location not set'}</td><td>{branchChildren.length}</td><td>{busNames.join(', ')||'No buses assigned'}</td><td>{branchGeo?<Pill type={branchGeo.active===false?'warn':'ok'}>{branchGeo.active===false?'Inactive':'Ready'}</Pill>:'Not set'}</td><td><Pill type={branch.status==='Inactive'?'warn':'ok'}>{branch.status||'Active'}</Pill></td><td><div className="schoolPortalRowActions"><button className="schoolPortalRowButton" onClick={()=>{setSelectedChildBranch(String(branch.id));setPage('children')}}>Children</button><button className="schoolPortalRowButton" onClick={()=>setBranchForm({...branch})}><Edit3/>Edit</button>{rowDelete('branch',branch)}</div></td></tr>})}</tbody></table></div>:tableEmpty('No school branches have been added yet. Add one campus at a time or import your branch list from a CSV template.')}</section></section>;

  else if(page==='rfid')content=<section className="schoolPortalPage schoolPortalRfidPage">{pageHead('RFID Management','Register card numbers and personnel IDs, then assign available cards to children.',<><SchoolCsvActions entity="rfid-cards" rows={rfidRows} columns={rfidCsvColumns} toast={toast} onImport={importRfidRows}/><button className="primary" onClick={()=>setRfidForm({})}><Plus/>Add RFID card</button></>)}<section className="schoolPortalCard schoolPortalTableCard">{rfidRows.length?<div className="tableWrap"><table><thead><tr><th>RFID tag number</th><th>RFID personnel number</th><th>Assigned child</th><th>Bus</th><th>Status</th><th>Last scan</th><th>Action</th></tr></thead><tbody>{rfidRows.map(card=><tr key={card.id}><td><b>{card.tagNumber}</b></td><td>{card.personnelNumber||'—'}</td><td>{card.assignedChild?.name||'Available'}</td><td>{card.busName}</td><td><Pill type={card.status==='Active'?'ok':'warn'}>{card.status||'Active'}</Pill></td><td>{card.lastScan?.scannedAt?fmtDateTime(card.lastScan.scannedAt):'No scan yet'}</td><td><div className="schoolPortalRowActions"><button className="schoolPortalRowButton" onClick={()=>setRfidForm({...card})}><Edit3/>Edit</button>{rowDelete('rfid',card)}</div></td></tr>)}</tbody></table></div>:tableEmpty('No RFID cards have been registered yet. Add or import cards here, then assign one from a child profile.')}</section></section>;  else if(page==='routes')content=<section className="schoolPortalPage">{pageHead('Routes & Stops','Connect a school boundary and assigned home stops to each bus route.',<><SchoolCsvActions entity="routes" rows={routes} columns={routeCsvColumns} toast={toast} onImport={importRouteRows}/><button onClick={()=>setGeoOpen(true)}><MapPin/>Manage geofences</button><button className="primary" onClick={()=>setRouteForm({})} disabled={!vehicles.length||!geofences.length}><Plus/>Add route</button></>)}{!geofences.length&&<div className="schoolPortalFormNote"><MapPin/> Add school and home geofences before creating a route.</div>}<section className="schoolPortalCard schoolPortalTableCard">{routes.length?<div className="tableWrap"><table><thead><tr><th>Route</th><th>Bus</th><th>School</th><th>Home stops</th><th>Status</th><th>Action</th></tr></thead><tbody>{routes.map(route=><tr key={route.id}><td><b>{route.name}</b></td><td>{vehicles.find(vehicle=>String(vehicle.id)===String(route.vehicleId))?.name||'—'}</td><td>{geofences.find(geo=>String(geo.id)===String(route.schoolGeofenceId))?.name||'—'}</td><td>{(route.stopGeofenceIds||[]).map(id=>geofences.find(geo=>String(geo.id)===String(id))?.name).filter(Boolean).join(', ')||'—'}</td><td><Pill type={route.active===false?'warn':'ok'}>{route.active===false?'Inactive':'Active'}</Pill></td><td><div className="schoolPortalRowActions"><button className="schoolPortalRowButton" onClick={()=>setRouteForm({...route})}><Edit3/>Edit</button>{rowDelete('route',route)}</div></td></tr>)}</tbody></table></div>:tableEmpty('No routes have been set up yet.')}</section></section>;
  else if(page==='map')content=<SchoolBusMapPage company={company} vehicles={vehicles} children={children} drivers={driverRows} attenders={attenders} coordinators={coordinators} scans={scans} store={store} setPage={setPage} loading={busy||fleetLoading}/>;
  else if(page==='buses')content=<SchoolBusesPage company={company} vehicles={vehicles} children={children} drivers={driverRows} attenders={attenders} scans={scans} scanSync={scanSync} store={store} setStore={setStore} setPage={setPage} toast={toast} loading={busy||fleetLoading} csvActions={<SchoolCsvActions entity="buses" rows={vehicles} columns={busCsvColumns} toast={toast} onImport={importSchoolBuses} showExport={false}/>}/>;
  else if(page==='attenders')content=<section className="schoolPortalPage">{pageHead('Attenders','Manage the adults assigned to supervise children on each bus.',<><SchoolCsvActions entity="attenders" rows={attenders} columns={attenderCsvColumns} toast={toast} onImport={rows=>importRows('schoolAttenders',rows,row=>{const value=normalizeImported(row),vehicle=vehicles.find(item=>String(item.id)===String(value.assignedvehicleid||value.busid));return{id:id(),companyId:company.id,name:value.attendername||value.name,employeeId:value.attenderid||value.employeeid||'',mobile:value.mobile||'',assignedVehicleId:vehicle?.id||value.assignedvehicleid||value.busid||'',vehicleName:vehicle?.name||'',assignedRoute:value.route||value.assignedroute||'',status:value.status||'Active',createdAt:new Date().toISOString()}})}/><button className="primary" onClick={()=>setAttenderForm({})}><Plus/>Add attender</button></>)}<section className="schoolPortalCard schoolPortalTableCard">{attenders.length?<div className="tableWrap"><table><thead><tr><th>Attender</th><th>Mobile</th><th>Bus</th><th>Route</th><th>Status</th><th>Action</th></tr></thead><tbody>{attenders.map(row=><tr key={row.id}><td><b>{row.name}</b><small>{row.employeeId||row.attenderId||'Bus attender'}</small></td><td>{row.mobile||'—'}</td><td>{row.vehicleName||vehicles.find(vehicle=>String(vehicle.id)===String(row.assignedVehicleId))?.name||'Not assigned'}</td><td>{row.assignedRoute||'—'}</td><td><Pill type={row.status==='Inactive'?'warn':'ok'}>{row.status||'Active'}</Pill></td><td><div className="schoolPortalRowActions"><button className="schoolPortalRowButton" onClick={()=>setAttenderForm({...row})}><Edit3/>Edit</button>{rowDelete('attender',row)}</div></td></tr>)}</tbody></table></div>:tableEmpty('No bus attenders have been added yet.')}</section></section>;
  else if(page==='drivers')content=<section className="schoolPortalPage">{pageHead('Drivers','Driver contact details linked to assigned school buses.',<><SchoolCsvActions entity="drivers" rows={driverRows} columns={driverCsvColumns} toast={toast} onImport={rows=>importRows('drivers',rows,row=>{const value=normalizeImported(row);return{id:id(),companyId:company.id,name:value.drivername||value.name,employeeId:value.driverid||value.employeeid||'',mobile:value.mobile||'',email:value.email||'',status:value.status||'Active',assignedVehicleId:value.busid||value.assignedvehicleid||'',createdAt:new Date().toISOString()}})}/><button className="primary" onClick={()=>setDriverForm({})}><Plus/>Add driver</button></>)}<section className="schoolPortalCard schoolPortalTableCard">{driverRows.length?<div className="tableWrap"><table><thead><tr><th>Driver</th><th>Mobile</th><th>Assigned bus</th><th>Status</th><th>Action</th></tr></thead><tbody>{driverRows.map(row=><tr key={row.id}><td><b>{row.name||'—'}</b><small>{row.qid||row.qatarId||row.employeeId||'Driver'}</small></td><td>{row.mobile||row.phone||'—'}</td><td>{row.vehicleName||vehicles.find(v=>String(v.id)===String(row.assignedVehicleId))?.name||'Not assigned'}</td><td><Pill type={row.status==='Inactive'?'warn':'ok'}>{row.status||'Available'}</Pill></td><td><div className="schoolPortalRowActions"><button className="schoolPortalRowButton" onClick={()=>setDriverForm({...row})}><Edit3/>Edit</button>{rowDelete('driver',row)}</div></td></tr>)}</tbody></table></div>:tableEmpty('No drivers have been added yet.')}</section></section>;
  else if(page==='parents')content=<section className="schoolPortalPage">{pageHead('Parents','Parent accounts and notification preferences.',<><SchoolCsvActions entity="parents" rows={parents} columns={parentCsvColumns} toast={toast} onImport={rows=>importRows('schoolParents',rows,row=>{const value=normalizeImported(row),requested=String(value.childids||'').split(/[|;]/).map(item=>item.trim()).filter(Boolean),childIds=children.filter(child=>requested.includes(String(child.id))||requested.some(item=>item.toLowerCase()===String(child.name).toLowerCase())).map(child=>child.id);return{id:id(),companyId:company.id,name:value.parentname||value.name,email:value.email||'',childIds,status:'active',children:children.filter(child=>childIds.includes(child.id)).map(child=>({childId:child.id,childName:child.name,vehicleName:child.vehicleName||''})),passwordSet:false,notificationPreferences:{enabled:String(value.notificationsenabled||'true').toLowerCase()!=='false',boarding:true,dropoff:true},createdAt:new Date().toISOString()}})}/><button className="primary" onClick={()=>setParentForm(true)}><Plus/>Add parent</button></>)}<section className="schoolPortalCard schoolPortalTableCard">{parents.length?<div className="tableWrap"><table><thead><tr><th>Parent</th><th>Email</th><th>Children</th><th>Account</th><th>Notifications</th><th>Action</th></tr></thead><tbody>{parents.map(row=><tr key={row.id}><td><b>{row.name}</b></td><td>{row.email}</td><td>{(row.children||[]).map(child=>child.childName).join(', ')||children.filter(child=>(row.childIds||[]).includes(child.id)).map(child=>child.name).join(', ')||'—'}</td><td><Pill type={row.passwordSet===false?'warn':'ok'}>{row.passwordSet===false?'Login setup required':row.status||'Active'}</Pill></td><td><Pill type={row.notificationPreferences?.enabled===false?'warn':'ok'}>{row.notificationPreferences?.enabled===false?'Off':'On'}</Pill></td><td>{rowDelete('parent',row)}</td></tr>)}</tbody></table></div>:tableEmpty('No parent accounts have been created yet.')}</section></section>;
  else if(page==='attendance')content=<section className="schoolPortalPage">{pageHead('Attendance','Review verified RFID activity and audited manual corrections.',<><SchoolCsvActions entity="attendance" rows={scans} columns={attendanceCsvColumns} toast={toast} onImport={rows=>importRows('schoolScans',rows,row=>{const value=normalizeImported(row),child=children.find(item=>String(item.name).toLowerCase()===String(value.childname||'').toLowerCase()),vehicle=vehicles.find(item=>String(item.name).toLowerCase()===String(value.busname||'').toLowerCase()),eventType=String(value.eventtype||'').toLowerCase();if(!child)throw Error('Every attendance row must match an existing child by full name.');if(!['boarded','alighted'].includes(eventType))throw Error('Attendance Event must be boarded or alighted.');return{id:id(),companyId:company.id,childId:child.id,childName:child.name,vehicleId:vehicle?.id||child.vehicleId||null,vehicleName:vehicle?.name||child.vehicleName||'',eventType,scannedAt:value.dateandtime||value.scannedat||new Date().toISOString(),source:'csv_import',verificationMethod:value.verificationmethod||'Imported',createdAt:new Date().toISOString()}})}/><button className="primary" onClick={()=>setAttendanceForm(true)}><Plus/>Add correction</button></>)}<section className="schoolPortalCard schoolPortalTableCard">{scans.length?<div className="tableWrap"><table><thead><tr><th>Date and time</th><th>Student</th><th>Bus</th><th>Event</th><th>Verification</th><th>Details</th><th>Action</th></tr></thead><tbody>{scans.slice().sort((a,b)=>new Date(b.scannedAt||0)-new Date(a.scannedAt||0)).map(row=><tr key={row.id}><td>{row.scannedAt?fmtDateTime(row.scannedAt):'—'}</td><td><b>{row.childName||'—'}</b><small>{row.childId?'Student ID '+row.childId:'—'}</small></td><td>{row.vehicleName||'Not assigned'}</td><td><Pill type={/alight|drop|exit|off/i.test(row.eventType||'')?'warn':'ok'}>{/alight|drop|exit|off/i.test(row.eventType||'')?'Got off':'Boarded'}</Pill></td><td>{row.verificationMethod||(/rfid/i.test(row.source||'')?'RFID':row.source==='manual_correction'?'Manual correction':row.source||'Imported')}</td><td>{row.correctionReason||'—'}</td><td>{rowDelete('attendance',row)}</td></tr>)}</tbody></table></div>:tableEmpty('No attendance events have been received yet.')}</section></section>;
  else if(page==='reports')content=<SchoolReportsPage scans={scans} vehicles={vehicles} children={children}/>;
  else if(page==='settings')content=<SchoolSettingsPage store={store} setStore={setStore} toast={toast}/>;
  else if(page==='coordinators')content=<section className="schoolPortalPage">{pageHead('Coordinators','Manage school staff and assign them to one or more buses.',<><SchoolCsvActions entity="coordinators" rows={coordinators} columns={coordinatorCsvColumns} toast={toast} onImport={rows=>importRows('schoolCoordinators',rows,row=>{const value=normalizeImported(row),assignedVehicleIds=String(value.busids||value.assignedvehicleids||'').split(/[|;]/).map(item=>item.trim()).filter(Boolean).map(item=>vehicles.find(vehicle=>String(vehicle.id)===item||vehicle.name.toLowerCase()===item.toLowerCase())?.id).filter(Boolean);return{id:id(),companyId:company.id,name:value.coordinatorname||value.name,coordinatorId:value.coordinatorid||'',email:value.email||'',mobile:value.mobile||'',schoolName:value.school||value.schoolname||'',assignedVehicleIds,status:value.status||'Active',role:'Coordinator',createdAt:new Date().toISOString()}})}/><button className="primary" onClick={()=>setCoordinatorForm({})}><Plus/>Add coordinator</button></>)}<section className="schoolPortalCard schoolPortalTableCard">{coordinators.length?<div className="tableWrap"><table><thead><tr><th>Coordinator</th><th>School</th><th>Email</th><th>Mobile</th><th>Assigned buses</th><th>Status</th><th>Action</th></tr></thead><tbody>{coordinators.map(row=><tr key={row.id}><td><b>{row.name}</b><small>{row.coordinatorId||'Coordinator'}</small></td><td>{row.schoolName||'—'}</td><td>{row.email||'—'}</td><td>{row.mobile||'—'}</td><td>{(row.assignedVehicleIds||[]).map(vehicleId=>vehicles.find(vehicle=>String(vehicle.id)===String(vehicleId))?.name).filter(Boolean).join(', ')||'Not assigned'}</td><td><Pill type={row.status==='Inactive'?'warn':'ok'}>{row.status||'Active'}</Pill></td><td><div className="schoolPortalRowActions"><button className="schoolPortalRowButton" onClick={()=>setCoordinatorForm({...row})}><Edit3/>Edit</button>{rowDelete('coordinator',row)}</div></td></tr>)}</tbody></table></div>:tableEmpty('No coordinators have been added yet.')}</section></section>;
  return <div key={page} className="schoolPortalView">{content}{branchForm!==null&&<Modal title={branchForm.id?"Edit school branch":"Add school branch"} subtitle="Save a campus location and its own school geofence." onClose={()=>setBranchForm(null)} wide><SchoolBranchForm initial={branchForm} company={company} branches={branches} store={store} setStore={setStore} geofences={geofences} defaultRadius={Number(store.schoolSettings?.schoolGeofenceRadius)||250} onSaved={closeBranch} onClose={()=>setBranchForm(null)} toast={toast}/></Modal>}{childForm!==null&&<Modal title={childForm.id?'Edit child':'Add child'} subtitle="Save the child profile and assign a bus when ready." onClose={()=>setChildForm(null)} wide><SchoolChildForm initial={childForm} company={company} vehicles={vehicles} branches={branches} rfidCards={rfidRows} children={children} store={store} setStore={setStore} geofences={geofences} defaultSchoolRadius={Number(store.schoolSettings?.schoolGeofenceRadius)||250} defaultHomeRadius={Number(store.schoolSettings?.homeGeofenceRadius)||100} onSaved={closeChild} onClose={()=>setChildForm(null)} toast={toast}/></Modal>}{parentForm&&<Modal title={parentForm?.id?(parentForm.serverId||/^\d+$/.test(String(parentForm.id))?'Edit parent account':'Complete parent account'):'Add parent account'} subtitle={parentForm?.id?'Update the parent login, linked children, and notification controls.':'Create a secure parent login and choose notification controls.'} onClose={()=>setParentForm(false)} wide className="schoolParentModal"><SchoolParentForm initial={parentForm===true?{}:parentForm} company={company} children={children} store={store} setStore={setStore} onSaved={closeParent} onClose={()=>setParentForm(false)} toast={toast}/></Modal>}{driverForm!==null&&<Modal title={driverForm.id?'Edit driver':'Add driver'} subtitle="Save driver contact details and assign a school bus." onClose={()=>setDriverForm(null)} wide><SchoolDriverForm initial={driverForm} company={company} vehicles={vehicles} store={store} setStore={setStore} onSaved={closeDriver} onClose={()=>setDriverForm(null)} toast={toast}/></Modal>}{attenderForm!==null&&<Modal title={attenderForm.id?"Edit attender":"Add attender"} subtitle="Assign a bus supervisor and save their contact details." onClose={()=>setAttenderForm(null)} wide><SchoolAttenderForm initial={attenderForm} company={company} vehicles={vehicles} store={store} setStore={setStore} onSaved={closeAttender} onClose={()=>setAttenderForm(null)} toast={toast}/></Modal>}{attendanceForm&&<Modal title="Add attendance correction" subtitle="Add a verified event with a reason. This does not send a parent notification." onClose={()=>setAttendanceForm(false)} wide><SchoolAttendanceForm company={company} children={children} vehicles={vehicles} correctedBy={user?.name||user?.email} store={store} setStore={setStore} onSaved={closeAttendance} onClose={()=>setAttendanceForm(false)} toast={toast}/></Modal>}{coordinatorForm!==null&&<Modal title={coordinatorForm.id?'Edit coordinator':'Add coordinator'} subtitle="Save a school coordinator and their contact details." onClose={()=>setCoordinatorForm(null)}><SchoolCoordinatorForm initial={coordinatorForm} company={company} vehicles={vehicles} branches={branches} store={store} setStore={setStore} onSaved={closeCoordinator} onClose={()=>setCoordinatorForm(null)} toast={toast}/></Modal>}{rfidForm!==null&&<Modal title={rfidForm.id?'Edit RFID card':'Add RFID card'} subtitle="Register an RFID card and set its availability." onClose={()=>setRfidForm(null)} wide><SchoolRfidForm initial={rfidForm} cards={rfidRows} children={children} company={company} store={store} setStore={setStore} onSaved={closeRfid} onClose={()=>setRfidForm(null)} toast={toast}/></Modal>}{routeForm!==null&&<Modal title={routeForm.id?'Edit school route':'Add school route'} subtitle="Connect a bus to its school and home-stop geofences." onClose={()=>setRouteForm(null)} wide><SchoolRouteForm initial={routeForm} company={company} vehicles={vehicles} geofences={geofences} store={store} setStore={setStore} onSaved={closeRoute} onClose={()=>setRouteForm(null)} toast={toast}/></Modal>}{busForm&&<Modal title="Track bus" subtitle="Review the assigned children and their entry and exit details." onClose={()=>setBusForm(false)} wide><SchoolBusCreateForm company={company} vehicles={vehicles} children={children} scans={scans} store={store} setStore={setStore} setPage={setPage} onClose={closeBus} toast={toast}/></Modal>}{geoOpen&&<SchoolGeofencePanel company={company} vehicles={vehicles} geofences={geofences} store={store} setStore={setStore} toast={toast} onDelete={row=>requestSchoolDelete('geofence',row)} onClose={()=>setGeoOpen(false)}/>}{summarySelection&&page==='dashboard'&&<Modal title={selectedSummaryCard?.label||'Dashboard details'} subtitle={`${selectedSummaryRows.length} ${selectedSummaryRows.length===1?'record':'records'} · Select an item to open its page.`} onClose={()=>setSummarySelection(null)} wide className="schoolPortalSummaryModal">{selectedSummaryRows.length?<div className="schoolPortalSummaryList">{selectedSummaryRows.map(row=><button type="button" key={row.id} onClick={()=>{setSummarySelection(null);setPage(row.page)}}><span className="schoolPortalDrilldownIcon"><Check/></span><span><b>{row.title}</b><small>{row.subtitle}</small></span><strong>{row.meta}</strong><ChevronRight/></button>)}</div>:tableEmpty('No records available yet.')}</Modal>}{deleteCandidate&&<Modal title={`Delete ${deleteCandidate.kind==='attendance'?'attendance record':deleteCandidate.kind}?`} subtitle="Review this action before deleting the selected record." onClose={()=>!deleting&&setDeleteCandidate(null)} className="schoolPortalDeleteModal"><div className="schoolPortalDeleteConfirm"><p><b>{deleteCandidate.row.name||deleteCandidate.row.tagNumber||deleteCandidate.row.childName||'This record'}</b> will be deleted from this school account.</p>{deleteCandidate.kind==='child'&&<p>The child’s bus and parent links will be removed. Past attendance remains in history, and the RFID card becomes available again.</p>}{deleteCandidate.kind==='parent'&&<p>The parent’s login will be disabled and their access sessions revoked.</p>}{deleteCandidate.kind==='attendance'&&<p>This attendance history record will be permanently removed.</p>}<div className="schoolPortalDeleteActions"><button type="button" className="schoolPortalRowButton" onClick={()=>setDeleteCandidate(null)} disabled={deleting}>Cancel</button><button type="button" className="schoolPortalRowButton schoolPortalDeleteButton" onClick={()=>void confirmSchoolDelete()} disabled={deleting}><Trash2/>{deleting?'Deleting…':'Delete record'}</button></div></div></Modal>}<Toast t={message|| (busy?'Refreshing school data…':'')}/></div>;
}

function schoolVehicleRow(vehicle,company){const deviceId=vehicle.traccar_device_id,device={id:deviceId,name:vehicle.name,uniqueId:vehicle.imei,status:vehicle.connection_status||vehicle.device_status,lastUpdate:vehicle.last_update,currentDriver:vehicle.current_driver},hasPosition=vehicle.latitude!=null&&vehicle.longitude!=null&&Number.isFinite(Number(vehicle.latitude))&&Number.isFinite(Number(vehicle.longitude)),position=hasPosition?{deviceId,latitude:Number(vehicle.latitude),longitude:Number(vehicle.longitude),altitude:vehicle.altitude??null,course:vehicle.course??null,speed:vehicle.speed_kph==null?null:Number(vehicle.speed_kph)/1.852,valid:vehicle.position_valid,serverTime:vehicle.position_time||vehicle.last_update,deviceTime:vehicle.device_time,fixTime:vehicle.fix_time,address:vehicle.address||'',attributes:{...(vehicle.attributes||{}),ignition:vehicle.ignition,motion:vehicle.motion}}:null,local=(loadStore().vehicles||[]).find(row=>String(row.id)===String(vehicle.id))||{},state=stateOf(device,position,company?.settings?.offlineMinutes||300,company?.settings?.noSignalMinutes||5,company?.settings?.untrackedMinutes);return{id:Number(vehicle.id),companyId:Number(vehicle.company_id),deviceId,name:vehicle.name||'Vehicle',plate:vehicle.plate_number||'',imei:vehicle.imei||'',...(local||{}),position,state,speed:kmh(position),device,currentDriver:vehicle.current_driver||null,driverName:vehicle.current_driver?.name||vehicle.metadata?.driverName||'—',category:vehicle.metadata?.category||'Bus',protocol:vehicle.protocol||'GT06',deviceModel:vehicle.device_model||'',liveAccess:vehicle.live_access!==false,accessStatus:vehicle.access_status||'active',accessMessage:vehicle.access_message||'',expired:vehicle.expired===true};}

export function SchoolPortalApp(){
  const[store,setStoreRaw]=useState(()=>ensureCompany(loadStore())),[authUser,setAuthUser]=useState(null),[authChecked,setAuthChecked]=useState(false),[fleetLoaded,setFleetLoaded]=useState(false),[page,setPageRaw]=useState(()=>{const part=window.location.pathname.split('/').filter(Boolean).pop();return ['children','buses','routes','branches','rfid','attenders','attendance','drivers','parents','coordinators','map','reports','settings'].includes(part)?part:'dashboard'}),[toast,setToast]=useState(''),[fleetVehicles,setFleetVehicles]=useState([]),[selectedVehicle,setSelectedVehicle]=useState(null);
  const company=store.companies[0],version=useRef(0),saveQueue=useRef(Promise.resolve());
  const applyRemote=(co,remote)=>{version.current=Number(remote?.version)||0;setStoreRaw(prev=>{const fresh=ensureCompany(loadStore()),base=preserveLocalSchoolState({...fresh,...(remote?.data||{}),headerBanner:remote?.headerBanner||null},fresh);return saveStore({...base,companies:co?[{...(base.companies?.[0]||{}),...(co.metadata||{}),...(base.companyProfile||{}),id:Number(co.id),name:base.companyProfile?.name||co.name,email:base.companyProfile?.email||co.email,status:co.status,settings:{...(base.companies?.[0]?.settings||{}),...(base.companyProfile?.settings||{}),...(base.companyPreferences||{})}}]:base.companies})})};
  const hydrate=async user=>{if(user?.role!=='school_admin'||user?.metadata?.schoolAdmin!==true){setAuthToken('');throw Error('school_role_required')}try{const[co,remote]=await Promise.all([api.company(),api.companyState()]);applyRemote(co,remote);setAuthUser(user)}catch(error){setAuthToken('');setAuthUser(null);throw error}};
  useEffect(()=>{Promise.all([api.me(),api.company(),api.companyState()]).then(([user,co,remote])=>{if(user.role!=='school_admin'||user?.metadata?.schoolAdmin!==true)throw Error('school_role_required');applyRemote(co,remote);setAuthUser(user)}).catch(()=>{setAuthToken('');setAuthUser(null)}).finally(()=>setAuthChecked(true))},[]);
  useEffect(()=>{if(!authUser)return;let alive=true,stopStream=()=>{},timer=null;const apply=rows=>{if(!alive||!Array.isArray(rows))return;const mapped=rows.filter(row=>String(row.company_id)===String(company.id)).map(row=>schoolVehicleRow(row,company));setFleetVehicles(mapped);setFleetLoaded(true);setSelectedVehicle(current=>current?mapped.find(row=>String(row.id)===String(current.id))||null:current)};const refresh=async()=>{try{apply(await api.vehicles())}catch{setFleetLoaded(true)}};refresh().then(()=>{if(alive)stopStream=subscribeVehicles(apply)});timer=setInterval(refresh,30000);return()=>{alive=false;clearInterval(timer);stopStream()}},[authUser?.id,company?.id]);
  const setStore=(next)=>{if(!authUser){setToast('Sign in before saving school data.');return Promise.resolve(false)}const candidate={...next};const{vehicles,companies,users,...shared}=candidate;shared.companyProfile=companies?.[0]||{};const old={...store};delete old.vehicles;delete old.companies;delete old.users;old.companyProfile=store.companies?.[0]||{};const changed=Object.keys(shared).filter(key=>JSON.stringify(shared[key]??null)!==JSON.stringify(old[key]??null));const persist=async()=>{try{let savedState=shared,result;try{result=await api.saveCompanyState(savedState,version.current)}catch(error){if(error.status!==409)throw error;const latest=await api.companyState();if(!latest?.data||!Number.isFinite(Number(latest.version)))throw error;savedState={...latest.data};for(const key of changed)savedState[key]=shared[key];result=await api.saveCompanyState(savedState,Number(latest.version));}version.current=Number(result?.version)||version.current+1;const confirmed={...candidate,...savedState};const saved=saveStore(confirmed);setStoreRaw(saved);return true}catch{setToast('The server did not confirm this save. Refresh before retrying.');return false}};const queued=saveQueue.current.catch(()=>{}).then(persist);saveQueue.current=queued;return queued};
   const schoolPortalBase=window.location.hostname.toLowerCase()==='trackschoolbus.masar.qa'?'':'/schoolbus';
   const setPage=p=>{setPageRaw(p);const target=p==='dashboard'?(schoolPortalBase||'/'):`${schoolPortalBase}/${p}`;if(window.location.pathname!==target)window.history.pushState({},'',target);window.scrollTo(0,0)};
  useEffect(()=>{const onPop=()=>{const part=window.location.pathname.split('/').filter(Boolean).pop();setPageRaw(['children','buses','routes','branches','rfid','attenders','attendance','drivers','parents','coordinators','map','reports','settings'].includes(part)?part:'dashboard')};window.addEventListener('popstate',onPop);return()=>window.removeEventListener('popstate',onPop)},[]);
  const doLogout=async()=>{try{await api.logout()}catch{}setAuthToken('');setAuthUser(null)};
  if(!authChecked)return <BrandLoading label="Loading school portal"/>;
  if(!authUser)return <CompanyLogin company={company} onReady={hydrate}/>;
  const portalToast=x=>{setToast(x);setTimeout(()=>setToast(''),3500)};
  return <><SchoolPortalShell company={company} user={authUser} page={page} setPage={setPage} onLogout={doLogout}><SchoolPortalWorkspace page={page} company={company} store={store} setStore={setStore} toast={portalToast} setPage={setPage} user={authUser} fleetVehicles={fleetLoaded?fleetVehicles:undefined} fleetLoading={!fleetLoaded}/><Toast t={toast}/></SchoolPortalShell><ExportDialogHost/></>;
}

const NAV=[['dashboard','Dashboard',Activity],['map','Map',MapPin],['vehicles','Vehicles',Car],['commands','Commands',Send],['immobilizer','Immobilizer',ShieldCheck],['drivers','Drivers',UserRound],['reports','Reports',FileText],['alerts','Alerts',Bell],['geofences','Geofences',LocateFixed],['maintenance','Maintenance',Wrench],['news','News & Updates',Megaphone],['sensors','Sensors',Radio],['logistics','Logistics',PackageCheck],['delivery','Delivery',Route],['live-video','Live Video',Play],['users','Users',Users],['settings','Settings',Settings],['language','Language',Globe2]];


function CompanyLogin({company,onReady}){
 const schoolLogin=isSchoolPortal();
 const rememberEmailKey=schoolLogin?'inviha_school_login_email':'inviha_company_login_email',rememberChoiceKey=schoolLogin?'inviha_school_login_remember':'inviha_company_login_remember';
 const [email,setEmail]=useState(()=>localStorage.getItem(rememberEmailKey)||''),[password,setPassword]=useState(''),[showPassword,setShowPassword]=useState(false),[remember,setRemember]=useState(()=>localStorage.getItem(rememberChoiceKey)!=='false'),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const friendly=e=>({invalid_credentials:schoolLogin?'Incorrect school email or password.':'Incorrect email or password.',account_disabled:'This account is disabled. Contact your administrator.',login_failed:'Unable to sign in right now. Please try again.',captcha_required:'Complete the security check and try again.',school_permission_required:'This account does not have permission to open the School Bus portal.'}[e]||'Unable to sign in. Check your details or contact your administrator.');
 async function submit(e){e.preventDefault();setError('');setBusy(true);localStorage.setItem(rememberChoiceKey,String(remember));if(remember)localStorage.setItem(rememberEmailKey,email.trim());else localStorage.removeItem(rememberEmailKey);try{const out=await api.login(email,password,readLoginCaptchaToken(),remember);if(out.user?.role==='super_admin'){window.location.assign('/admin/');return}setAuthToken();await onReady(out.user)}catch(ex){setError(friendly(ex.body?.error||ex.message))}finally{setBusy(false)}}
 return <div className={`secureLogin productionLogin compactLoginPage${schoolLogin?' schoolBusLoginPage':''}`}><LoginVisual/><form onSubmit={submit} autoComplete={schoolLogin?'off':'on'} className="loginForm productionCard masarLoginCard loginCompactCard">
  <LoginBadge/>
  <h1>Sign in</h1>
  <p>{schoolLogin?'Sign in to your School Bus account.':'Access your fleet dashboard.'}</p>
  <div className="loginField"><label className="loginFieldLabel" htmlFor="company-login-email">Email address</label><span className="loginInputWrap"><Mail aria-hidden="true"/><input id="company-login-email" type="email" name={schoolLogin?'school-account-email':'email'} autoComplete={schoolLogin?'section-schoolbus username':'username'} placeholder="Enter your email address" value={email} onChange={e=>setEmail(e.target.value)} required/></span></div>
  <div className="loginField"><div className="loginPasswordHeading"><label className="loginFieldLabel" htmlFor="company-login-password">Password</label><LoginRecoveryLink/></div><span className="fleetPassword loginInputWrap"><Lock aria-hidden="true"/><input id="company-login-password" type={showPassword?"text":"password"} name={schoolLogin?'school-account-password':'password'} autoComplete={schoolLogin?'section-schoolbus new-password':'current-password'} placeholder="Enter your password" value={password} onChange={e=>setPassword(e.target.value)} required/><button type="button" aria-label={showPassword?"Hide password":"Show password"} aria-pressed={showPassword} onClick={()=>setShowPassword(!showPassword)}><Eye aria-hidden="true"/></button></span></div>
  {error&&<div className="loginFieldError" role="alert">{error}</div>}
  <label className="loginRemember" htmlFor="company-login-remember"><input id="company-login-remember" type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/>Remember me</label>
  <LoginCaptcha/>
  <button className="primary loginSubmit" disabled={busy}>{busy?'Signing in…':'Sign in'}</button>
  <LoginAppLinks/>
  <LoginSupportLinks/>
  <div className="loginCopyright">© 2026 Al Masar Track</div>
 </form></div>
}
function Shell({company,page,setPage,alertCount,newsCount,headerBanner,vehicles,news,onContactSuperAdmin,onLogout,children}){const t=useText();useEffect(()=>applyBrowserBranding(company),[company?.id,company?.name,company?.logoData,company?.faviconData,JSON.stringify(readGlobalBranding())]);const sidebar=useStableSidebar();const[profileOpen,setProfileOpen]=useState(false),[geoOpen,setGeoOpen]=useState(false),profileRef=useRef(),sideRef=useRef();useEffect(()=>{const close=e=>{if(profileRef.current&&!profileRef.current.contains(e.target))setProfileOpen(false)};document.addEventListener('mousedown',close);return()=>document.removeEventListener('mousedown',close)},[]);useEffect(()=>{if(!sidebar.expanded)setGeoOpen(false)},[sidebar.expanded]);const onSideKey=e=>{if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;const btns=[...sideRef.current.querySelectorAll('nav button,.geoSub button,.logout')].filter(x=>x.offsetParent!==null);if(!btns.length)return;e.preventDefault();let i=btns.indexOf(document.activeElement);if(e.key==='Home')i=0;else if(e.key==='End')i=btns.length-1;else if(e.key==='ArrowDown')i=i<0?0:(i+1)%btns.length;else i=i<0?btns.length-1:(i-1+btns.length)%btns.length;btns[i]?.focus()};return <div className="appShell autoSidebar"><aside ref={sideRef} tabIndex={0} aria-label="Company navigation" className={`side autoSide ${sidebar.expanded?'expanded':''}`} onKeyDown={onSideKey} onMouseEnter={sidebar.onMouseEnter} onMouseLeave={sidebar.onMouseLeave}><Logo company={company}/><nav>{NAV.map(([k,l,I])=>k==='geofences'?<React.Fragment key={k}><button aria-label={t(l)} className={['geofences','poi','parking'].includes(page)?'active':''} onClick={()=>{setGeoOpen(x=>!x)}}><I/><span>{t(l)}</span><ChevronDown className={`navChevron ${geoOpen?'open':''}`}/></button>{geoOpen&&<div className="geoSub"><button className={page==='geofences'?'activeSub':''} onClick={()=>{sidebar.onNavigate();setPage('geofences')}}><LocateFixed/><span>Geofence Zones</span></button><button className={page==='poi'?'activeSub':''} onClick={()=>{sidebar.onNavigate();setPage('poi')}}><MapPin/><span>POI</span></button><button className={page==='parking'?'activeSub':''} onClick={()=>{sidebar.onNavigate();setPage('parking')}}><Car/><span>Parking Slots</span></button></div>}</React.Fragment>:<button key={k} aria-label={t(l)} className={page===k?'active':''} onClick={()=>{sidebar.onNavigate();setPage(k)}}><I/><span>{t(l)}</span>{k==='alerts'&&alertCount>0&&<em className="alertCountBadge">{alertCount>9?'9+':alertCount}</em>}{k==='news'&&newsCount>0&&<em>{newsCount}</em>}</button>)}</nav><button className="logout" aria-label={t("Logout")} onClick={onLogout}><LogOut/><span>{t("Logout")}</span></button></aside><header className="top"><ExpiryBanner banner={headerBanner}/><div className="topRight"><div className="onlineVehicleBadge"><span></span>{vehicles.filter(v=>String(v.state||v.status||'').toLowerCase()!=='offline').length} vehicles online</div><button type="button" className="bell bellRefresh" aria-label={`${alertCount} unread alerts`} title="Alerts" onClick={()=>setPage('alerts')}><Bell/><i aria-hidden="true">{alertCount>9?'9+':alertCount}</i></button><div className="profileWrap" ref={profileRef}><button type="button" className="topProfile" aria-haspopup="menu" aria-expanded={profileOpen} onClick={e=>{e.stopPropagation();setProfileOpen(x=>!x)}}><div className="avatar">{(company?.adminName||company?.contact||company?.name||'M')[0]}</div><div><b>{company?.adminName||company?.contact||company?.name||'Account'}</b><small>{company?.name||'Account'}</small></div><ChevronDown/></button>{profileOpen&&<div className="profileMenu"><button onClick={()=>{setPage('profile');setProfileOpen(false)}}><UserRound/>My Profile</button><button onClick={()=>{setPage('settings');setProfileOpen(false)}}><Settings/>Company Settings</button><button onClick={()=>{setPage('alerts');setProfileOpen(false)}}><Bell/>Notifications</button><button className="menuLogout" onClick={onLogout}><LogOut/>Logout</button></div>}</div></div></header><main>{children}</main></div>}

function AnimatedCount({value}){const target=Number(value),safeTarget=Number.isFinite(target)?target:0,[count,setCount]=useState(0),current=useRef(0);useEffect(()=>{const from=current.current,reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;if(reduced||from===safeTarget){current.current=safeTarget;setCount(safeTarget);return}const started=performance.now(),duration=700;let frame;const tick=now=>{const progress=Math.min(1,(now-started)/duration),eased=1-Math.pow(1-progress,3),next=Math.round(from+(safeTarget-from)*eased);current.current=next;setCount(next);if(progress<1)frame=requestAnimationFrame(tick);else{current.current=safeTarget;setCount(safeTarget)}};frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame)},[safeTarget]);return <>{count.toLocaleString()}</>}
function KPI({icon:I,label,value,sub,tone='blue',iconStyle,cardStyle,lightText=false,centered=false,onClick}){const textStyle=lightText?{color:'#fff'}:undefined;return <div className={`kpi${centered?' statusKpi':''}`} style={cardStyle} role={onClick?'button':undefined} tabIndex={onClick?0:undefined} onClick={onClick} onKeyDown={e=>{if(onClick&&(e.key==='Enter'||e.key===' ')){e.preventDefault();onClick()}}}><span className={tone} style={iconStyle}><I/></span><div><small style={textStyle}>{label}</small><b style={textStyle}><AnimatedCount value={value}/></b><em style={textStyle}>{sub}</em></div></div>}
function PageHead({title,subtitle,actions}){const t=useText();return <div className="pageHead"><div><h1>{t(title)}</h1><p>{subtitle}</p></div><div className="headActions">{actions}</div></div>}

function DashboardPage({company,vehicles,posBy,store,setPage}){
  const [filter,setFilter]=useState(null);
  const [mapFitRequest,setMapFitRequest]=useState(0);

  const normalizeState=(v)=>{
    const s=String(v.state||'').toLowerCase();
    if(s==='moving') return 'moving';
    if(s==='idle') return 'idle';
    if(s==='parked') return 'parked';
    if(s==='untracked') return 'untracked';
    if(s==='never') return 'never';
    if(s==='offline') return 'offline';
    if(s==='stopped') return 'parked';
    return 'offline';
  };

  const counts={
    total:vehicles.length,
    moving:vehicles.filter(v=>normalizeState(v)==='moving').length,
    idle:vehicles.filter(v=>normalizeState(v)==='idle').length,
    parked:vehicles.filter(v=>normalizeState(v)==='parked').length,
    untracked:vehicles.filter(v=>normalizeState(v)==='untracked').length,
    never:vehicles.filter(v=>normalizeState(v)==='never').length,
    offline:vehicles.filter(v=>normalizeState(v)==='offline').length
  };

  const total=Math.max(counts.total,1);
  const movingPct=(counts.moving/total)*100;
  const idlePct=(counts.idle/total)*100;
  const parkedPct=(counts.parked/total)*100;
  const offlinePct=(counts.offline/total)*100;

  const filteredVehicles=filter==='all'
    ? vehicles
    : vehicles.filter(v=>normalizeState(v)===filter);
  const positionedVehicleCount=vehicles.filter(mapHasPosition).length;

  const expiringVehicles=vehicles.map(v=>{
    const raw=v?.local?.expirationDate||v?.local?.expiryDate||v?.local?.expiry||v?.local?.expiresAt||v?.expirationDate||v?.expiryDate||v?.expiry;
    return {vehicle:v,raw,days:expiryDays(v)};
  }).filter(x=>Number.isFinite(x.days)&&x.days>=0&&x.days<=30).sort((a,b)=>a.days-b.days);

  const statusColor={
    moving:'#16a34a',
    idle:'#f59e0b',
    parked:'#7c5ce0',
    untracked:'#ee6877',never:'#8494a8',offline:'#e34b59'
  };
  const cardFill={all:'#2c65a8',moving:'#15803d',idle:'#a85d00',parked:'#6941c6',offline:'#c62836',untracked:'#b93852',never:'#566579'};

  const cards=[
    ['all','Total',Car,counts.total],
    ['moving','Moving',Navigation,counts.moving],
    ['idle','Idle',Clock3,counts.idle],
    ['parked','Parked',Car,counts.parked],
    ['offline','Offline',Signal,counts.offline],
    ['untracked','Currently Untracked',MapPin,counts.untracked],
    ['never','Not Tracked Yet',CircleDot,counts.never]
  ];

  return <section className="page">
    <PageHead
      title="Dashboard"
      subtitle={`Welcome back, ${company.adminName||company.contact||'Admin'}! Here's what's happening with your fleet today.`}
      actions={<div className="dateChip"><CalendarDays/> {new Date().toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',year:'numeric'})}</div>}
    />

    <div className="kpiRow" style={{gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,155px),1fr))'}}>
      {cards.map(([key,label,Icon,value])=>
        <KPI
          key={key}
          icon={Icon}
          label={label}
          value={value}
          sub="Vehicles"
          cardStyle={{backgroundColor:cardFill[key],borderColor:cardFill[key]}}
          iconStyle={{color:'#fff',backgroundColor:'rgba(255,255,255,.18)'}}
          lightText
          centered
          onClick={()=>setFilter(key)}
        />
      )}
    </div>

    <div className="dashGrid">
      <div className="card statusCard">
        <div className="cardTitle">
          <div>
            <h2>Vehicle Status</h2>
            <p>Live status of your vehicles</p>
          </div>
          <div className="dateChip"><CalendarDays/>Today<ChevronDown/></div>
        </div>

        <div className="donutWrap">
          <div key={Object.values(counts).join(':')} className="statusDonut" style={{
            width:240,
            height:240,
            borderRadius:'50%',
            background:`conic-gradient(
              ${statusColor.moving} 0 ${movingPct}%,
              ${statusColor.idle} ${movingPct}% ${movingPct+idlePct}%,
              ${statusColor.parked} ${movingPct+idlePct}% ${movingPct+idlePct+parkedPct}%,
              ${statusColor.offline} ${movingPct+idlePct+parkedPct}% ${movingPct+idlePct+parkedPct+offlinePct}%,
              ${statusColor.untracked} ${movingPct+idlePct+parkedPct+offlinePct}% ${100-counts.never/total*100}%,
              ${statusColor.never} ${100-counts.never/total*100}% 100%
            )`,
            position:'relative',
            flex:'0 0 auto'
          }}>
            <div className="statusDonutCenter" style={{
              position:'absolute',
              inset:34,
              background:'white',
              borderRadius:'50%',
              display:'flex',
              alignItems:'center',
              justifyContent:'center',
              flexDirection:'column'
            }}>
              <strong style={{fontSize:34,lineHeight:1}}><AnimatedCount value={counts.total}/></strong>
              <span style={{marginTop:7,color:'#64748b',fontWeight:600}}>Total Vehicles</span>
            </div>
          </div>

          <div className="legend">
            {[
              ['moving','Moving','Vehicle is moving'],
              ['idle','Idle','Ignition on, vehicle stationary'],
              ['parked','Parked','Vehicle parked'],
              ['offline','Offline','Communication timeout reached'],
              ['untracked','Currently Untracked','Insufficient position or ignition data'],
              ['never','Not Tracked Yet','No communication received']
            ].map(([key,label,desc])=>{
              const c=counts[key];
              const p=counts.total?Math.round(c/counts.total*100):0;
              return <div key={key} onClick={()=>setFilter(key)} style={{cursor:'pointer'}}>
                <i style={{width:12,height:12,borderRadius:'50%',background:statusColor[key],display:'inline-block'}}/>
                <span>
                  <b>{label}</b>
                  <small>{desc}</small>
                </span>
                <strong>
                  <AnimatedCount value={c}/>
                  <small>{p}%</small>
                </strong>
              </div>
            })}
          </div>
        </div>
      </div>

      <div className="sideStack dashboardSideStack">
        <div className="card dashboardMapCard">
          <div className="dashboardMapHeading">
            <div><h2>Live Vehicle Map</h2><p>All available vehicle locations</p></div>
            <button type="button" className="dashboardMapFitButton" aria-label="Fit all vehicles on the map" title="Fit all vehicles" disabled={!positionedVehicleCount} onClick={()=>setMapFitRequest(request=>request+1)}><Maximize/>Fit all vehicles</button>
          </div>
          <div className="dashboardMapCanvas dashboardVehicleMap">
            <MapContainer key={String(company?.id||company?.name||'company')} center={[25.2854,51.531]} zoom={8} minZoom={2} maxZoom={18} zoomControl={false} scrollWheelZoom={false} style={{width:'100%',height:'100%'}}>
              <Basemap/>
              <ZoomControl position="topright"/>
              <DashboardMapViewport vehicles={vehicles} settings={company?.settings} fitRequest={mapFitRequest}/>
            </MapContainer>
            {!positionedVehicleCount&&<div className="dashboardMapEmpty">No vehicle locations available</div>}
          </div>
        </div>

        <div className="card expiryDashboardCard">
          <div className="expiryDashboardHead"><div><h2><CalendarDays/>Vehicle Expiry</h2><p>Vehicles expiring within 30 days</p></div><span><AnimatedCount value={expiringVehicles.length}/></span></div>
          <div className="expiryDashboardList">
            {expiringVehicles.length?expiringVehicles.map(({vehicle:v,raw,days})=><button key={v.id} type="button" onClick={()=>setPage('vehicles')} className={days<0?'expired':days<=7?'urgent':'soon'}>
              <span className="expiryDashboardIcon"><Car/></span>
              <span><b>{v.name||'Vehicle'}</b><small>{v.plate||v.registration||'No plate'} · {new Date(raw).toLocaleDateString('en-GB')}</small></span>
              <strong>{days<0?`${Math.abs(days)}d overdue`:days===0?'Today':`${days} days`}</strong>
            </button>):<div className="expiryDashboardEmpty"><CheckCircle2/><span>No vehicle expires in the next 30 days</span></div>}
          </div>
        </div>
      </div>
    </div>

    {filter&&<>
      <div
        onClick={()=>setFilter(null)}
        style={{
          position:'fixed',
          inset:0,
          background:'rgba(15,23,42,.24)',
          zIndex:1090
        }}
      />

      <aside className="fleetStatusDrawer" style={{
        position:'fixed',
        top:0,
        right:0,
        height:'100vh',
        width:'min(480px,92vw)',
        background:'#fff',
        zIndex:1100,
        boxShadow:'-12px 0 35px rgba(15,23,42,.18)',
        display:'flex',
        flexDirection:'column'
      }}>
        <div style={{
          padding:'22px 24px',
          borderBottom:'1px solid #e2e8f0',
          display:'flex',
          justifyContent:'space-between',
          alignItems:'center'
        }}>
          <div>
            <h2 style={{margin:0}}>
              {filter==='all'?'All Vehicles':stateLabel(filter)+' Vehicles'}
            </h2>
            <p style={{margin:'5px 0 0',color:'#64748b'}}>
              {filteredVehicles.length} vehicle{filteredVehicles.length===1?'':'s'}
            </p>
          </div>

          <button
            onClick={()=>setFilter(null)}
            style={{
              border:0,
              background:'#f1f5f9',
              width:38,
              height:38,
              borderRadius:10,
              cursor:'pointer',
              fontSize:20
            }}
           aria-label="Close vehicle list"><X/></button>
        </div>

        <div style={{padding:16,overflowY:'auto',flex:1}}>
          {filteredVehicles.length===0
            ? <div style={{padding:30,textAlign:'center',color:'#64748b'}}>No vehicles in this status</div>
            : filteredVehicles.map(v=>{
                const s=normalizeState(v);
                return <div key={v.id} className="dashboardVehicleCompact" style={{
                  border:'1px solid #e2e8f0',
                  borderRadius:14,
                  padding:16,
                  marginBottom:12
                }}>
                  <div style={{display:'flex',justifyContent:'space-between',gap:12}}>
                    <div>
                      <span className="dashboardVehiclePhoto"><VehicleImage v={v}/></span><strong style={{fontSize:16}}>{v.name||'Vehicle'}</strong>
                      <div style={{fontSize:13,color:'#64748b',marginTop:3}}>
                        {v.plate||v.registration||'No plate'}
                      </div>
                    </div>

                    <span style={{
                      background:statusColor[s]+'22',
                      color:s==='offline'?'#64748b':statusColor[s],
                      padding:'5px 9px',
                      borderRadius:999,
                      fontSize:12,
                      fontWeight:700,
                      height:'fit-content'
                    }}>
                      {stateLabel(s)}
                    </span>
                  </div>

                  <div style={{
                    display:'grid',
                    gridTemplateColumns:'1fr 1fr',
                    gap:10,
                    marginTop:14,
                    fontSize:13
                  }}>
                    <div>
                      <EngineIndicator value={status.group==='moving'?true:engineState(v.position)} source={v.position?.telemetry?.engineSource}/><StopDuration position={v.position}/><span style={{color:'#64748b'}}>Speed</span>
                      <br/>
                      <b>{Number(v.speed||0).toFixed(0)} km/h</b>
                    </div>

                    <div>
                      <span style={{color:'#64748b'}}>Last Update</span>
                      <br/>
                      <b>{latestCommunicationTime(v)?fmtDateTime(latestCommunicationTime(v)):'Not available'}</b>
                    </div>
                  </div>

                  <p>Current Driver: <CurrentDriver vehicle={v}/></p>
                  <div style={{display:'flex',gap:8,marginTop:14}}>
                    <button onClick={()=>{setFilter(null);setPage('map')}}>
                      <MapPin/> View on Map
                    </button>
                    <button onClick={()=>{setFilter(null);setPage('vehicles')}}>
                      <Car/> Open Vehicle
                    </button>
                  </div>
                </div>
              })
          }
        </div>
      </aside>
    </>}
  </section>
}

function VehicleStatusList({vehicles,selected,setSelected,onGeofences,onVehicles,onDetails,onEdit,onHistory,onCommand,toast,tab='Vehicles',onTab,settings={}}){
 const [q,setQ]=useState(''),[statusFilter,setStatusFilter]=useState('all'),[collapsed,setCollapsed]=useState(false),[menu,setMenu]=useState(null);
 const quickStatuses=[['all','All'],['moving','Online'],['idle','Idle'],['parked','Parked'],['offline','Offline'],['untracked','Untracked'],['never','No Data'],['expired','Expired']];
 const demoCards=typeof window!=='undefined'&&/^127\.0\.0\.1$|^localhost$/.test(window.location.hostname)&&!vehicles.length?[{id:'demo-card-1',name:'Demo Runner',plate:'DEMO-001',category:'Car',state:'moving',speed:54,lastUpdate:new Date().toISOString()},{id:'demo-card-2',name:'Demo Parked',plate:'DEMO-002',category:'SUV',state:'parked',speed:0,lastUpdate:new Date(Date.now()-18*60000).toISOString()},{id:'demo-card-3',name:'Demo Offline',plate:'DEMO-003',category:'Van',state:'offline',speed:0,lastUpdate:new Date(Date.now()-3*3600000).toISOString()}]:[];
 const cardVehicles=vehicles.length?vehicles:demoCards;
 const classified=cardVehicles.map(v=>{const live=mapStatus(v,settings);const fallback=v.state&&(!v.position||v.id?.toString().startsWith('demo-card-'))?v.state:null;return {v,status:fallback?{...live,group:fallback,speed:v.speed??live.speed}:live}});
 const blocked=v=>v?.expired===true||v?.liveAccess===false||v?.local?.expired===true;
 const act=(fn,v,...args)=>{setMenu(null);if(blocked(v)){toast?.(v.accessMessage||v.local?.accessMessage||'Vehicle subscription expired. Please renew to continue live tracking.');return}fn?.(v,...args)};
 useEffect(()=>{if(!menu)return;const close=()=>setMenu(null);const outside=event=>{if(event.target.closest?.('.mapVehicleMore')||event.target.closest?.('.mapVehicleMenuPortal'))return;close()};const escape=event=>{if(event.key==='Escape')close()};window.addEventListener('resize',close);window.addEventListener('scroll',close,true);document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',escape,true);return()=>{window.removeEventListener('resize',close);window.removeEventListener('scroll',close,true);document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',escape,true)}},[menu]);
 const toggleMenu=(event,v)=>{event.stopPropagation();if(menu?.id===v.id){setMenu(null);return}const r=event.currentTarget.getBoundingClientRect(),width=176,height=168,gap=8;const left=Math.max(8,Math.min(r.right-width,window.innerWidth-width-8));const below=window.innerHeight-r.bottom-gap;const placement=below>=height?'bottom':'top';const top=placement==='bottom'?r.bottom+gap:Math.max(8,r.top-height-gap);setMenu({id:v.id,v,left,top,placement})};
 const statusCount=key=>key==='all'?classified.length:classified.filter(({status})=>status.group===key).length;
 const visibleRows=classified.filter(({v,status})=>(statusFilter==='all'||status.group===statusFilter)&&[v.name,v.plate,v.local?.id,v.id,v.currentDriver?.name].join(' ').toLowerCase().includes(q.trim().toLowerCase()));
 const vehicleRow=({v,status})=><div key={v.id} data-state={status.group} className={'mapVehicleRow '+(selected?.id===v.id?'selected':'')}>
  <button className="mapVehicleMain" onClick={()=>act(setSelected,v)}><span className="catIcon">{imageOf(v)?<VehicleImage v={v}/>:<VehicleSymbol category={v.category}/>}</span><span className="mapVehicleIdentity"><b><span className="mapVehicleName">{v.name}</span><em className="mapVehicleBadge">{status.group==='moving'?'Online':stateLabel(status.group)}</em></b><small>{[v.plate,v.currentDriver?.name].filter(Boolean).join(' · ')||'Not identified'}</small><small className="mapVehicleUpdated"><Clock3/> {cardUpdatedAt(v)} <span className="mapVehicleAge">({communicationAgeLabel(v)})</span></small></span><span className="mapVehicleState"><strong key={status.speed} className="mapRowSpeed"><span className="speedNumber">{status.speed==null?'—':Math.round(status.speed)}</span> <small>Kph</small></strong><span className="mapVehicleSignals"><span className="mapVehicleStatusDot" role="img" aria-label={'Vehicle status: '+stateLabel(status.group)} title={'Vehicle status: '+stateLabel(status.group)}/></span></span></button>

  <button className="mapVehicleMore" aria-label={'Actions for '+v.name} aria-expanded={menu?.id===v.id} onClick={e=>toggleMenu(e,v)}><span className="actionDots" aria-hidden="true"><b/><b/><b/></span></button>
 </div>;
 return <>
  <div className="mapList">
   <div className="tabs">{['Vehicles','Playback','Alerts','Events'].map(t=><button key={t} className={t===tab?'active':''} onClick={()=>onTab?.(t)}>{t}</button>)}</div>
   {tab==='Vehicles'&&!collapsed&&<>
    <div className="searchLine"><Search/><input aria-label="Search vehicles" value={q} onChange={e=>setQ(e.target.value)} placeholder="Search vehicles..."/><button title="Show all vehicles" aria-label="Show all vehicles" onClick={()=>{setQ('');setStatusFilter('all')}}><Filter/></button><button title="Manage vehicles" aria-label="Manage vehicles" onClick={onVehicles}><Plus/></button></div>
    <div className="statusCountStrip" aria-label="Vehicle status counts">{quickStatuses.map(([key,label])=><button type="button" key={key} data-state={key} className={statusFilter===key?'active':''} aria-pressed={statusFilter===key} onClick={()=>setStatusFilter(key)}><i/><span>{label}</span><b>{statusCount(key)}</b></button>)}</div>
    <div className="allVehicleListHeading"><strong>{quickStatuses.find(([key])=>key===statusFilter)?.[1]||'All'} Vehicles</strong><span>{visibleRows.length}</span></div>
    <div className="vehicleRows allVehicleRows">{visibleRows.map(vehicleRow)}{!visibleRows.length&&<Empty text="No vehicles match this search"/>}</div>
   </>}
   <button className="mapPanelToggle" aria-expanded={!collapsed} onClick={()=>setCollapsed(x=>!x)}>{collapsed?'⌄ Expand':'⌃ Collapse'}</button>
  </div>
  {menu&&createPortal(<div className={`mapVehicleMenuPortal ${menu.placement==='top'?'placement-top':''}`} style={{left:menu.left,top:menu.top}} role="menu" aria-label={'Actions for '+menu.v.name} onMouseDown={e=>e.stopPropagation()}><button onClick={()=>act(onDetails,menu.v)}><Eye/>View Details</button><button onClick={()=>act(onEdit,menu.v)}><Edit3/>Edit Vehicle</button><button onClick={()=>act(onHistory,menu.v,'hour')}><History/>History · Last Hour</button><button onClick={()=>act(onHistory,menu.v,'yesterday')}><History/>History · Yesterday</button><button onClick={()=>act(onCommand,menu.v)}><Send/>Send Command</button></div>,document.body)}
 </>
}

function CommandTemplates({protocol,onSelect}){const list=/teltonika/i.test(protocol||'')?commandTemplates.teltonika:commandTemplates.gt06;return <div className='commandTemplates'><span>Message templates</span>{list.map(([label,value])=><button type='button' key={value} onClick={()=>onSelect(value)}>{label}</button>)}</div>}
function GprsCommandControl({vehicle,company,toast}){const[command,setCommand]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');const allowed=company?.permissions?.Commands!==false;async function send(){const text=command.trim();if(!text)return setMessage('Enter a GPRS command first.');if(text.length>400)return setMessage('Command is limited to 400 characters.');setBusy(true);setMessage('');try{const r=await api.sendCommand(vehicle.id,text);setMessage(r.message||'GPRS command queued for device delivery.');setCommand('');toast?.(r.message||'GPRS command queued.')}catch(e){setMessage(e.message)}finally{setBusy(false)}}return <section className="gprsCommandControl"><div className="gprsCommandHead"><div><h3><Send/>GPRS command</h3><p>Send a raw tracker command through the device connection.</p></div><span>{vehicle.protocol||'GT06'}</span></div><CommandTemplates protocol={vehicle.protocol} onSelect={setCommand}/><textarea value={command} onChange={e=>setCommand(e.target.value)} placeholder="Enter the manufacturer GPRS command" rows="3" disabled={busy||!allowed}/><div className="gprsCommandActions"><small>{allowed?'The server queues the command and records delivery status.':'Commands permission is disabled for this account.'}</small><button className="primary" disabled={busy||!allowed||!command.trim()} onClick={send}>{busy?'Sending…':'Send to device'}</button></div>{message&&<p className="gprsCommandMessage" role="status">{message}</p>}</section>}
function ImmobilizerPage({vehicles,company,toast,userRole,userPermissions}){const available=vehicles.filter(v=>!v.expired&&v.liveAccess!==false),[vehicleId,setVehicleId]=useState(available[0]?.id||'');const vehicle=available.find(v=>String(v.id)===String(vehicleId))||available[0];const supported=vehicle&&/(teltonika|fmb|fmc|gt06|h9|gx06)/i.test(`${vehicle.protocol||''} ${vehicle.deviceModel||''}`);return <section className="page immobilizerPage"><PageHead title="Immobilizer" subtitle="Select a vehicle and safely immobilize or release its engine."/><div className="immobilizerPageCard"><label>Select vehicle<select value={vehicle?.id||''} onChange={e=>setVehicleId(e.target.value)}><option value="">Choose a vehicle</option>{available.map(v=><option key={v.id} value={v.id}>{v.name} · {v.imei||'No device ID'}</option>)}</select></label>{vehicle?<><div className="immobilizerVehicleSummary"><ShieldCheck/><div><b>{vehicle.name}</b><small>{vehicle.protocol||'Unknown protocol'} · {vehicle.deviceModel||vehicle.model||'Tracker'}</small></div></div>{supported?<ImmobilizerControl vehicle={vehicle} company={company} toast={toast} userRole={userRole} userPermissions={userPermissions}/>:<p className="profileHint">This tracker protocol is not supported for immobilizer commands.</p>}</>:<p className="profileHint">No active vehicles are available.</p>}</div></section>}function CommandsPage({vehicles,company,toast}){const availableVehicles=vehicles.filter(v=>!v.expired&&v.liveAccess!==false),protocolOptions=[{value:'gt06',label:'GT06 / H9 / GX06',icon:Radio,commands:[['Get Position (Single)','STATUS#'],['Start Live Tracking','TRACK,1#'],['Stop Live Tracking','TRACK,0#'],['Engine On (Immobilizer)','RELAY,1#'],['Engine Off (Immobilizer)','RELAY,0#'],['Enable SOS Alarm','SOS,1#']]},{value:'teltonika',label:'Teltonika (FMB/FMC)',icon:Radio,commands:commandTemplates.teltonika},{value:'vylion',label:'Vylion / Viyon',icon:Zap,commands:[]},{value:'concox',label:'Concox',icon:Radio,commands:[]},{value:'queclink',label:'Queclink',icon:Radio,commands:[]},{value:'other',label:'Other',icon:Settings,commands:[]}];const protocolText=v=>[v?.protocol,v?.deviceModel,v?.deviceModelId,v?.model,v?.device?.name,v?.local?.protocol,v?.local?.deviceModel].filter(Boolean).join(' ').toLowerCase();const protocolFamily=v=>{const p=protocolText(v);return /teltonika|fmb|fmc/.test(p)?'teltonika':/gt06|h9|gx06/.test(p)?'gt06':/vylion|viyon/.test(p)?'vylion':/concox/.test(p)?'concox':/queclink/.test(p)?'queclink':'other'};const commandOnline=v=>String(v?.device?.status||'').toLowerCase()==='online';const[protocol,setProtocol]=useState(()=>protocolFamily(availableVehicles[0])||'gt06'),[vehicleId,setVehicleId]=useState(availableVehicles[0]?.id||''),[commandKey,setCommandKey]=useState(''),[params,setParams]=useState(''),[history,setHistory]=useState([]),[dateRange,setDateRange]=useState(''),[historyProtocol,setHistoryProtocol]=useState(''),[statusFilter,setStatusFilter]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');const profile=protocolOptions.find(x=>x.value===protocol)||protocolOptions[0],matches=v=>protocolFamily(v)===protocol;const protocolVehicles=availableVehicles.filter(matches);const vehicle=protocolVehicles.find(v=>String(v.id)===String(vehicleId))||protocolVehicles[0]||availableVehicles.find(v=>String(v.id)===String(vehicleId))||availableVehicles[0];const selectedCommand=profile.commands.find(([label,value])=>label===commandKey)||profile.commands[0];useEffect(()=>{if(vehicle&&!protocolVehicles.some(v=>String(v.id)===String(vehicleId)))setVehicleId(vehicle.id)},[protocol,vehicle?.id]);useEffect(()=>{setCommandKey(profile.commands[0]?.[0]||'');setParams('')},[protocol]);const loadHistory=()=>vehicle?api.commandHistory(vehicle.id).then(x=>setHistory(Array.isArray(x)?x:[])).catch(()=>setHistory([])):Promise.resolve();useEffect(()=>{loadHistory()},[vehicle?.id]);const chooseProtocol=e=>{setProtocol(e.target.value);setMessage('')};async function send(){if(!vehicle)return;if(!commandOnline(vehicle))return setMessage('Tracker is offline. GPRS commands are available after it reconnects.');const value=selectedCommand?.[1]||params.trim();if(!value)return setMessage('Choose a command template or enter its parameters.');const text=value.includes('{params}')?value.replace('{params}',params.trim()):params.trim()?`${value} ${params.trim()}`:value;setBusy(true);setMessage('');try{const r=await api.sendCommand(vehicle.id,text);setMessage(r.message||'Command queued for device delivery.');toast?.(r.message||'Command queued.');setParams('');await loadHistory()}catch(e){setMessage(e.message)}finally{setBusy(false)}}const shownHistory=history.filter(row=>{const status=String(row.status||row.kind||'').toLowerCase();return(!statusFilter||status.includes(statusFilter.toLowerCase()))&&(!historyProtocol||String(row.protocol||vehicle?.protocol||'').toLowerCase().includes(historyProtocol.toLowerCase()))&&(!dateRange||dateRange==='all'||(dateRange==='today'&&new Date(row.time).toDateString()===new Date().toDateString()))});return <section className="page commandsPage referenceCommandsPage"><PageHead title="Device Commands" subtitle="Send commands to your devices quickly and easily." actions={<button className="commandHelp"><Info/>Help</button>}/><div className="commandsReferenceCard"><div className="commandsReferenceGrid"><div className="commandStep"><h3><span>1.</span> Select Protocol</h3><select value={protocol} onChange={chooseProtocol}>{protocolOptions.map(x=><option key={x.value} value={x.value}>{x.label}</option>)}</select><div className="commandProtocolList">{protocolOptions.map(x=><button type="button" key={x.value} className={protocol===x.value?'active':''} onClick={()=>chooseProtocol({target:{value:x.value}})}><x.icon/>{x.label}</button>)}</div></div><div className="commandStep"><h3><span>2.</span> Select Vehicle</h3><select value={vehicle?.id||''} onChange={e=>setVehicleId(e.target.value)} disabled={!protocolVehicles.length}><option value="">Search vehicle or IMEI...</option>{protocolVehicles.map(v=><option key={v.id} value={v.id}>{v.name} · {v.imei||'No IMEI'}</option>)}</select><div className="commandVehicleList">{protocolVehicles.map(v=><button type="button" key={v.id} className={String(vehicle?.id)===String(v.id)?'active':''} onClick={()=>setVehicleId(v.id)}><Car/><span><b><span className="mapVehicleName">{v.name}</span><em className="mapVehicleBadge">{mapStatus(v,company?.settings).group==='moving'?'Running':stateLabel(mapStatus(v,company?.settings).group)}</em></b><small>{v.imei||'No IMEI'}</small></span><em className={commandOnline(v)?'':'offline'}>{commandOnline(v)?'Online':'Offline'}</em></button>)}</div>{!protocolVehicles.length&&<p className="commandNoItems">No vehicles use this protocol.</p>}</div><div className="commandStep"><h3><span>3.</span> Select Command</h3><select value={selectedCommand?.[0]||''} onChange={e=>setCommandKey(e.target.value)} disabled={!profile.commands.length}><option value="">Choose a command</option>{profile.commands.map(([label])=><option key={label} value={label}>{label}</option>)}</select><div className="commandCommandList">{profile.commands.map(([label,value])=><button type="button" key={label} className={selectedCommand?.[0]===label?'active':''} onClick={()=>setCommandKey(label)}><Send/>{label}<small>{value}</small></button>)}</div>{!profile.commands.length&&<p className="commandNoItems">Use the raw command field below for this protocol.</p>}</div><div className="commandStep commandParameters"><h3><span>4.</span> Parameters (if required)</h3><textarea value={params} onChange={e=>setParams(e.target.value)} placeholder={selectedCommand?.[1]||'Enter parameters (e.g. number, time, etc.)'} rows="8"/><button className="primary commandSendButton" disabled={busy||!vehicle||!commandOnline(vehicle)||(!selectedCommand?.[1]&&!params.trim())} onClick={send}><Send/>{busy?'Sending…':'Send Command'}</button>{message&&<p className="gprsCommandMessage" role="status">{message}</p>}</div></div></div><section className="commandHistory referenceCommandHistory"><div className="referenceHistoryHeading"><div><h2><ClipboardList/>Command History</h2><small>Device replies and delivery status are shown here.</small></div><div className="referenceHistoryFilters"><select value={dateRange} onChange={e=>setDateRange(e.target.value)}><option value="">Select date range</option><option value="today">Today</option><option value="all">All time</option></select><select value={historyProtocol} onChange={e=>setHistoryProtocol(e.target.value)}><option value="">All protocols</option>{protocolOptions.map(x=><option key={x.value} value={x.value}>{x.label}</option>)}</select><select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="">All status</option><option value="success">Success</option><option value="pending">Pending</option><option value="failed">Failed</option></select><button type="button" onClick={loadHistory}><RefreshCw/></button></div></div><div className="referenceHistoryTable"><div className="referenceHistoryRow referenceHistoryHeader"><span>#</span><span>Date & Time</span><span>Vehicle</span><span>Protocol</span><span>Command</span><span>Parameters</span><span>Response</span><span>Status</span></div>{shownHistory.length?shownHistory.map((row,i)=><div className="referenceHistoryRow" key={row.id||`${row.time}-${i}`}><span>{i+1}</span><time>{new Date(row.time).toLocaleString()}</time><span><b>{vehicle?.name||'—'}</b><small>{vehicle?.imei||''}</small></span><span>{vehicle?.protocol||'—'}</span><span>{row.commandName||'GPRS command'}</span><span>{row.kind==='reply'?'—':String(row.content||'—')}</span><span>{row.kind==='reply'?String(row.content||'Device reply'):'—'}</span><span className={row.kind==='reply'?'historySuccess':'historyPending'}>{row.kind==='reply'?'Success':row.status||'Pending'}</span></div>):<div className="referenceHistoryEmpty">No command requests or device replies yet.</div>}</div></section></section>}function VehicleLiveDetails({v,onHistory,onSensors,onCommands,onMap}){const p=v?.position,a=p?.attributes||{},ign=ignitionState(p),battery=attr(p,'batteryLevel','battery'),fuel=attr(p,'fuel'),gsm=attr(p,'rssi','gsm','signal'),gps=p?((p.valid===false)?'Invalid':'Fixed'):'Not available';return <div className="vehicleDrawer"><div className="vehHead"><span className="bigCat"><VehicleImage v={v}/></span><div><h2>{v.name}</h2><p>{v.make} {v.model} • {v.category||'Vehicle'}</p></div><Pill type={v.state==='offline'?'bad':'ok'}>{stateLabel(v.state)}</Pill></div><div className="detailTabs"><button className="active">Live</button><button onClick={onHistory}>Playback</button><button onClick={onSensors}>Sensors</button><button onClick={onCommands}>Commands</button></div><div className="teleGrid"><div><Gauge/><span><small>Speed</small><b>{v.speed} km/h</b></span></div><div><Power/><span><small>Ignition</small><b>{boolText(ign)}</b></span></div><div><span><small>Engine</small><EngineIndicator value={engineState(p)} source={p?.telemetry?.engineSource}/><StopDuration position={p}/></span></div><div><Signal/><span><small>GPS Signal</small><b>{gps}</b></span></div><div><BatteryCharging/><span><small>Vehicle Battery</small><b>{battery??'Not available'}</b></span></div><div><Zap/><span><small>GSM</small><b>{gsm??'Not available'}</b></span></div></div><div className="infoList"><p><UserRound/><span>Driver</span><b>{v.driverName&&v.driverName!=='Not identified'?v.driverName:'—'}</b></p><p><Clock3/><span>Last Communication</span><b>{communicationAgeLabel(v)}</b></p><p><MapPin/><span>Location</span><b><Address position={p}/></b></p><p><Fuel/><span>Fuel</span><b>{fuel??'Not available'}</b></p></div><div className="drawerActions"><button className="primary" onClick={onMap}><Navigation/>Follow</button><button onClick={onHistory}><History/>Playback</button><button onClick={onCommands}><Send/>Command</button></div></div>}

const CUSTOM_COMMAND_KEY='__custom_command__';
function commandDraftError(value,{custom=false,protocol='other'}={}){
  if(!String(value||'').trim())return 'Enter a command first.';
  if(String(value).length>400)return 'Command is limited to 400 characters.';
  if(/[\u0000-\u001f\u007f-\u009f]/.test(String(value)))return 'Commands must be one line and cannot contain control characters.';
  if(custom&&protocol==='gt06'&&!String(value).endsWith('#'))return 'GT06 / H9 custom commands must end with #.';
  return '';
}
function commandHistoryStatus(row){
  const status=String(row?.status||'').toLowerCase();
  if(row?.kind==='reply'||status==='reply_received'||status==='received')return 'Reply received';
  if(status==='failed')return 'Failed';
  if(status==='queued')return 'Queued';
  if(status==='submitting')return 'Submitting';
  return 'Submitted';
}
function DeviceGprsCommandControl({vehicle,company,toast}){
  const[command,setCommand]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
  const allowed=company?.permissions?.Commands!==false;
  const family=/gt06|h9|gx06/i.test([vehicle?.protocol,vehicle?.deviceModel,vehicle?.model].filter(Boolean).join(' '))?'gt06':'other';
  const validation=commandDraftError(command,{custom:true,protocol:family});
  async function send(){
    if(validation)return setMessage(validation);
    setBusy(true);setMessage('');
    try{const r=await api.sendCommand(vehicle.id,{command,mode:'custom',label:'Custom Command',protocol:family});setMessage(r.message||'Custom Command queued for device delivery.');setCommand('');toast?.(r.message||'Custom Command queued.')}catch(e){setMessage(e.message)}finally{setBusy(false)}
  }
  return <section className="gprsCommandControl"><div className="gprsCommandHead"><div><h3><Send/>Custom Command</h3><p>Send the exact raw payload through this device connection.</p></div><span>{vehicle.protocol||'GT06'}</span></div><textarea value={command} onChange={e=>setCommand(e.target.value)} placeholder={family==='gt06'?'Example: TIMER,30,300#':'Enter the exact manufacturer command'} rows="3" maxLength="400" disabled={busy||!allowed}/><div className="commandReview"><dl><div><dt>Vehicle</dt><dd>{vehicle.name}</dd></div><div><dt>IMEI</dt><dd>{vehicle.imei||'—'}</dd></div><div><dt>Protocol</dt><dd>{vehicle.protocol||'GT06'}</dd></div><div className="commandReviewPayload"><dt>Exact payload</dt><dd><code>{command||'—'}</code></dd></div></dl></div>{command&&validation&&<p className="commandValidationMessage">{validation}</p>}<div className="gprsCommandActions"><small>{allowed?'One line, maximum 400 characters. Sent exactly as typed.':'Commands permission is disabled for this account.'}</small><button className="primary" disabled={busy||!allowed||Boolean(validation)} onClick={send}>{busy?'Sending…':'Send Custom Command'}</button></div>{message&&<p className="gprsCommandMessage" role="status">{message}</p>}</section>;
}
GprsCommandControl=DeviceGprsCommandControl;
function DeviceCommandsPage({vehicles,company,toast,userRole,store,setStore}){
  const availableVehicles=vehicles.filter(v=>!v.expired&&v.liveAccess!==false);
  const protocolOptions=[
    {value:'gt06',label:'GT06 / H9 / GX06',icon:Radio,commands:[['Get Position (Single)','STATUS#'],['Start Live Tracking','TRACK,1#'],['Stop Live Tracking','TRACK,0#'],['Engine On (Immobilizer)','RELAY,1#'],['Engine Off (Immobilizer)','RELAY,0#'],['Enable SOS Alarm','SOS,1#']]},
    {value:'teltonika',label:'Teltonika (FMB/FMC)',icon:Radio,commands:commandTemplates.teltonika},
    {value:'vylion',label:'Vylion / Viyon',icon:Zap,commands:[]},
    {value:'concox',label:'Concox',icon:Radio,commands:[]},
    {value:'queclink',label:'Queclink',icon:Radio,commands:[]},
    {value:'other',label:'Other',icon:Settings,commands:[]}
  ];
  const protocolText=v=>[v?.protocol,v?.deviceModel,v?.deviceModelId,v?.model,v?.device?.name,v?.local?.protocol,v?.local?.deviceModel].filter(Boolean).join(' ').toLowerCase();
  const protocolFamily=v=>{const p=protocolText(v);return /teltonika|fmb|fmc/.test(p)?'teltonika':/gt06|h9|gx06/.test(p)?'gt06':/vylion|viyon/.test(p)?'vylion':/concox/.test(p)?'concox':/queclink/.test(p)?'queclink':'other'};
  const commandOnline=v=>String(v?.device?.status||'').toLowerCase()==='online';
  const[protocol,setProtocol]=useState(()=>protocolFamily(availableVehicles[0])||'gt06');
  const[vehicleId,setVehicleId]=useState(availableVehicles[0]?.id||'');
  const[commandKey,setCommandKey]=useState('');
  const[params,setParams]=useState('');
  const[customDrafts,setCustomDrafts]=useState({});
  const[customName,setCustomName]=useState('');
  const[history,setHistory]=useState([]);
  const[dateRange,setDateRange]=useState('');
  const[historyProtocol,setHistoryProtocol]=useState('');
  const[statusFilter,setStatusFilter]=useState('');
  const[busy,setBusy]=useState(false);
  const[message,setMessage]=useState('');
  const[allowed,setAllowed]=useState(userRole!=='company_user');
  const profile=protocolOptions.find(x=>x.value===protocol)||protocolOptions[0];
  const protocolVehicles=availableVehicles.filter(v=>protocolFamily(v)===protocol);
  const vehicle=protocolVehicles.find(v=>String(v.id)===String(vehicleId))||protocolVehicles[0]||availableVehicles.find(v=>String(v.id)===String(vehicleId))||availableVehicles[0];
  const isCustom=commandKey===CUSTOM_COMMAND_KEY||!profile.commands.length;
  const selectedCommand=isCustom?null:profile.commands.find(([label])=>label===commandKey)||profile.commands[0];
  const customDraft=vehicle?String(customDrafts[String(vehicle.id)]||''):'';
  const savedCustomCommands=(store?.savedCustomCommands||[]).filter(row=>String(row.companyId)===String(company?.id)&&String(row.vehicleId)===String(vehicle?.id));
  const presetValue=selectedCommand?.[1]||'';
  const payload=isCustom?customDraft:presetValue.includes('{params}')?presetValue.replace('{params}',params.trim()):params.trim()?`${presetValue} ${params.trim()}`:presetValue;
  const payloadError=commandDraftError(payload,{custom:isCustom,protocol:protocolFamily(vehicle)});
  const commandLabel=isCustom?'Custom Command':selectedCommand?.[0]||'';
  useEffect(()=>{let active=true;if(userRole!=='company_user'){setAllowed(true);return()=>{active=false}}api.me().then(user=>{if(active)setAllowed(user?.metadata?.permissions?.Commands===true)}).catch(()=>{if(active)setAllowed(false)});return()=>{active=false}},[userRole]);
  useEffect(()=>{if(vehicle&&!protocolVehicles.some(v=>String(v.id)===String(vehicleId)))setVehicleId(vehicle.id)},[protocol,vehicle?.id]);
  useEffect(()=>{setCommandKey(profile.commands[0]?.[0]||CUSTOM_COMMAND_KEY);setParams('');setMessage('')},[protocol]);
  useEffect(()=>{setParams('');setMessage('')},[vehicle?.id]);
  const loadHistory=()=>vehicle?api.commandHistory(vehicle.id).then(x=>setHistory(Array.isArray(x)?x:[])).catch(()=>setHistory([])):Promise.resolve();
  useEffect(()=>{loadHistory()},[vehicle?.id]);
  const chooseProtocol=value=>{setProtocol(value);setMessage('')};
  const setCustomDraft=value=>{if(!vehicle)return;setCustomDrafts(drafts=>({...drafts,[String(vehicle.id)]:value}))};
  async function saveCustomCommand(){
    if(!vehicle||!allowed||!isCustom||payloadError)return;
    const name=customName.trim()||payload.trim().slice(0,48);
    const existing=savedCustomCommands.find(row=>row.command===payload);
    const next=existing?updateRow(store,'savedCustomCommands',existing.id,{name}):addRow(store,'savedCustomCommands',{companyId:company.id,vehicleId:String(vehicle.id),name,command:payload});
    const saved=await setStore(next);
    if(saved){setCustomName('');setMessage('Custom command saved for this vehicle.')}else setMessage('Could not save the custom command.');
  }
  async function removeCustomCommand(row){
    if(!allowed)return;
    const saved=await setStore(deleteRow(store,'savedCustomCommands',row.id));
    if(saved)setMessage('Saved custom command removed.');else setMessage('Could not remove the saved command.');
  }
  async function send(){
    if(!vehicle)return;
    if(!allowed)return setMessage('Commands permission is disabled for this account.');
    if(!commandOnline(vehicle))return setMessage('Tracker is offline. GPRS commands are available after it reconnects.');
    if(payloadError)return setMessage(payloadError);
    setBusy(true);setMessage('');
    try{
      const r=await api.sendCommand(vehicle.id,{command:payload,mode:isCustom?'custom':'preset',label:commandLabel,protocol:protocolFamily(vehicle)});
      setMessage(r.message||commandLabel+' queued for device delivery.');
      toast?.(r.message||commandLabel+' queued.');
      if(!isCustom)setParams('');
      await loadHistory();
    }catch(e){setMessage(e.message)}finally{setBusy(false)}
  }
  const shownHistory=history.filter(row=>{
    const status=commandHistoryStatus(row).toLowerCase().replace(' ','_');
    return(!statusFilter||status===statusFilter)&&(!historyProtocol||String(row.protocol||vehicle?.protocol||'').toLowerCase().includes(historyProtocol.toLowerCase()))&&(!dateRange||dateRange==='all'||dateRange==='today'&&new Date(row.time).toDateString()===new Date().toDateString());
  });
  const ready=!busy&&allowed&&vehicle&&commandOnline(vehicle)&&!payloadError;
  return <section className="page commandsPage referenceCommandsPage">
    <PageHead title="Device Commands" subtitle="Use a verified preset or send one exact custom payload to a selected tracker." actions={<button className="commandHelp"><Info/>Help</button>}/>
    <div className="commandsReferenceCard"><div className="commandsReferenceGrid">
      <div className="commandStep"><h3><span>1.</span> Select Protocol</h3><select value={protocol} onChange={e=>chooseProtocol(e.target.value)}>{protocolOptions.map(x=><option key={x.value} value={x.value}>{x.label}</option>)}</select><div className="commandProtocolList">{protocolOptions.map(x=><button type="button" key={x.value} className={protocol===x.value?'active':''} onClick={()=>chooseProtocol(x.value)}><x.icon/>{x.label}</button>)}</div></div>
      <div className="commandStep"><h3><span>2.</span> Select Vehicle</h3><select value={vehicle?.id||''} onChange={e=>setVehicleId(e.target.value)} disabled={!protocolVehicles.length}><option value="">Search vehicle or IMEI...</option>{protocolVehicles.map(v=><option key={v.id} value={v.id}>{v.name} · {v.imei||'No IMEI'}</option>)}</select><div className="commandVehicleList">{protocolVehicles.map(v=><button type="button" key={v.id} className={String(vehicle?.id)===String(v.id)?'active':''} onClick={()=>setVehicleId(v.id)}><Car/><span><b><span className="mapVehicleName">{v.name}</span><em className="mapVehicleBadge">{mapStatus(v,company?.settings).group==='moving'?'Running':stateLabel(mapStatus(v,company?.settings).group)}</em></b><small>{v.imei||'No IMEI'}</small></span><em className={commandOnline(v)?'':'offline'}>{commandOnline(v)?'Online':'Offline'}</em></button>)}</div>{!protocolVehicles.length&&<p className="commandNoItems">No vehicles use this protocol.</p>}</div>
      <div className="commandStep"><h3><span>3.</span> Select Command</h3><select value={isCustom?CUSTOM_COMMAND_KEY:selectedCommand?.[0]||''} onChange={e=>setCommandKey(e.target.value)}><option value="">Choose a command</option>{profile.commands.map(([label])=><option key={label} value={label}>{label}</option>)}<option value={CUSTOM_COMMAND_KEY}>Custom Command</option></select><div className="commandCommandList">{profile.commands.map(([label,value])=><button type="button" key={label} className={!isCustom&&selectedCommand?.[0]===label?'active':''} onClick={()=>setCommandKey(label)}><Send/>{label}<small>{value}</small></button>)}<button type="button" className={isCustom?'active customCommandChoice':'customCommandChoice'} onClick={()=>setCommandKey(CUSTOM_COMMAND_KEY)}><Send/>Custom Command<small>Exact raw payload</small></button></div>{!profile.commands.length&&<p className="commandNoItems">This protocol has no default presets. Enter a Custom Command.</p>}</div>
      <div className="commandStep commandParameters">
        <h3><span>4.</span> {isCustom?'Custom Command':'Parameters (if required)'}</h3>
        <textarea value={isCustom?customDraft:params} onChange={e=>isCustom?setCustomDraft(e.target.value):setParams(e.target.value)} placeholder={isCustom?(protocolFamily(vehicle)==='gt06'?'Example: TIMER,30,300#':'Enter the exact manufacturer command'):(selectedCommand?.[1]||'Enter parameters if required')} rows="8" maxLength="400" disabled={busy||!allowed}/>
        <small className="commandInputHelp">{isCustom?'Sent exactly as typed. One line, maximum 400 characters.':'The selected preset stays unchanged; optional parameters are appended.'}</small>
        {payload&&payloadError&&<p className="commandValidationMessage">{payloadError}</p>}
        {isCustom&&<div className="savedCustomCommandEditor">
          <label>Save for this vehicle<input value={customName} onChange={e=>setCustomName(e.target.value)} placeholder="Command name (optional)" maxLength="80" disabled={busy||!allowed}/></label>
          <button type="button" onClick={saveCustomCommand} disabled={busy||!allowed||Boolean(payloadError)}>Save Custom Command</button>
          {!!savedCustomCommands.length&&<div className="savedCustomCommandList"><strong>Saved custom commands</strong>{savedCustomCommands.map(row=><div className="savedCustomCommand" key={row.id}><button type="button" onClick={()=>{setCustomDraft(row.command);setCustomName(row.name||'');setCommandKey(CUSTOM_COMMAND_KEY)}} disabled={busy||!allowed} title={row.command}><b>{row.name||row.command}</b><small>{row.command}</small></button><button type="button" className="savedCustomCommandRemove" onClick={()=>removeCustomCommand(row)} disabled={busy||!allowed} aria-label={`Remove ${row.name||'saved command'}`}><Trash2/></button></div>)}</div>}
        </div>}
        <div className="commandReview"><h4>Review before sending</h4><dl><div><dt>Vehicle</dt><dd>{vehicle?.name||'—'}</dd></div><div><dt>IMEI</dt><dd>{vehicle?.imei||'—'}</dd></div><div><dt>Protocol</dt><dd>{vehicle?.protocol||profile.label}</dd></div><div className="commandReviewPayload"><dt>Exact payload</dt><dd><code>{payload||'—'}</code></dd></div></dl></div>
        <button className="primary commandSendButton" disabled={!ready} onClick={send}><Send/>{busy?'Sending…':isCustom?'Send Custom Command':'Send Preset Command'}</button>
        {!allowed&&<p className="commandValidationMessage">Commands permission is disabled for this account.</p>}{message&&<p className="gprsCommandMessage" role="status">{message}</p>}
      </div>
    </div></div>
    <section className="commandHistory referenceCommandHistory"><div className="referenceHistoryHeading"><div><h2><ClipboardList/>Command History</h2><small>Queued and submitted requests are separate from replies received from the tracker.</small></div><div className="referenceHistoryFilters"><select value={dateRange} onChange={e=>setDateRange(e.target.value)}><option value="">Select date range</option><option value="today">Today</option><option value="all">All time</option></select><select value={historyProtocol} onChange={e=>setHistoryProtocol(e.target.value)}><option value="">All protocols</option>{protocolOptions.map(x=><option key={x.value} value={x.value}>{x.label}</option>)}</select><select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="">All status</option><option value="queued">Queued</option><option value="submitted">Submitted</option><option value="reply_received">Reply received</option><option value="failed">Failed</option></select><button type="button" onClick={loadHistory}><RefreshCw/></button></div></div><div className="referenceHistoryTable"><div className="referenceHistoryRow referenceHistoryHeader"><span>#</span><span>Date & Time</span><span>Vehicle</span><span>Protocol</span><span>Command</span><span>Parameters</span><span>Response</span><span>Status</span></div>{shownHistory.length?shownHistory.map((row,i)=>{const status=commandHistoryStatus(row);return <div className="referenceHistoryRow" key={row.id||`${row.time}-${i}`}><span>{i+1}</span><time>{new Date(row.time).toLocaleString()}</time><span><b>{vehicle?.name||'—'}</b><small>{vehicle?.imei||''}</small></span><span>{row.protocol||vehicle?.protocol||'—'}</span><span>{row.commandName||'GPRS command'}</span><span>{row.kind==='reply'?'—':String(row.content||'—')}</span><span>{row.kind==='reply'?String(row.content||'Device reply'):'—'}</span><span className={status==='Failed'?'historyFailed':status==='Reply received'?'historyReply':'historyPending'}>{status}</span></div>}):<div className="referenceHistoryEmpty">No command requests or device replies yet.</div>}</div></section>
  </section>;
}
CommandsPage=DeviceCommandsPage;

function formatLiveDistance(value){
  const n=Number(value);
  if(!Number.isFinite(n)||n<0)return'Not available';
  const km=n>100000? n/1000 : n;
  return `${km.toFixed(2)} km`;
}

function liveSensorValue(value,yes='On',no='Off'){
  if(value===true)return yes;
  if(value===false)return no;
  return value==null?'Not available':String(value);
}

function liveSensorFlag(value){
  if(value===true||value===1)return true;
  const text=String(value??'').trim().toLowerCase();
  return ['1','true','on','yes','active','worn','fastened','connected'].includes(text);
}

function liveSensorLabel(key){
  return String(key||'Sensor').replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/[_-]+/g,' ').replace(/^./,letter=>letter.toUpperCase());
}

function liveSensorDisplay(value,unit=''){
  if(value===true)return'On';
  if(value===false)return'Off';
  if(value==null||value===''||value===-1||value==='-1')return'—';
  if(typeof value==='object'){try{return JSON.stringify(value)}catch{return String(value)}}
  return `${String(value)}${unit?' '+unit:''}`;
}

function liveSensorRows(vehicle,store){
  const p=vehicle?.position||{},rows=[],seen=new Set();
  const add=(key,label,value,unit='')=>{const id=String(key||label).toLowerCase();if(seen.has(id))return;seen.add(id);rows.push({key:id,label,value:liveSensorDisplay(value,unit)});};
  const configured=(store?.sensorConfigs||[]).filter(sensor=>String(sensor.vehicleId)===String(vehicle?.id)&&sensor.enabled!==false&&!/engine\s*\(\s*voltage\s*\)/i.test(sensor.name||'')),normalized=x=>String(x||'').toLowerCase().replace(/[^a-z0-9]/g,''),configuredSignals=new Set(configured.flatMap(sensor=>[sensor.sourceKey,sensor.parameterName,sensor.name]).map(normalized).filter(Boolean));
  const sameSignal=(a,b)=>a===b||(a.length>=5&&b.length>=5&&(a.includes(b)||b.includes(a)));
  for(const sensor of configured)add('sensor:'+String(sensor.id||sensor.name),sensor.name||sensor.sourceKey||'Sensor',sensorReading({...p,current_driver:p.current_driver||vehicle.currentDriver||vehicle.current_driver},sensor));
  for(const mapping of p.mapped_io||vehicle?.mapped_io||[]){const signals=[mapping.function,mapping.name,mapping.sourceKey].map(normalized).filter(Boolean);const aliases=signals.flatMap(x=>x==='seatbelt'?['seatbelt','seatbeltsensor']:x==='driverid'||x==='driveridentifier'?['driverid','driveridentifier','driveruniqueid','rfidibutton']:[]);if(!signals.concat(aliases).some(x=>[...configuredSignals].some(y=>sameSignal(x,y))))add('mapped:'+mapping.channel,mapping.name||mapping.channel,mapping.value,mapping.unit||'');}
  return rows;
}

function useSensorUpdatePulse(vehicleId,rows){
  const [active,setActive]=useState(false),previous=useRef({vehicleId:'',signature:''});
  const id=String(vehicleId??''),signature=JSON.stringify(rows.map(row=>[row.key,row.value]));
  useEffect(()=>{
    const before=previous.current;
    previous.current={vehicleId:id,signature};
    if(!id||before.vehicleId!==id||!before.signature||before.signature===signature){setActive(false);return;}
    setActive(true);
    const timer=setTimeout(()=>setActive(false),900);
    return()=>clearTimeout(timer);
  },[id,signature]);
  return active;
}

function LiveVehiclePanel({vehicle,company,store,mapAccess,onClose}){
  const [collapsed,setCollapsed]=useState(false);
  const p=vehicle?.position;
  const ignition=ignitionState(p),engine=engineState(p);
  const sensorRows=liveSensorRows(vehicle,store);
  const sensorUpdate=useSensorUpdatePulse(vehicle?.id,sensorRows);
  if(!vehicle)return null;
  const status=mapStatus(vehicle,company?.settings||{}),displayState=status.group||status.operating||vehicle.state||'offline';
  const lat=Number(p?.latitude),lng=Number(p?.longitude),hasLocation=Number.isFinite(lat)&&Number.isFinite(lng),mapillaryUrl=hasLocation?`https://www.mapillary.com/app/?lat=${lat}&lng=${lng}&z=17`:'';
  return <aside className={`liveVehiclePanel ${collapsed?'isCollapsed':''}`} aria-label={`Live details for ${vehicle.name}`}>
      <div className="liveVehiclePanelHeader">
      <div className="liveVehiclePanelTitle"><strong>{vehicle.name||'Vehicle'}</strong><span className={`liveVehiclePanelStatus status-${displayState}`} style={displayState==='idle'?{borderRadius:'8px'}:undefined}><i/>{stateLabel(displayState)}</span><LiveSensorIcons position={p} ignition={ignition} engine={engine}/></div>
      <div className="liveVehiclePanelActions"><button type="button" className="liveVehiclePanelToggle" aria-label={collapsed?'Show vehicle details':'Hide vehicle details'} aria-expanded={!collapsed} onClick={()=>setCollapsed(x=>!x)}>{collapsed?<ChevronDown/>:<ChevronUp/>}</button>{onClose&&<button type="button" className="liveVehiclePanelClose" aria-label="Close selected vehicle" title="Close selected vehicle" onClick={onClose}><X/></button>}</div>
    </div>
    <div className={`liveVehiclePanelBody ${collapsed?'isCollapsed':''}`} aria-hidden={collapsed} inert={collapsed}><div className="liveVehiclePanelGrid">
      <section className="livePanelCard livePanelVehicleCard"><h3>{vehicle.name||'Vehicle'}</h3><div className="livePanelVehicleImage"><VehicleImage v={vehicle}/></div><div className="livePanelTags"><span>{vehicle.category||'Vehicle'}</span><span>{vehicle.plate||'No plate'}</span></div></section>
      <section className="livePanelCard livePanelDetails"><h3><Navigation/>Vehicle details</h3><dl><div className="livePanelAddressRow"><dt>Address</dt><dd><Address position={p}/></dd></div><div><dt>Last communication</dt><dd>{latestCommunicationTime(vehicle)?fmtDateTime(latestCommunicationTime(vehicle)):'No data'}</dd></div><div><dt>Position time</dt><dd>{p?fmtDateTime(p.serverTime||p.deviceTime||p.fixTime):'No data'}</dd></div><div><dt>Stop duration</dt><dd><StopDuration position={p} showLabel={false}/></dd></div><div><dt>Driver</dt><dd>{vehicle.driverName&&vehicle.driverName!=='Not identified'?vehicle.driverName:'—'}</dd></div></dl></section>
      <section className={`livePanelCard livePanelSensors ${sensorUpdate?'hasSensorUpdate':''}`}><h3><Radio/>Sensors <span className="liveSensorCount">{sensorRows.length}</span></h3><div className="livePanelSensorScroll">{sensorRows.length?<dl>{sensorRows.map(row=><div key={row.key}><dt>{row.label}</dt><dd title={row.value}>{row.value}</dd></div>)}</dl>:<p className="liveSensorEmpty">No sensors assigned to this vehicle.</p>}</div></section>
      <section className="livePanelCard livePanelStreet"><h3><MapIcon/>Street imagery</h3><div className="liveStreetPreview"><MapPin/></div>{mapillaryUrl&&mapAccess?.mapillary!==false?<div className="liveStreetLinks"><a href={mapillaryUrl} target="_blank" rel="noreferrer">Mapillary <span aria-hidden="true">↗</span></a></div>:<span className="liveStreetUnavailable">Location unavailable</span>}</section>
    </div></div>
  </aside>
}
function VehicleClusterMarker({group,onReveal,compact=false}){
  const map=useMap();
  const ids=group.items.map(vehicle=>vehicle.id).sort().join('-');
  const markerSize=compact?36:44;
  const icon=L.divIcon({
    className:'vehicle-cluster-marker-wrap',
    html:`<div class="vehicle-cluster-marker${compact?' compact':''}"><span>${group.items.length}</span></div>`,
    iconSize:[markerSize,markerSize],
    iconAnchor:[markerSize/2,markerSize/2]
  });
  return <Marker
    key={`cluster-${ids}`}
    position={[group.center.lat,group.center.lng]}
    icon={icon}
    eventHandlers={{click:()=>{
      const locations=group.items.map(vehicle=>[
        Number(vehicle.position.latitude),
        Number(vehicle.position.longitude)
      ]);
      const bounds=L.latLngBounds(locations);
      if(!bounds.isValid())return;
      let finished=false;
      const reveal=()=>{
        if(finished)return;
        finished=true;
        onReveal?.(`cluster-${ids}`,map,group.items);
      };
      map.once('moveend',reveal);
      const samePoint=locations.every(([lat,lng])=>lat===locations[0][0]&&lng===locations[0][1]);
      if(samePoint){
        const zoom=Math.min(17,Math.max((map.getZoom?.()||11)+3,15));
        map.flyTo(bounds.getCenter(),zoom,{duration:.9,easeLinearity:.25});
      }else{
        map.flyToBounds(bounds,{padding:[110,110],maxZoom:17,duration:.9,easeLinearity:.25});
      }
      window.setTimeout(reveal,1100);
    }}}
  />;
}

function VehicleMapDetailsPopup({vehicle,settings={}}){
  const p=vehicle?.position||{};
  const presentation=mapStatus(vehicle,settings);
  const time=p.serverTime||p.deviceTime||p.fixTime;
  const branding=readGlobalBranding()||{};
  const timeDate=time?new Date(time):null;
  const dateParts=timeDate&&Number.isFinite(timeDate.getTime())?new Intl.DateTimeFormat('en-GB',{
    timeZone:branding.timezone||settings?.timezone||'Asia/Qatar',
    year:'numeric',month:'2-digit',day:'2-digit',
    hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'
  }).formatToParts(timeDate):[];
  const datePart=type=>dateParts.find(part=>part.type===type)?.value||'';
  const timeText=dateParts.length?datePart('year')+'-'+datePart('month')+'-'+datePart('day')+' '+datePart('hour')+':'+datePart('minute')+':'+datePart('second'):'Not available';
  const stopValue=p.telemetry?.ignitionOffSince;
  const stopSince=typeof stopValue==='number'?stopValue:typeof stopValue==='string'&&/^\\d+$/.test(stopValue)?Number(stopValue):Date.parse(stopValue||'');
  const now=Date.now();
  const elapsedSeconds=stoppedAgo(p,now)&&Number.isFinite(stopSince)?Math.floor(Math.max(0,now-stopSince)/1000):null;
  const stopText=elapsedSeconds==null?'—':String(Math.floor(elapsedSeconds/3600)).padStart(3,'0')+':'+String(Math.floor(elapsedSeconds%3600/60)).padStart(2,'0')+':'+String(elapsedSeconds%60).padStart(2,'0');
  const addressValue=vehicle?.address||p.address||vehicle?.metadata?.address;
  const address=typeof addressValue==='string'?addressValue:addressValue?.label||'Not available';
  const lat=Number(p.latitude),lng=Number(p.longitude);
  const position=p.latitude!=null&&p.longitude!=null&&Number.isFinite(lat)&&Number.isFinite(lng)?lat.toFixed(6)+'°, '+lng.toFixed(6)+'°':'Not available';
  const speedValue=p.speed??vehicle?.speed;
  const speed=speedValue==null?'Not available':kmh({speed:speedValue})+' kph';
  const altitude=p.altitude==null?'Not available':Number(p.altitude).toFixed(0)+' m';
  const heading=p.course??vehicleHeading(vehicle);
  const driver=vehicle?.driverName&&vehicle.driverName!=='Not identified'?vehicle.driverName:vehicle?.current_driver?.name||'—';
  const model=vehicle?.deviceModel||vehicle?.device_model||vehicle?.model||vehicle?.metadata?.deviceModel||'—';
  const statusClass=['moving','idle','parked','stopped','offline'].includes(presentation.group)?presentation.group:'';
  const statusLabel={moving:'Moving',idle:'Idle',parked:'Parked',stopped:'Stopped',offline:'Offline'}[statusClass]||'Status unavailable';
  const rows=[
    ['Address',address],
    ['Time',timeText],
    ['Stop duration',stopText],
    ['Position',position],
    ['Speed',speed],
    ['Altitude',altitude],
    ['Angle',heading==null?'Not available':Math.round(Number(heading))+'°'],
    ['Driver',driver],
    ['Model',model]
  ];
  return <div className="mapVehiclePopup">
    <div className="mapVehiclePopupHead">
      <span className={'mapVehiclePopupStatusDot '+statusClass} aria-hidden="true"/>
      <strong>{vehicle?.name||'Vehicle'}</strong>
      <span className={'mapVehiclePopupStatus '+statusClass}>{statusLabel}</span>
    </div>
    <div className="mapVehiclePopupBody">
      {rows.map(([label,value])=><div className={'mapVehiclePopupRow'+(label==='Stop duration'?' stopDurationRow':'')} key={label}>
        <span>{label}</span><b>{value}</b>
      </div>)}
    </div>
  </div>;
}
function DashboardMapViewport({vehicles,settings,fitRequest}){
  const map=useMap();
  const [zoom,setZoom]=useState(8);
  const [clusterReveal,setClusterReveal]=useState(null);
  const locatedVehicles=useMemo(()=>vehicles.filter(mapHasPosition),[vehicles]);
  const latestPoints=useRef([]);
  latestPoints.current=locatedVehicles.map(vehicle=>[Number(vehicle.position.latitude),Number(vehicle.position.longitude)]);
  const fitKey=locatedVehicles.map(vehicle=>String(vehicle.id??vehicle.imei??vehicle.name)).sort().join('|');
  const clusters=useMemo(()=>clusterVehicleRows(locatedVehicles,zoom),[locatedVehicles,zoom]);
  const revealedIds=new Set((clusterReveal?.items||[]).map(vehicle=>String(vehicle.id)));
  const remainingClusters=clusters.map(group=>{
    const items=group.items.filter(vehicle=>!revealedIds.has(String(vehicle.id)));
    if(!items.length)return null;
    if(items.length===group.items.length)return group;
    return{items,center:{
      lat:items.reduce((sum,vehicle)=>sum+Number(vehicle.position.latitude),0)/items.length,
      lng:items.reduce((sum,vehicle)=>sum+Number(vehicle.position.longitude),0)/items.length
    }};
  }).filter(Boolean);
  const singleMapVehicles=[...remainingClusters.filter(group=>group.items.length===1).map(group=>group.items[0]),...(clusterReveal?.items||[])];
  const revealVehicleCluster=(key,currentMap,items)=>{
    const group=items?.length?{items}:clusters.find(item=>`cluster-${item.items.map(vehicle=>vehicle.id).sort().join('-')}`===key);
    if(!group)return;
    const points=group.items.map(vehicle=>currentMap.latLngToLayerPoint([Number(vehicle.position.latitude),Number(vehicle.position.longitude)]));
    let closest=Infinity;
    for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++)closest=Math.min(closest,points[i].distanceTo(points[j]));
    const spiderfied=closest<76;
    const center=points.reduce((sum,point)=>L.point(sum.x+point.x/group.items.length,sum.y+point.y/group.items.length),L.point(0,0));
    const radius=Math.max(48,Math.min(72,group.items.length*18));
    const positions=Object.fromEntries(group.items.map((vehicle,index)=>{
      const source=[Number(vehicle.position.latitude),Number(vehicle.position.longitude)];
      const angle=-Math.PI/2+index*2*Math.PI/group.items.length;
      const display=spiderfied?currentMap.layerPointToLatLng(L.point(center.x+Math.cos(angle)*radius,center.y+Math.sin(angle)*radius)):{lat:source[0],lng:source[1]};
      return[String(vehicle.id),{source,display:[display.lat,display.lng]}];
    }));
    setClusterReveal({key,items:group.items,positions,spiderfied});
  };

  useEffect(()=>{
    const points=latestPoints.current;
    if(!points.length)return;
    const bounds=L.latLngBounds(points);
    if(!bounds.isValid())return;
    const requested=fitRequest>0;
    const samePoint=points.every(([lat,lng])=>lat===points[0][0]&&lng===points[0][1]);
    if(points.length===1||samePoint){map.setView(bounds.getCenter(),requested?15:10,{animate:requested});return}
    map.fitBounds(bounds,{padding:[36,36],maxZoom:requested?16:10,animate:requested});
  },[map,fitKey,fitRequest]);

  return <>
    <MapZoomTracker onZoomChange={setZoom}/>
    {clusterReveal?.spiderfied&&clusterReveal.items.map(vehicle=>{
      const point=clusterReveal.positions[String(vehicle.id)];
      return point?<Polyline key={`dashboard-cluster-leg-${vehicle.id}`} positions={[point.source,point.display]} pathOptions={{color:'#2587ef',weight:2,opacity:.7,dashArray:'4 5',interactive:false}}/>:null;
    })}
    {remainingClusters.filter(group=>group.items.length>1).map(group=><VehicleClusterMarker key={`dashboard-cluster-${group.items.map(vehicle=>vehicle.id).sort().join('-')}`} group={group} compact onReveal={revealVehicleCluster}/>) }
    {singleMapVehicles.map(vehicle=>{
      const position=vehicle.position;
      const presentation=mapStatus(vehicle,settings);
      const markerState=['untracked','offline','never'].includes(presentation.group)?presentation.group:presentation.operating;
      const revealedPosition=clusterReveal?.positions?.[String(vehicle.id)]?.display;
      return <SmoothMarker
        key={`dashboard-vehicle-${vehicle.id}`}
        fixTime={position.fixTime||position.deviceTime||position.serverTime}
        position={revealedPosition||[position.latitude,position.longitude]}
        icon={markerIcon(vehicle.category,markerState,vehicle.name,vehicle.speed,imageOf(vehicle),presentation.fresh,vehicleHeading(vehicle))}
      >
        <Popup className="invihaVehiclePopup" maxWidth={360}>
          <VehicleMapDetailsPopup vehicle={vehicle} settings={settings}/>
        </Popup>
      </SmoothMarker>;
    })}
  </>;
}

function MapAnchoredPopover({anchorRef,className,onClose,ariaLabel,children}){
  const popoverRef=useRef(null);
  const [placement,setPlacement]=useState({left:-1000,top:-1000,opensRight:false,pointerY:24});
  useLayoutEffect(()=>{
    const place=()=>{
      const anchor=anchorRef.current?.getBoundingClientRect();
      const panel=popoverRef.current?.getBoundingClientRect();
      if(!anchor||!panel)return;
      const leftSpace=anchor.left-10;
      const rightSpace=window.innerWidth-anchor.right-10;
      const opensRight=leftSpace<panel.width&&rightSpace>leftSpace;
      const left=opensRight
        ? Math.max(8,Math.min(anchor.right+10,window.innerWidth-panel.width-8))
        : Math.max(8,Math.min(anchor.left-panel.width-10,window.innerWidth-panel.width-8));
      const top=Math.max(8,Math.min(anchor.top+anchor.height/2-panel.height/2,window.innerHeight-panel.height-8));
      const pointerY=Math.max(14,Math.min(panel.height-14,anchor.top+anchor.height/2-top));
      setPlacement({left,top,opensRight,pointerY});
    };
    place();
    window.addEventListener('resize',place);
    window.addEventListener('scroll',place,true);
    const outside=event=>{
      if(popoverRef.current?.contains(event.target)||anchorRef.current?.contains(event.target))return;
      onClose();
    };
    const escape=event=>{
      if(event.key==='Escape'){onClose();anchorRef.current?.focus()}
    };
    document.addEventListener('pointerdown',outside,true);
    document.addEventListener('keydown',escape,true);
    return()=>{
      window.removeEventListener('resize',place);
      window.removeEventListener('scroll',place,true);
      document.removeEventListener('pointerdown',outside,true);
      document.removeEventListener('keydown',escape,true);
    };
  },[anchorRef,onClose]);
  return createPortal(<div ref={popoverRef} className={`mapAnchoredPopoverShell ${placement.opensRight?'opens-right':''}`} style={{left:placement.left,top:placement.top,'--map-pointer-y':`${placement.pointerY}px`}}>
    <div className={`mapAnchoredPopover ${className}`} role="dialog" aria-label={ariaLabel}>{children}</div>
  </div>,document.body);
}

function MapPage({vehicles,selected,setSelected,setPage,alerts,store,setStore,company,toast,userRole,userPermissions}){
 const mapRef=useRef(null);
 const [schoolLocationPreview]=useState(()=>{try{return JSON.parse(localStorage.getItem('inviha.schoolLocationPreview')||'null')}catch{return null}});
 const mapSelectionApplied=useRef(false);
 const mapConfig=useMapConfig(),availableMaps=mapConfig?.maps||[];
 const [mapTab,setMapTab]=useState('Vehicles');const [trail,setTrail]=useState(false),[trailMinutes,setTrailMinutes]=useState(()=>Math.max(1,Math.min(1440,Number(localStorage.getItem('inviha.trailMinutes'))||30))),[locationRequest,setLocationRequest]=useState(0),[trailStatus,setTrailStatus]=useState(''),[moreTools,setMoreTools]=useState(false),[labels,setLabels]=useState(()=>localStorage.getItem('inviha.vehicleLabels')==='1'),[fitRequest,setFitRequest]=useState(0);
  useEffect(()=>{localStorage.setItem('inviha.vehicleLabels',labels?'1':'0')},[labels]);
  // Start clustering enabled for the current map behavior. The v2 key avoids a
  // stale "off" value from older map builds hiding clusters after an update.
  const [clusterEnabled,setClusterEnabled]=useState(()=>localStorage.getItem('inviha.mapClustering.v2')!=='0');
  const [clusterZoom,setClusterZoom]=useState(11);
  const [clusterReveal,setClusterReveal]=useState(null);
  useEffect(()=>{localStorage.setItem('inviha.mapClustering.v2',clusterEnabled?'1':'0')},[clusterEnabled]);
  const [follow,setFollow]=useState(false);const markerRefs=useRef({});const lastCenteredSelectionRef=useRef(null);
  useEffect(()=>{if(mapSelectionApplied.current||!vehicles.length)return;const saved=localStorage.getItem('inviha.schoolMapVehicleId');if(saved){const target=vehicles.find(v=>String(v.id)===String(saved));if(target){setSelected(target);setFollow(false)}}mapSelectionApplied.current=true},[vehicles,setSelected]);
  const [mapStyle,setMapStyle]=useState('');
  useEffect(()=>{if(!availableMaps.length)return;setMapStyle(current=>availableMaps.some(map=>map.id===current)?current:(mapConfig.defaultBase||availableMaps[0].id))},[mapConfig]);
  const [layerMenu,setLayerMenu]=useState(false);
  const layersTriggerRef=useRef(null),moreToolsTriggerRef=useRef(null);
  const [commandVehicle,setCommandVehicle]=useState(null);
  const openHistory=(v,range)=>{localStorage.setItem('inviha.playbackPreset',JSON.stringify({vehicleId:String(v.id),deviceId:String(v.deviceId||''),range}));setSelected(v);setPage('playback')};

  const [layers,setLayers]=useState({
    vehicles:true,
    poi:company.settings?.showPoiParking!==false,
    parking:company.settings?.showPoiParking!==false,
    geofences:company.settings?.showGeofences!==false
  });

 const points=vehicles
    .filter(mapHasPosition)
    .map(v=>[Number(v.position.latitude),Number(v.position.longitude)]);
  const locatedVehicles=useMemo(()=>vehicles.filter(mapHasPosition),[vehicles]);
  const vehicleClusters=useMemo(()=>clusterVehicleRows(locatedVehicles,clusterZoom),[locatedVehicles,clusterZoom]);
  const vehicleClustersRef=useRef(vehicleClusters);
  vehicleClustersRef.current=vehicleClusters;
  const revealedGroup=clusterReveal?vehicleClusters.find(group=>`cluster-${group.items.map(vehicle=>vehicle.id).sort().join('-')}`===clusterReveal.key):null;
  const singleMapVehicles=clusterEnabled?[...vehicleClusters.filter(group=>group.items.length===1).map(group=>group.items[0]),...(revealedGroup?.items||[])]:locatedVehicles;
  const revealVehicleCluster=(key,map)=>{
    const group=vehicleClusters.find(item=>`cluster-${item.items.map(vehicle=>vehicle.id).sort().join('-')}`===key);
    if(!group)return;
    const points=group.items.map(vehicle=>map.latLngToLayerPoint([Number(vehicle.position.latitude),Number(vehicle.position.longitude)]));
    let closest=Infinity;
    for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++)closest=Math.min(closest,points[i].distanceTo(points[j]));
    const spiderfied=closest<76;
    const center=points.reduce((sum,point)=>L.point(sum.x+point.x/group.items.length,sum.y+point.y/group.items.length),L.point(0,0));
    const radius=Math.max(48,Math.min(72,group.items.length*18));
    const positions=Object.fromEntries(group.items.map((vehicle,index)=>{
      const source=[Number(vehicle.position.latitude),Number(vehicle.position.longitude)];
      const angle=-Math.PI/2+index*2*Math.PI/group.items.length;
      const display=spiderfied?map.layerPointToLatLng(L.point(center.x+Math.cos(angle)*radius,center.y+Math.sin(angle)*radius)):{lat:source[0],lng:source[1]};
      return[String(vehicle.id),{source,display:[display.lat,display.lng]}];
    }));
    setClusterReveal({key,positions,spiderfied});
  };
  useEffect(()=>{
    const map=mapRef.current;
    const selectedId=selected?.id;
    if(selectedId==null||!layers.vehicles){
      lastCenteredSelectionRef.current=null;
      map?.closePopup();
      return;
    }

    map?.closePopup();
    const markerKey=String(selectedId);
    const marker=markerRefs.current[markerKey];
    if(!marker){
      if(!clusterEnabled)return;
      const group=vehicleClustersRef.current.find(item=>item.items.some(vehicle=>String(vehicle.id)===markerKey));
      if(!group)return;
      const key=`cluster-${group.items.map(vehicle=>vehicle.id).sort().join('-')}`;
      setClusterReveal(current=>current?.key===key?current:{key});
      return;
    }

    if(lastCenteredSelectionRef.current===markerKey){
      marker.openPopup();
      return;
    }
    lastCenteredSelectionRef.current=markerKey;

    const target=marker.getLatLng?.();
    if(!target){
      marker.openPopup();
      return;
    }
    const currentCenter=map.getCenter();
    const currentZoom=map.getZoom();
    const targetZoom=Math.max(2,Math.min(15,currentZoom-1));
    const alreadyCentered=map.distance(currentCenter,target)<25&&Math.abs(currentZoom-targetZoom)<0.05;
    const openSelectedPopup=()=>{
      if(markerRefs.current[markerKey]===marker)marker.openPopup();
    };
    if(alreadyCentered){
      openSelectedPopup();
      return;
    }

    let cancelled=false;
    const onMoveEnd=()=>{if(!cancelled)openSelectedPopup()};
    map.once('moveend',onMoveEnd);
    map.flyTo(target,targetZoom,{duration:.7,easeLinearity:.25});
    return()=>{
      cancelled=true;
      map.off('moveend',onMoveEnd);
    };
  },[selected?.id,layers.vehicles,clusterEnabled,clusterZoom,clusterReveal?.key]);
  const activePoints=vehicles
    .filter(v=>mapHasPosition(v)&&!['offline','untracked','never'].includes(mapStatus(v,company.settings).group))
    .map(v=>[Number(v.position.latitude),Number(v.position.longitude)]);
  const initialFocusPoints=activePoints.length?activePoints:points;
  const configuredCenter=[Number(mapConfig?.center?.latitude)||25.2854,Number(mapConfig?.center?.longitude)||51.531];
  const configuredZoom=Math.max(2,Math.min(20,Number(mapConfig?.zoom)||11));
  const openMapillary=()=>{
    const center=mapRef.current?.getCenter?.();
    const lat=Number(selected?.position?.latitude??center?.lat),lng=Number(selected?.position?.longitude??center?.lng);
    if(!Number.isFinite(lat)||!Number.isFinite(lng)){toast('Select a vehicle with a valid location first.');return}
    window.open(`https://www.mapillary.com/app/?lat=${lat}&lng=${lng}&z=17`,'_blank','noopener,noreferrer');
  };

  const geofences=(store.localGeofences||[])
    .filter(g=>String(g.companyId)===String(company.id)&&g.active!==false);
  const schoolLocationGeofences=geofences.filter(g=>['school','school-branch','home'].includes(String(g.metadata?.locationType||''))&&Number.isFinite(Number(g.lat))&&Number.isFinite(Number(g.lng)));
  const schoolChildren=(store.schoolChildren||[]).filter(child=>String(child.companyId)===String(company.id));
  const schoolLocationForChild=(child,kind)=>schoolLocationPoint(kind==='school'?(child.schoolLocation||child.metadata?.schoolLocation||child.schoolName):(child.homeLocation||child.metadata?.homeLocation||child.homeStop));
  const schoolMapChildren=selected?.id!=null?schoolChildren.filter(child=>String(child.vehicleId)===String(selected.id)):schoolChildren;
  const schoolMapLocations=schoolMapChildren.flatMap(child=>['school','home'].map(kind=>{const point=schoolLocationForChild(child,kind);return point?.lat===undefined?null:{...point,kind,name:`${child.name||'Child'} · ${kind==='school'?'School':'Home'}`,childId:child.id}}).filter(Boolean));
  const schoolMapLocationKeys=new Set(schoolMapLocations.map(point=>`${point.kind}:${Number(point.lat).toFixed(6)}:${Number(point.lng).toFixed(6)}`));
  const schoolMapGeofences=schoolLocationGeofences.filter(g=>!schoolMapLocationKeys.has(`${g.metadata?.locationType==='school-branch'?'school':g.metadata?.locationType}:${Number(g.lat).toFixed(6)}:${Number(g.lng).toFixed(6)}`));
  const schoolRouteGroups=Object.values(schoolMapChildren.reduce((groups,child)=>{const key=String(child.vehicleId||'unassigned');(groups[key]||=[]).push(child);return groups},{})).map(group=>{const school=group.map(child=>schoolLocationForChild(child,'school')).find(point=>Number.isFinite(Number(point?.lat))&&Number.isFinite(Number(point?.lng)));const homes=group.map(child=>schoolLocationForChild(child,'home')).filter(point=>Number.isFinite(Number(point?.lat))&&Number.isFinite(Number(point?.lng)));const seen=new Set();const points=[school,...homes].filter(Boolean).filter(point=>{const key=`${Number(point.lat).toFixed(6)}:${Number(point.lng).toFixed(6)}`;if(seen.has(key))return false;seen.add(key);return true});return {vehicleId:group[0]?.vehicleId||'unassigned',points}}).filter(route=>route.points.length>1);

  const pois=(store.pois||[])
    .filter(g=>String(g.companyId)===String(company.id)&&g.active!==false&&g.lat!=null&&g.lng!=null);

  const parking=(store.parkingSlots||[])
    .filter(g=>String(g.companyId)===String(company.id)&&g.active!==false&&g.lat!=null&&g.lng!=null);

  return <section className={"page mapPage lockedMapPage "+(!labels?'hideVehicleLabels':'')}>

    <div className="lockedMapShell">

      <div className="lockedMapPanel">
        <VehicleStatusList
          vehicles={vehicles}
          settings={company.settings}
          tab={mapTab} onTab={tab=>tab==='Playback'?setPage('playback'):setMapTab(tab)}
          selected={selected}
          setSelected={v=>{
            if(v.expired||v.liveAccess===false){toast(v.accessMessage||'Vehicle subscription expired. Please renew to continue live tracking.');return}
            setSelected(v);
            setFollow(false);
          }}
          onGeofences={()=>setPage('geofences')}
          onVehicles={()=>{setSelected(null);setPage('vehicles')}}
          onDetails={v=>{setSelected(v);setFollow(false)}}
          onEdit={v=>{localStorage.setItem('inviha.vehicleAction',JSON.stringify({vehicleId:String(v.id),action:'edit'}));setSelected(v);setPage('vehicles')}}
          onHistory={openHistory}
          onCommand={v=>setCommandVehicle(v)}
          toast={toast}
        />
      </div>

      {mapTab!=='Vehicles'&&<div className="mapTabWorkspace"><button className="mapTabBack" onClick={()=>setMapTab('Vehicles')}>Back to live vehicles</button>{mapTab==='Playback'?<Playback vehicles={vehicles} selected={selected} store={store} company={company}/>:mapTab==='Alerts'?<AlertsPage company={company} vehicles={vehicles} store={store} setStore={setStore} setPage={setPage} toast={toast}/>:<MapRecordedEvents vehicles={vehicles} selected={selected}/>}</div>}
      <div className="bigMap lockedBigMap">

        <MapContainer ref={mapRef} zoomControl={false} zoomAnimation={true} fadeAnimation={true} markerZoomAnimation={true} center={configuredCenter} zoom={configuredZoom} minZoom={2}>

            <Basemap base={mapStyle}/>
            <MapZoomTracker onZoomChange={setClusterZoom}/>
          <MapDefaultView center={configuredCenter} zoom={configuredZoom} enabled={!selected?.position&&!initialFocusPoints.length}/>

          {layers.geofences&&geofences.map(g=>
            g.type==='polygon'&&g.points?.length>2
              ? <Polygon key={'geo'+g.id} positions={g.points}/>
              : Number.isFinite(Number(g.lat))&&Number.isFinite(Number(g.lng))
                ? <Circle
                    key={'geo'+g.id}
                    center={[Number(g.lat),Number(g.lng)]}
                    radius={Number(g.radius)||500}
                  />
                : null
          )}

          {schoolRouteGroups.map(route=><Polyline key={`school-route-${route.vehicleId}`} positions={route.points.map(point=>[Number(point.lat),Number(point.lng)])} pathOptions={{color:'#0da15b',weight:4,opacity:.75,dashArray:'8 8'}}/>)}
          {schoolMapLocations.map(point=><Marker key={`school-location-${point.childId}-${point.kind}`} position={[Number(point.lat),Number(point.lng)]} icon={schoolLocationIcon(point.kind,point.name)}><Popup><div className="poiPopup"><b>{point.name}</b><small>{point.kind==='school'?'School location':'Parent home location'}</small></div></Popup></Marker>)}
          {schoolMapGeofences.map(g=><Marker key={`school-geofence-location-${g.id}`} position={[Number(g.lat),Number(g.lng)]} icon={schoolLocationIcon(g.metadata?.locationType,g.name)}><Popup><div className="poiPopup"><b>{g.name}</b><small>{g.metadata?.locationType==='home'?'Parent home location':g.metadata?.locationType==='school-branch'?'School branch location':'School location'}</small></div></Popup></Marker>)}
          {schoolLocationPreview&&Number.isFinite(Number(schoolLocationPreview.lat))&&Number.isFinite(Number(schoolLocationPreview.lng))&&<Marker position={[Number(schoolLocationPreview.lat),Number(schoolLocationPreview.lng)]} icon={schoolLocationIcon(schoolLocationPreview.kind,schoolLocationPreview.label)}><Popup><div className="poiPopup"><b>{schoolLocationPreview.label||'Selected location'}</b><small>Selected location preview</small></div></Popup></Marker>}

          {layers.poi&&pois.map(g=>
            <Marker
              key={'poi'+g.id}
              position={[Number(g.lat),Number(g.lng)]}
              icon={poiMarkerIcon(g.icon,g.name)}
            >
              <Popup>
                <div className="poiPopup">
                  <b>{g.name}</b>
                  <small>POI</small>
                  {g.description&&<p>{g.description}</p>}
                </div>
              </Popup>
            </Marker>
          )}

          {layers.parking&&parking.map(g=>
            <Marker
              key={'parking'+g.id}
              position={[Number(g.lat),Number(g.lng)]}
              icon={poiMarkerIcon(g.icon||'🅿️',g.name)}
            >
              <Popup>
                <div className="poiPopup">
                  <b>{g.name}</b>
                  <small>Parking Slot</small>
                  {g.capacity&&<p>Capacity: {g.capacity}</p>}
                </div>
              </Popup>
            </Marker>
          )}

          <MyLocation request={locationRequest} onError={toast}/><LiveTrail vehicle={selected} speedLimit={trailLimit(selected,store.alertRules,company.id,company.settings)} enabled={trail} minutes={trailMinutes} onStatus={setTrailStatus}/><FitFleetRequest points={points} request={fitRequest}/>
          <MapFocus
            pos={selected?.position}
            follow={follow}
            points={initialFocusPoints}
          />

          {layers.vehicles&&clusterReveal?.spiderfied&&revealedGroup?.items.map(vehicle=>{
            const point=clusterReveal.positions[String(vehicle.id)];
            return point?<Polyline key={`cluster-leg-${vehicle.id}`} positions={[point.source,point.display]} pathOptions={{color:'#2587ef',weight:2,opacity:.7,dashArray:'4 5',interactive:false}}/>:null;
          })}

          {layers.vehicles&&clusterEnabled&&vehicleClusters
            .filter(group=>group.items.length>1&&`cluster-${group.items.map(vehicle=>vehicle.id).sort().join('-')}`!==clusterReveal?.key)
            .map(group=><VehicleClusterMarker key={`cluster-${group.items.map(vehicle=>vehicle.id).sort().join('-')}`} group={group} onReveal={revealVehicleCluster}/>)}

          {layers.vehicles&&singleMapVehicles.map(v=>{

              const p=v.position;
              const presentation=mapStatus(v,company.settings),ignition=presentation.ignition;const markerState=['untracked','offline','never'].includes(presentation.group)?presentation.group:presentation.operating;const popupStatus=presentation.group==='offline'?'Offline':presentation.group==='untracked'?'Currently Untracked':stateLabel(presentation.operating);
              const driver=v.driverName&&v.driverName!=='Not identified'?v.driverName:'—';

              const revealedPosition=clusterEnabled?clusterReveal?.positions?.[String(v.id)]?.display:null;
              return <SmoothMarker
                fixTime={p.fixTime||p.deviceTime||p.serverTime}
                key={v.id}
                ref={marker=>{markerRefs.current[String(v.id)]=marker}}
                position={revealedPosition||[p.latitude,p.longitude]}
                icon={markerIcon(
                  v.category,
                  markerState,
                  labels?v.name:'',
                  v.speed,
                  imageOf(v),
                  presentation.fresh,
                  vehicleHeading(v)
                )}
                eventHandlers={{
                  click:()=>{
                    setSelected(v);
                    setFollow(false);
                  }
                }}
              >
                <Popup className="invihaVehiclePopup" maxWidth={360}>
                  <VehicleMapDetailsPopup vehicle={v} settings={company.settings}/>
                </Popup>
              </SmoothMarker>
          })}

        </MapContainer>

        <LiveSpeed vehicle={selected} rules={store.alertRules} companyId={company.id} companySettings={company.settings}/>
        <LiveVehiclePanel vehicle={selected} company={company} store={store} mapAccess={mapConfig?.allowed} onClose={()=>{setSelected(null);mapRef.current?.closePopup()}}/>
        <div className="lockedMapControls">
<div className="mapZoomGroup" role="group" aria-label="Map zoom">
<button data-map-label="Zoom in" aria-label="Zoom in" onClick={()=>mapRef.current?.zoomIn()}>+</button>
<button data-map-label="Zoom out" aria-label="Zoom out" onClick={()=>mapRef.current?.zoomOut()}>−</button>
</div>
<button data-map-label={clusterEnabled?'Clusters: on':'Clusters: off'} aria-label={clusterEnabled?'Disable vehicle clustering':'Enable vehicle clustering'} aria-pressed={clusterEnabled} className={clusterEnabled?'active':''} onClick={()=>{setClusterReveal(null);setClusterEnabled(x=>!x)}}><CircleDot/></button>
<button data-map-label="Playback" aria-label="Playback" onClick={()=>setPage('playback')}><History/></button>
<button data-map-label="Full screen" aria-label="Full screen" onClick={e=>{const page=e.currentTarget.closest('.lockedMapPage');if(document.fullscreenElement)document.exitFullscreen?.();else page?.requestFullscreen?.()}}><Maximize/></button>
<button ref={layersTriggerRef} data-map-label="Map layers" aria-label="Map layers" aria-expanded={layerMenu} onClick={()=>{setMoreTools(false);setLayerMenu(x=>!x)}}><Layers3/></button>
<button data-map-label="My current location" aria-label="My current location" onClick={()=>{setFollow(false);setLocationRequest(x=>x+1)}}><LocateFixed/></button>
<button data-map-label="Locate selected vehicle" aria-label="Locate selected vehicle" onClick={()=>{if(selected?.position)setFollow(true);else toast('Select a vehicle first')}}><Navigation/></button>
<button data-map-label="Live route trail" aria-label="Live route trail" aria-pressed={trail} className={trail?'active':''} onClick={()=>setTrail(x=>!x)}><Route/></button>
<button ref={moreToolsTriggerRef} data-map-label="Map options" aria-label="Map options" aria-expanded={moreTools} onClick={()=>{setLayerMenu(false);setMoreTools(x=>!x)}}><MoreHorizontal/></button></div>
{(availableMaps.length>0||mapConfig?.allowed?.mapillary)&&<div className="mapType"><label><span>Map</span><select aria-label="Select map" value={mapStyle} onChange={e=>setMapStyle(e.target.value)}>{availableMaps.map(map=><option key={map.id} value={map.id}>{map.label}</option>)}</select></label>{mapConfig?.allowed?.mapillary&&<button className="mapillaryStreetButton" title="Open Mapillary street imagery at the selected vehicle" onClick={openMapillary}>Mapillary ↗</button>}</div>}
{moreTools&&<MapAnchoredPopover anchorRef={moreToolsTriggerRef} className="mapMoreOptions" ariaLabel="Map options" onClose={()=>setMoreTools(false)}><h3>Map options</h3><button onClick={()=>{setFitRequest(x=>x+1);setFollow(false)}}><Maximize/>Fit all vehicles</button><button disabled={!selected?.position} onClick={()=>setFollow(x=>!x)}><Navigation/>{follow?'Stop following':'Follow selected vehicle'}</button><label><input type="checkbox" checked={labels} onChange={e=>setLabels(e.target.checked)}/>Vehicle labels</label><label><input type="checkbox" checked={trail} onChange={e=>setTrail(e.target.checked)}/>Live route trail</label><label><span>Trail duration</span><select aria-label="Trail duration preset" value={[5,15,30,60,180,360,720,1440].includes(trailMinutes)?trailMinutes:'custom'} onChange={e=>{if(e.target.value==='custom')return;setTrailMinutes(Number(e.target.value));localStorage.setItem('inviha.trailMinutes',e.target.value)}}><option value="custom">Custom</option>{[5,15,30,60,180,360,720,1440].map(n=><option key={n} value={n}>{n} minutes</option>)}</select><input aria-label="Custom trail duration in minutes" type="number" min="1" max="1440" value={trailMinutes} onChange={e=>{const n=Math.max(1,Math.min(1440,Number(e.target.value)||1));setTrailMinutes(n);localStorage.setItem('inviha.trailMinutes',String(n))}}/></label><button disabled={!selected?.position} onClick={async()=>{try{const p=selected.position;await navigator.clipboard.writeText(p.latitude+', '+p.longitude);toast('Vehicle coordinates copied')}catch{toast('Unable to copy coordinates')}}}><MapPin/>Copy vehicle coordinates</button></MapAnchoredPopover>}
{trail&&<div className="liveTrailCaption" role="status">{trailStatus||((selected?.name||'Vehicle')+' · Last '+trailMinutes+' minutes · Recorded GPS trail')}</div>}
        {layerMenu&&
          <MapAnchoredPopover anchorRef={layersTriggerRef} className="lockedLayerMenu" ariaLabel="Map layers" onClose={()=>setLayerMenu(false)}><button className="layerManage" onClick={()=>setPage('geofences')}>Manage geofences / POI</button>

            <label>
              <input
                type="checkbox"
                checked={layers.vehicles}
                onChange={e=>setLayers(x=>({...x,vehicles:e.target.checked}))}
              />
              Vehicles
            </label>

            <label>
              <input
                type="checkbox"
                checked={layers.poi}
                onChange={e=>setLayers(x=>({...x,poi:e.target.checked}))}
              />
              POI
            </label>

            <label className="mapGeofenceOption" title="Geofences" aria-label="Geofences">
                <input
                type="checkbox"
                checked={layers.geofences}
                onChange={e=>setLayers(x=>({...x,geofences:e.target.checked}))}
              />
              <MapPin/>
            </label>

            <label>
              <input
                type="checkbox"
                checked={layers.parking}
                onChange={e=>setLayers(x=>({...x,parking:e.target.checked}))}
              />
              Parking Slots
            </label>

          </MapAnchoredPopover>
        }

      </div>

      {commandVehicle&&<Modal title={'Send Command · '+commandVehicle.name} onClose={()=>setCommandVehicle(null)}><div className="mapCommandDialog"><p>Commands use the configured vehicle output and the live safety checks. The server sends a command only after the vehicle passes those checks.</p><ImmobilizerControl vehicle={commandVehicle} company={company} toast={toast} userRole={userRole} userPermissions={userPermissions}/><GprsCommandControl vehicle={commandVehicle} company={company} toast={toast}/>{!company.vehiclePermissions?.immobilizer&&<p className="mapCommandUnavailable">Command permission is not enabled for this company.</p>}<div className="modalActions"><button onClick={()=>setCommandVehicle(null)}>Close</button><button onClick={()=>{setCommandVehicle(null);setSelected(commandVehicle);setPage('vehicles')}}><Car/>Open Vehicle</button></div></div></Modal>}

    </div>

  </section>
}

function VehicleForm({initial={},company,store,setStore,onClose,toast,allDevices=[]}){const[d,setD]=useState({...initial,companyId:company.id,status:initial.status||'Active',category:initial.category||'Car'});const[tab,setTab]=useState('main');const canImei=company.vehiclePermissions?.changeImei;const f=(k,v)=>setD(x=>({...x,[k]:v}));async function save(e){e.preventDefault();if(!d.name?.trim()||!d.plate?.trim()){setTab('main');toast('Vehicle name and plate number are required.');return}let n=d.id?updateRow(store,'vehicles',d.id,d):addRow(store,'vehicles',d);n=addAudit(n,{action:d.id?'UPDATE':'CREATE',module:'Vehicles',companyId:company.id,detail:`Vehicle ${d.name} saved.`});if(!await setStore(n))return;toast('Vehicle saved');onClose()}return <form onSubmit={save} className="fleetVehicleForm"><nav className="fleetFormTabs">{[["main","Main"],["icons","Icon & Logo"],["relay","Relay"]].map(([key,name])=><button type="button" key={key} className={tab===key?"active":""} onClick={()=>setTab(key)}>{name}</button>)}</nav>{tab==="main"&&<div className="formGrid"><Field label="Vehicle Name *"><input required value={d.name||''} onChange={e=>f('name',e.target.value)}/></Field><Field label="Plate Number *"><input required value={d.plate||''} onChange={e=>f('plate',e.target.value)}/></Field><Field label="Make"><input value={d.make||''} onChange={e=>f('make',e.target.value)}/></Field><Field label="Model"><input value={d.model||''} onChange={e=>f('model',e.target.value)}/></Field><Field label="Category"><select value={d.category} onChange={e=>f('category',e.target.value)}>{['Car','Pickup','Truck','Van','Bus','Motorcycle','Trailer','Heavy Equipment','Refrigerated Truck','Tanker','Emergency'].map(x=><option key={x}>{x}</option>)}</select></Field><Field label="Group"><input value={d.group||''} onChange={e=>f('group',e.target.value)}/></Field><Field label="Driver name"><input value={d.driverName||''} onChange={e=>f('driverName',e.target.value)} placeholder="Assigned driver"/></Field><Field label="Driver QID"><input value={d.driverQid||''} onChange={e=>f('driverQid',e.target.value)} placeholder="Qatar ID"/></Field><Field label="Driver mobile"><input type="tel" value={d.driverMobile||''} onChange={e=>f('driverMobile',e.target.value)} placeholder="+974 5000 0000"/></Field><Field label="GPS Device"><select value={d.deviceId||''} onChange={e=>f('deviceId',e.target.value)}><option value="">Unassigned</option>{allDevices.map(x=><option key={x.id} value={x.id}>{x.name} — {x.uniqueId}</option>)}</select></Field><Field label="IMEI / Device ID"><input value={d.imei||''} disabled={!canImei} onChange={e=>f('imei',e.target.value)} placeholder={canImei?'IMEI':'Managed by platform administrator'}/></Field><DeviceModelFields value={d} onChange={setD} request={profileRequest} disabled={!company.vehiclePermissions?.['Change Tracker Configuration']&&!company.vehiclePermissions?.changeTrackerConfiguration}/><Field label="Year"><input type="number" value={d.year||''} onChange={e=>f('year',e.target.value)}/></Field><Field label="Status"><select value={d.status} onChange={e=>f('status',e.target.value)}><option>Active</option><option>Inactive</option></select></Field><Field label="Notes" wide><textarea value={d.notes||''} onChange={e=>f('notes',e.target.value)}/></Field></div>}{tab==="icons"&&<VehicleAppearance value={d} onChange={setD}/>} {tab==="relay"&&<section className="fleetFormSection"><h3>Teltonika relay / immobilizer</h3><div className="note wide">Relay configuration is managed by the Super Admin. Ask the platform administrator to configure DOUT1–DOUT4; this account can send the command only after permission is granted.</div></section>}<div className="modalActions wide"><button type="button" onClick={onClose}>Cancel</button><button className="primary"><Save/>Save Vehicle</button></div></form>}

function VehiclesPage(props){return <VehiclesReference {...props} Image={VehicleImage} Form={VehicleForm} Modal={Modal}/>;}

function uploadData(file,cb){if(!file)return;const r=new FileReader();r.onload=()=>cb(r.result);r.readAsDataURL(file)}
function DriverForm({initial={},company,vehicles,store,setStore,onClose,toast}){const[d,setD]=useState({...initial,companyId:company.id,status:initial.status||'Active',rfid:initial.rfid||initial.identifiers?.find(x=>String(x.type).toUpperCase()==='RFID')?.identifier||''});const availableVehicles=vehicles.filter(v=>v.active!==false&&v.status!=='Inactive'&&v.expired!==true&&v.liveAccess!==false);const f=(k,v)=>setD(x=>({...x,[k]:v}));async function save(e){e.preventDefault();try{dutyDriving([],d)}catch(error){toast(error.message);return}const identifiers=d.rfid?([{type:'RFID',identifier:d.rfid},...(d.identifiers||[]).filter(x=>String(x.type).toUpperCase()!=='RFID')]):d.identifiers;const row={...d,identifiers,notes:d.description??d.notes};let n=d.id?updateRow(store,'drivers',d.id,row):addRow(store,'drivers',row);n=addAudit(n,{action:d.id?'UPDATE':'CREATE',module:'Drivers',companyId:company.id,detail:`Driver ${d.name} saved.`});if(!await setStore(n))return;toast('Driver saved');onClose()}return <form onSubmit={save} className="cleanDriverForm"><div className="cleanDriverFields"><Field label="Name *" wide><input required value={d.name||''} onChange={e=>f('name',e.target.value)} placeholder="Driver full name"/></Field><Field label="Vehicles" wide><select value={d.assignedVehicleId||''} onChange={e=>f('assignedVehicleId',e.target.value)}><option value="">Nothing selected</option>{availableVehicles.map(v=><option key={v.id} value={v.local?.id||v.id}>{v.name} · ID {v.local?.id||v.id}</option>)}</select></Field><Field label="Set as current" wide><select value={d.setAsCurrent?'Current':'None'} onChange={e=>f('setAsCurrent',e.target.value==='Current')}><option>None</option><option>Current</option></select></Field><Field label="RFID" wide><input value={d.rfid||''} onChange={e=>f('rfid',e.target.value)} placeholder="RFID identifier"/></Field><Field label="Driver QID" wide><input value={d.driverQid||d.qid||''} onChange={e=>f('driverQid',e.target.value)} placeholder="Qatar ID"/></Field><Field label="Phone" wide><input required value={d.mobile||''} onChange={e=>f('mobile',e.target.value)} placeholder="+974 5000 0000"/></Field><Field label="Email" wide><input type="email" value={d.email||''} onChange={e=>f('email',e.target.value)} placeholder="driver@example.com"/></Field><Field label="Description" wide><textarea value={d.description??d.notes??''} onChange={e=>f('description',e.target.value)} placeholder="Notes about this driver"/></Field></div><div className="modalActions"><button type="button" onClick={onClose}>Cancel</button><button className="primary"><Save/>Save</button></div></form>}

function DriversPage({company,vehicles,store,setStore,setPage,toast}){const[editing,setEditing]=useState(null),[selected,setSelected]=useState(null),[q,setQ]=useState(''),[status,setStatus]=useState('all'),[driverTab,setDriverTab]=useState('profile');const rows=store.drivers.filter(d=>d.companyId===company.id&&(status==='all'||d.status===status)&&(!q||[d.name,d.employeeId,d.mobile,d.rfid,d.ibutton].join(' ').toLowerCase().includes(q.toLowerCase())));return <section className="page"><PageHead title="Drivers" subtitle="Manage your fleet drivers, assignments, ID details, and activity." actions={<><button onClick={()=>requestExport('drivers',rows,{formats:['pdf','xlsx','html','json','csv'],labels:{name:'Name',employeeId:'Driver ID',assignedVehicleId:'Current vehicle',mobile:'Phone',email:'Email',status:'Status',rfid:'RFID',ibutton:'iButton'}})}><Download/>Export</button><button className="primary" onClick={()=>setEditing({})}><Plus/>Add Driver</button></>}/> <div className="splitPage"><div className="tableCard"><div className="filters"><div className="searchBox"><Search/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search drivers..."/></div><select value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All Statuses</option><option>Active</option><option>Inactive</option><option>Off Duty</option></select></div><table><thead><tr><th>#</th><th>Driver</th><th>Driver ID</th><th>Assigned Vehicle</th><th>Phone</th><th>Status</th><th>RFID / iButton</th><th>License Expiry</th><th>Actions</th></tr></thead><tbody>{rows.map((d,i)=>{const v=vehicles.find(x=>String(x.local?.id||x.id)===String(d.assignedVehicleId));return <tr key={d.id}><td>{i+1}</td><td><div className="entity">{d.photoData?<img src={d.photoData}/>:<span className="avatarSmall">{(d.name||'?')[0]}</span>}<b>{d.name}</b></div></td><td>{d.employeeId||'—'}</td><td>{v?`${catEmoji(v.category)} ${v.name}`:'Not assigned'}</td><td>{d.mobile||'—'}</td><td><Pill type={d.status==='Active'?'ok':'warn'}>{d.status||'Active'}</Pill></td><td>{d.identifiers?.map(x=>x.type+': '+x.identifier).join(', ')||d.rfid||d.ibutton||'—'}</td><td>{fmtDate(d.licenseExpiry)}</td><td><div className="rowBtns"><RowActionMenu label={`Actions for ${d.name}`} items={[{label:'View',icon:Eye,onSelect:()=>setSelected(d)},{label:'Edit',icon:Edit3,onSelect:()=>setEditing(d)},{label:'Delete',icon:Trash2,tone:'danger',onSelect:()=>{setStore(deleteRow(store,'drivers',d.id));toast('Driver deleted')}}]}/></div></td></tr>})}{!rows.length&&<tr><td colSpan="9"><Empty text="No drivers yet"/></td></tr>}</tbody></table></div>{selected&&<Drawer title="Driver Details" onClose={()=>setSelected(null)}><div className="profileHead">{selected.photoData?<img src={selected.photoData}/>:<div className="avatarLarge">{selected.name?.[0]}</div>}<div><h2>{selected.name}</h2><p>Driver ID: {selected.employeeId||'—'}</p><p>{selected.mobile||'—'}</p></div><Pill type={selected.status==='Active'?'ok':'warn'}>{selected.status}</Pill></div><div className="detailTabs"><button className={driverTab==='profile'?'active':''} onClick={()=>setDriverTab('profile')}>Profile</button><button onClick={()=>setPage('reports')}>Trips</button><button className={driverTab==='documents'?'active':''} onClick={()=>setDriverTab('documents')}>Documents</button><button className={driverTab==='activity'?'active':''} onClick={()=>setDriverTab('activity')}>Activity</button></div>{driverTab==='profile'&&<div className="infoList"><p><UserRound/><span>Full Name</span><b>{selected.name}</b></p><p><Mail/><span>Email</span><b>{selected.email||'—'}</b></p><p><Phone/><span>Phone</span><b>{selected.mobile||'—'}</b></p><p><KeyRound/><span>RFID / iButton</span><b>{selected.identifiers?.map(x=>x.type+': '+x.identifier).join(', ')||selected.rfid||selected.ibutton||'—'}</b></p><p><CalendarDays/><span>License Expiry</span><b>{fmtDate(selected.licenseExpiry)}</b></p></div>}{driverTab==='documents'&&<div className="infoList"><p><FileText/><span>License Number</span><b>{selected.license||'—'}</b></p><p><CalendarDays/><span>License Expiry</span><b>{fmtDate(selected.licenseExpiry)}</b></p><p><ImageIcon/><span>Photo</span><b>{selected.photoData?'Uploaded':'Not uploaded'}</b></p></div>}{driverTab==='activity'&&<div className="infoList">{dedupeAlerts(store.alerts.filter(a=>String(a.companyId)===String(company.id)&&(a.driverId===selected.id||a.driverName===selected.name))).slice(-8).reverse().map(a=><p key={a.id}><Activity/><span>{a.type}</span><b>{fmtDateTime(a.createdAt)}</b></p>)}{!store.alerts.some(a=>String(a.companyId)===String(company.id)&&(a.driverId===selected.id||a.driverName===selected.name))&&<p><Info/><span>Activity</span><b>No driver-linked events yet</b></p>}</div>}<div className="drawerActions"><button className="primary" onClick={()=>setPage('reports')}><Route/>View Trips</button><button onClick={()=>setEditing(selected)}><Car/>Assign Vehicle</button></div></Drawer>}</div>{editing!==null&&<Modal title={editing?.id?'Edit Driver':'Add Driver'} subtitle="Add a driver to your fleet. All fields are linked to vehicle assignment and RFID/iButton mapping." onClose={()=>setEditing(null)} wide><DriverForm initial={editing||{}} company={company} vehicles={vehicles} store={store} setStore={setStore} onClose={()=>setEditing(null)} toast={toast}/></Modal>}</section>}

function pointLabel(p){if(!p)return'—';return p.address||((Number.isFinite(Number(p.latitude))&&Number.isFinite(Number(p.longitude)))?`${Number(p.latitude).toFixed(5)}, ${Number(p.longitude).toFixed(5)}`:'—')}
function idleSegments(route,v){const pts=(route||[]).slice().sort((a,b)=>new Date(a.fixTime||a.deviceTime||a.serverTime)-new Date(b.fixTime||b.deviceTime||b.serverTime));const out=[];let seg=null;for(const p of pts){const ign=ignitionState(p),s=kmh(p),idle=ign===true&&s<=3,t=new Date(p.fixTime||p.deviceTime||p.serverTime);if(idle&&!seg)seg={start:p,end:p,startTime:t};else if(idle&&seg)seg.end=p;else if(!idle&&seg){const endTime=new Date(seg.end.fixTime||seg.end.deviceTime||seg.end.serverTime);out.push({vehicle:v.name,driver:v.driverName||'—',startingPoint:pointLabel(seg.start),endingPoint:pointLabel(seg.end),idleOn:fmtDateTime(seg.startTime),idleOff:fmtDateTime(endTime),idleDuration:`${Math.max(0,Math.round((endTime-seg.startTime)/60000))} min`,distance:'0 km'});seg=null}}if(seg){const endTime=new Date(seg.end.fixTime||seg.end.deviceTime||seg.end.serverTime);out.push({vehicle:v.name,driver:v.driverName||'—',startingPoint:pointLabel(seg.start),endingPoint:pointLabel(seg.end),idleOn:fmtDateTime(seg.startTime),idleOff:fmtDateTime(endTime),idleDuration:`${Math.max(0,Math.round((endTime-seg.startTime)/60000))} min`,distance:'0 km'})}return out}
const reportTypeLabel=type=>({'Summary Report':'General Report','Geofence Report':'Geofence Alert Report','Doors Report':'Door Report'}[type]||type);
function ReportsPage({company,vehicles,store,setStore,toast}){const reportVehicles=vehicles.filter(v=>!v.expired&&v.liveAccess!==false),[type,setType]=useState('Trip Report'),[from,setFrom]=useState(()=>{const d=new Date(Date.now()-7*DAY);return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}),[to,setTo]=useState(()=>{const d=new Date();return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}),[vehicleId,setVehicleId]=useState('all'),[selectedVehicles,setSelectedVehicles]=useState([]),[driverId,setDriverId]=useState('all'),[rows,setRows]=useState([]),[busy,setBusy]=useState(false),[showSchedule,setShowSchedule]=useState(false),[locationMode,setLocationMode]=useState('address'),[idleMinimumSeconds,setIdleMinimumSeconds]=useState(120),[summary,setSummary]=useState(null),[expanded,setExpanded]=useState(false),[bragStatus,setBragStatus]=useState('all'),[bragSort,setBragSort]=useState('scoreAsc');const types=reportTypes;async function generate(){setBusy(true);try{const out=await buildReport({type,vehicles:selectedVehicles.length?reportVehicles.filter(v=>selectedVehicles.includes(String(v.id))):reportVehicles,store,from,to,driverId,locationMode,idleMinimumSeconds,bragStatus,bragSort},api);setRows(out);setSummary({...reportSummary(out,{type,from,to,idleMinimumSeconds,vehicles:selectedVehicles.length?reportVehicles.filter(v=>selectedVehicles.includes(String(v.id))):reportVehicles}),...(out.bragReport||{}),companyName:out.bragReport?.companyName||company.name,companyAddress:out.bragReport?.companyAddress||company.address||'',companyLogo:company.logoData||readGlobalBranding().logoData||''});toast(out.length?reportTypeLabel(type)+' generated':'No recorded data matches these filters.')}catch(e){toast('Report could not be generated. '+e.message)}finally{setBusy(false)}}function exportCsv(ext='csv'){if(!rows.length)return toast('Generate a report first');const cols=[...new Set(rows.flatMap(r=>Object.keys(r)))],sep=ext==='xls'?'\t':',';const body=[cols,...rows.map(r=>cols.map(c=>r[c]))].map(r=>r.map(x=>ext==='xls'?String(x??''):csv(x)).join(sep)).join('\n');fileDownload(`fleet-report.${ext}`,body,ext==='xls'?'application/vnd.ms-excel':'text/csv')}function schedule(data){setStore(addRow(store,'reportSchedules',{companyId:company.id,type,...data,vehicleId,vehicleIds:selectedVehicles,driverId,idleMinimumSeconds}));setShowSchedule(false);toast('Schedule saved. Generated reports will be available here.')}return <section className={'page reportsPage'+(expanded?' reportsExpanded':'')}>{busy&&<div className='pageLoadingOverlay' role='status' aria-live='polite'><span className='loadingSpinner' aria-hidden='true'/></div>}<PageHead title="Reports" subtitle="Generate reports, analyze your fleet activity, and export data." actions={<><button onClick={()=>setExpanded(x=>!x)}>{expanded?'Restore view':'Expand report'}</button><ReportExport rows={rows} summary={summary} toast={toast}/><button onClick={()=>document.querySelector('.schedules')?.scrollIntoView({behavior:'smooth'})}><CalendarDays/>Saved Reports</button><button className="primary" onClick={()=>setShowSchedule(true)}><Plus/>Schedule Report</button></>}/><div className="reportFilters"><Field label="Report Type"><select value={type} onChange={e=>{setType(e.target.value);setRows([]);setSummary(null)}}>{types.map(x=><option key={x} value={x}>{reportTypeLabel(x)}</option>)}</select></Field><Field label="Date Range"><div className="dateRange"><input type="datetime-local" value={from} onChange={e=>setFrom(e.target.value)}/><span>–</span><input type="datetime-local" value={to} onChange={e=>setTo(e.target.value)}/></div></Field><Field label="Vehicles"><VehicleSelect vehicles={reportVehicles} value={selectedVehicles} onChange={setSelectedVehicles}/></Field><Field label="Drivers"><select value={driverId} onChange={e=>setDriverId(e.target.value)}><option value="all">All Drivers</option>{store.drivers.filter(d=>d.companyId===company.id).map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></Field><Field label="Report locations"><select value={locationMode} onChange={e=>setLocationMode(e.target.value)}><option value="address">Address</option><option value="coordinates">Coordinates</option><option value="both">Address + Coordinates</option></select></Field>{type==='BRAG Report'&&<><Field label="BRAG Status"><select value={bragStatus} onChange={e=>setBragStatus(e.target.value)}><option value="all">All statuses</option><option value="Blue">Blue</option><option value="Green">Green</option><option value="Amber">Amber</option><option value="Red">Red</option></select></Field><Field label="Sort by"><select value={bragSort} onChange={e=>setBragSort(e.target.value)}><option value="scoreAsc">Score: low to high</option><option value="scoreDesc">Score: high to low</option><option value="vehicleAsc">Vehicle number</option><option value="distanceDesc">Distance</option></select></Field></>}{type==='Idle Report'&&<Field label="Idle longer than (minutes)"><input type="number" min="0" max="1440" value={Math.round(Number(idleMinimumSeconds)/60)} onChange={e=>setIdleMinimumSeconds(Math.max(0,Number(e.target.value||0)*60))}/></Field>}<button className="primary generate" disabled={busy} onClick={generate}><Play/>{busy?'Generating...':'Generate Report'}</button></div>{type==='Idle Report'&&<div className="note reportNote"><Clock3/>Only idle periods strictly longer than {Math.round(Number(idleMinimumSeconds)/60)} minutes are included. Idle Report uses real route telemetry. Idle starts only when ignition is ON and speed is ≤ 3 km/h. Starting point, ending point, Idle ON, Idle OFF and Idle Duration are calculated from received data.</div>}<div className="reportResult">{summary?(summary.type==='BRAG Report'?<BragReport rows={rows} summary={summary}/>:summary.type==='RAG Report'?<RagReport rows={rows} summary={summary}/>:<FleetReport rows={rows} summary={summary}/>):<div className="tableCard"><Empty text="Choose filters and generate a report"/></div>}</div><div className="card schedules"><h2>Scheduled Reports</h2>{store.reportSchedules.filter(x=>x.companyId===company.id).length?store.reportSchedules.filter(x=>x.companyId===company.id).map(x=><div className="scheduleRow" key={x.id}><span><b>{x.name||reportTypeLabel(x.type)}</b><small>{x.frequency||'Weekly'} • {x.email||'No email'}</small></span><button onClick={async()=>{try{const runs=await api.scheduledReports(x.id);if(!runs.length)return toast('No completed runs yet.');fileDownload('scheduled-report.json',JSON.stringify(runs[0],null,2),'application/json')}catch{toast('Unable to load scheduled report.')}}}>Download latest</button><Pill>{x.enabled===false?'Paused':'Scheduled'}</Pill><button onClick={()=>setStore(updateRow(store,'reportSchedules',x.id,{enabled:x.enabled===false}))}><Power/></button><button onClick={()=>setStore(deleteRow(store,'reportSchedules',x.id))}><Trash2/></button></div>):<Empty text="No scheduled reports"/>}</div>{showSchedule&&<Modal title="Schedule Report" onClose={()=>setShowSchedule(false)}><ScheduleForm type={type} onSave={schedule} onClose={()=>setShowSchedule(false)}/></Modal>}</section>}
function ScheduleForm({type,onSave,onClose}){const[d,setD]=useState({name:reportTypeLabel(type),frequency:'Weekly',time:'08:00',email:'',enabled:true});return <form className="formGrid" onSubmit={e=>{e.preventDefault();onSave(d)}}><Field label="Report Name"><input value={d.name} onChange={e=>setD({...d,name:e.target.value})}/></Field><Field label="Frequency"><select value={d.frequency} onChange={e=>setD({...d,frequency:e.target.value})}><option>Daily</option><option>Weekly</option><option>Monthly</option></select></Field><Field label="Time"><input type="time" value={d.time} onChange={e=>setD({...d,time:e.target.value})}/></Field><p className="wide">Reports are saved for download in this portal. Runs use the company time zone; weekly and monthly schedules repeat from the first run.</p><div className="modalActions wide"><button type="button" onClick={onClose}>Cancel</button><button className="primary"><Save/>Save Schedule</button></div></form>}

const ruleTypes=['Overspeed','Off-Hours Ignition','Ignition ON','Ignition OFF','Vehicle Started','Vehicle Stopped','Long Idle','Geofence Entry','Geofence Exit','Harsh Braking','Harsh Acceleration','Harsh Cornering','Seat Belt Violation','Unauthorized Driver','Power Disconnected','GPS Offline','Device Offline','Towing','Low Battery','SOS','Door Open','High Temperature','Low Temperature'];
function AlertRuleForm({initial={},company,vehicles,drivers,store,setStore,onClose,toast}){const[d,setD]=useState({type:'Overspeed',name:'Overspeed - 100 km/h',vehicleIds:[],driverId:'',threshold:100,durationMin:1,severity:'Warning',activeTime:'always',timeFrom:company.settings?.offHoursFrom||'17:00',timeTo:company.settings?.offHoursTo||'07:00',days:['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],inApp:true,email:false,sms:false,whatsapp:false,enabled:true,...initial});const f=(k,v)=>setD(x=>({...x,[k]:v}));useEffect(()=>{if(d.type==='Off-Hours Ignition'&&!initial?.id)setD(x=>({...x,name:'Off-Hours Ignition',activeTime:'custom',timeFrom:company.settings?.offHoursFrom||'17:00',timeTo:company.settings?.offHoursTo||'07:00',severity:'Critical',durationMin:0}))},[d.type]);async function save(e){e.preventDefault();let n=d.id?updateRow(store,'alertRules',d.id,d):addRow(store,'alertRules',{...d,companyId:company.id});if(!await setStore(n))return;toast('Alert rule saved');onClose()}return <form onSubmit={save} className="formGrid"><Field label="Alert Type *"><select value={d.type} onChange={e=>{const type=e.target.value;setD(x=>({...x,type,name:type,threshold:ruleThresholds[type]?.value??null,durationMin:type==='Overspeed'?1:0}))}}>{ruleTypes.map(x=><option key={x}>{x}</option>)}</select></Field><Field label="Rule Name *"><input required value={d.name} onChange={e=>f('name',e.target.value)}/></Field><Field label="Vehicles *"><select multiple value={d.vehicleIds} onChange={e=>f('vehicleIds',[...e.target.selectedOptions].map(o=>o.value))}>{vehicles.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select></Field><Field label="Driver (Optional)"><select value={d.driverId} onChange={e=>f('driverId',e.target.value)}><option value="">All Drivers</option>{drivers.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>{ruleThresholds[d.type]?<Field label={ruleThresholds[d.type].label}><input required type="number" step="any" min={ruleThresholds[d.type].min} max={ruleThresholds[d.type].max} value={d.threshold??ruleThresholds[d.type].value} onChange={e=>f('threshold',Number(e.target.value))}/></Field>:d.type.startsWith('Ignition ')?<Field label="Ignition state"><select value={d.type} onChange={e=>setD(x=>({...x,type:e.target.value,name:e.target.value}))}><option>Ignition ON</option><option>Ignition OFF</option></select></Field>:<div className="note">Trigger: {d.type}. Uses the matching tracker state or event.</div>}<Field label="Duration (minutes)"><input type="number" min="0" value={d.durationMin} onChange={e=>f('durationMin',Number(e.target.value))}/></Field><Field label="Alert Severity"><select value={d.severity} onChange={e=>f('severity',e.target.value)}><option>Critical</option><option>Warning</option><option>Info</option></select></Field><Field label="Active Time"><select value={d.activeTime} onChange={e=>f('activeTime',e.target.value)}><option value="always">24 Hours (Always)</option><option value="custom">Custom Time Range</option></select></Field>{d.activeTime==='custom'&&<><Field label="Custom Time From"><input type="time" value={d.timeFrom||'17:00'} onChange={e=>f('timeFrom',e.target.value)}/></Field><Field label="Custom Time To"><input type="time" value={d.timeTo||'07:00'} onChange={e=>f('timeTo',e.target.value)}/></Field><Field label="Active Days" wide><div className="checks dayChecks">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(day=><label key={day}><input type="checkbox" checked={(d.days||[]).includes(day)} onChange={e=>f('days',e.target.checked?[...(d.days||[]),day]:(d.days||[]).filter(x=>x!==day))}/>{day}</label>)}</div><small className="helpText">Overnight ranges are supported, for example 17:00 → 07:00.</small></Field></>}<Field label="Notification Methods" wide><div className="checks">{[['inApp','In-App Notification'],['email','Email Notification'],['sms','SMS Notification'],['whatsapp','WhatsApp Notification']].map(([k,l])=><label key={k}><input type="checkbox" checked={!!d[k]} onChange={e=>f(k,e.target.checked)}/>{l}</label>)}</div></Field><Field label="Notes" wide><textarea value={d.notes||''} onChange={e=>f('notes',e.target.value)}/></Field><Field label="Rule Status" wide><label className="toggleLine"><input type="checkbox" checked={d.enabled} onChange={e=>f('enabled',e.target.checked)}/> Enable this alert rule</label></Field><div className="modalActions wide"><button type="button" onClick={onClose}>Cancel</button><button className="primary"><Save/>Save Rule</button></div></form>}
function AlertsPage({company,vehicles,store,setStore,toast,setPage}){const[soundOpen,setSoundOpen]=useState(false),[soundSettings,setSoundSettings]=useState(company.settings||{});const [tab,setTab]=useState('All Alerts');const[selected,setSelected]=useState(null),[ruleEdit,setRuleEdit]=useState(null),[q,setQ]=useState(''),[type,setType]=useState('all'),[status,setStatus]=useState('all');useEffect(()=>{const unread=store.alerts.some(a=>String(a.companyId)===String(company.id)&&!a.read);if(unread)setStore(saveStore({...store,alerts:store.alerts.map(a=>String(a.companyId)===String(company.id)?{...a,read:true}:a)}))},[]);const all=dedupeAlerts(companyAlerts(store.alerts,company.id)),rows=all.filter(a=>(tab==='All Alerts'||tab==='Rules'||(tab==='Resolved'?a.status==='Resolved':a.severity===tab))&&(type==='all'||a.type===type)&&(status==='all'||(a.status||'New')===status)&&(!q||JSON.stringify(a).toLowerCase().includes(q.toLowerCase()))).sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));const critical=all.filter(a=>a.severity==='Critical'&&a.status!=='Resolved').length,warning=all.filter(a=>a.severity==='Warning'&&a.status!=='Resolved').length,info=all.filter(a=>a.severity==='Info'&&a.status!=='Resolved').length,resolved=all.filter(a=>a.status==='Resolved').length;function resolve(a){setStore(updateRow(store,'alerts',a.id,{status:'Resolved'}));setSelected({...a,status:'Resolved'});toast('Alert resolved')}return <section className="page"><AlertDiagnostics/><PageHead title="Alerts" subtitle="Monitor and manage all alerts, events, and notifications from your fleet." actions={<><button className="resolveAllButton" disabled={!all.some(a=>a.status!=='Resolved')} onClick={async()=>{if(await setStore({...store,alerts:store.alerts.map(a=>String(a.companyId)===String(company.id)?{...a,status:'Resolved',read:true}:a)}))toast('All alerts resolved')}}><Check/>Resolve all</button><button onClick={()=>{setSoundSettings(company.settings||{});setSoundOpen(true)}}><Settings/>Alert Settings</button><button className="primary" onClick={()=>setRuleEdit({})}><Plus/>Create Alert Rule</button></>}/>{soundOpen&&<div className="soundSettingsOverlay"><div className="soundSettingsCard" role="dialog" aria-modal="true" aria-label="Alert Settings"><h2>Alert Settings</h2><AlertSoundControls settings={soundSettings} onChange={setSoundSettings} toast={toast}/><div className="soundSettingsActions"><button onClick={()=>setSoundOpen(false)}>Cancel</button><button className="primary" onClick={async()=>{if(await setStore(updateRow(store,'companies',company.id,{...company,settings:soundSettings}))){setSoundOpen(false);toast('Saved')}}}>Save</button></div></div></div>}<div className="tabs">{['All Alerts','Critical','Warning','Info','Resolved','Rules'].map(x=><button key={x} className={tab===x?'active':''} onClick={()=>setTab(x)}>{x}</button>)}</div><div className="kpiRow alertsKpi"><KPI icon={Bell} label="Total Alerts" value={all.length} sub="All time" tone="red"/><KPI icon={AlertTriangle} label="Critical" value={critical} sub="Require attention" tone="red"/><KPI icon={Bell} label="Warning" value={warning} sub="Needs review" tone="orange"/><KPI icon={Info} label="Info" value={info} sub="For your reference"/><KPI icon={CheckCircle2} label="Resolved" value={resolved} sub="Resolved alerts" tone="green"/></div><div className="splitPage"><div className="tableCard"><div className="filters"><div className="searchBox"><Search/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search alerts..."/></div><select value={type} onChange={e=>setType(e.target.value)}><option value="all">All Types</option>{ruleTypes.map(x=><option key={x}>{x}</option>)}</select><select value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All Statuses</option><option>New</option><option>Resolved</option></select></div>{tab!=='Rules'&&<table><thead><tr><th>#</th><th>Alert Type</th><th>Vehicle</th><th>Description</th><th>Time</th><th>Location</th><th>Status</th><th>Actions</th></tr></thead><tbody>{rows.map((a,i)=><tr key={a.id}><td>{i+1}</td><td><b>{a.type}</b></td><td>{a.vehicleName||'—'}</td><td>{a.description||a.title||'—'}</td><td>{fmtDateTime(a.createdAt)}</td><td><Address position={a.latitude!=null?{latitude:a.latitude,longitude:a.longitude,address:a.address}:/^-?\d+(\.\d+)?,\s*-?\d+(\.\d+)?$/.test(a.location||'')?{latitude:Number(a.location.split(',')[0]),longitude:Number(a.location.split(',')[1])}:{address:a.location||'Location unavailable'}}/></td><td><Pill type={a.status==='Resolved'?'ok':'bad'}>{a.status||'New'}</Pill></td><td><div className="rowBtns"><RowActionMenu label={`Actions for ${a.title||a.type||'alert'}`} items={[{label:'View',icon:Eye,onSelect:()=>setSelected(a)},{label:'Delete',icon:Trash2,tone:'danger',onSelect:()=>{setStore(deleteRow(store,'alerts',a.id));toast('Alert deleted')}}]}/></div></td></tr>)}{!rows.length&&<tr><td colSpan="8"><Empty text="No alerts"/></td></tr>}</tbody></table>}<div className="alertRules"><div className="cardTitle"><div><h2>Alert Rules</h2><p>Create and manage custom alert rules for your fleet.</p></div><button onClick={()=>setRuleEdit({})}><Settings/>Manage Rules</button></div><div className="ruleStrip">{store.alertRules.filter(r=>r.companyId===company.id).map(r=><div key={r.id}><span><Bell/><b>{r.name}</b><small>{r.type}</small></span><label className="switch"><input type="checkbox" checked={r.enabled!==false} onChange={e=>setStore(updateRow(store,'alertRules',r.id,{enabled:e.target.checked}))}/><i/></label><button onClick={()=>setRuleEdit(r)}><Edit3/></button><button onClick={()=>setStore(deleteRow(store,'alertRules',r.id))}><Trash2/></button></div>)}</div></div></div>{selected&&<Drawer title="Alert Details" onClose={()=>setSelected(null)}><div className="alertDetailHead"><AlertTriangle/><div><h2>{selected.type}</h2><p>{selected.vehicleName}</p></div><Pill type={selected.status==='Resolved'?'ok':'bad'}>{selected.status||'New'}</Pill></div><div className="detailTabs"><button className="active">Details</button><button onClick={()=>setPage('map')}>Location</button><button onClick={()=>setPage('reports')}>Playback</button></div><div className="infoList"><p><Gauge/><span>Alert Type</span><b>{selected.type}</b></p><p><Car/><span>Vehicle</span><b>{selected.vehicleName||'—'}</b></p><p><Clock3/><span>Time</span><b>{fmtDateTime(selected.createdAt)}</b></p><p><MapPin/><span>Location</span><b><Address position={selected.location||'Location unavailable'}/></b></p><p><Info/><span>Description</span><b>{selected.description||selected.title||'—'}</b></p></div><div className="drawerActions"><button onClick={()=>setPage('map')}><MapPin/>View on Map</button>{selected.status!=='Resolved'&&<button className="primary" onClick={()=>resolve(selected)}><Check/>Resolve</button>}</div></Drawer>}</div>{ruleEdit!==null&&<Modal title={ruleEdit?.id?'Edit Alert Rule':'Create Alert Rule'} subtitle="Set conditions to automatically generate alerts for your fleet." onClose={()=>setRuleEdit(null)} wide><AlertRuleForm initial={ruleEdit||{}} company={company} vehicles={vehicles} drivers={store.drivers.filter(d=>d.companyId===company.id)} store={store} setStore={setStore} onClose={()=>setRuleEdit(null)} toast={toast}/></Modal>}</section>}

function GeofenceForm({initial={},company,vehicles,store,setStore,onClose,toast}){const[d,setD]=useState({name:'',overspeedAlert:false,speedLimit:50,cooldownMinutes:10,type:'circle',lat:25.2854,lng:51.531,radius:Number(company.settings?.geofenceRadius)||500,points:[],active:true,entryAlert:true,exitAlert:true,vehicleIds:[],...initial});const f=(k,v)=>setD(x=>({...x,[k]:v}));async function save(e){e.preventDefault();const issue=validGeofence(d);if(issue){toast(issue);return;}let n=d.id?updateRow(store,'localGeofences',d.id,d):addRow(store,'localGeofences',{...d,companyId:company.id});if(!await setStore(n))return;toast('Geofence saved');onClose()}return <form onSubmit={save} className="geoForm"><div className="formGrid"><Field label="Name *"><input required value={d.name} onChange={e=>f('name',e.target.value)}/></Field><Field label="Type"><select value={d.type} onChange={e=>f('type',e.target.value)}><option value="circle">Circle</option><option value="polygon">Polygon</option></select></Field>{d.type==='circle'&&<Field label="Radius (meters)"><input type="number" value={d.radius} onChange={e=>f('radius',Number(e.target.value))}/></Field>}<Field label="Status"><select value={d.active?'Active':'Inactive'} onChange={e=>f('active',e.target.value==='Active')}><option>Active</option><option>Inactive</option></select></Field><Field label="Vehicles" wide><VehicleSelect vehicles={vehicles} value={d.vehicleIds||[]} onChange={ids=>f('vehicleIds',ids)}/></Field><Field label="Alert Triggers" wide><div className="checks"><label><input type="checkbox" checked={d.entryAlert} onChange={e=>f('entryAlert',e.target.checked)}/>Entry Alert</label><label><input type="checkbox" checked={d.exitAlert} onChange={e=>f('exitAlert',e.target.checked)}/>Exit Alert</label></div></Field><Field label="Geofence overspeed" wide><label><input type="checkbox" checked={d.overspeedAlert===true} onChange={e=>f('overspeedAlert',e.target.checked)}/>Alert only while inside this geofence</label>{d.overspeedAlert&&<div><label>Speed limit (km/h)<input required type="number" min="1" max="400" value={d.speedLimit??50} onChange={e=>f('speedLimit',Number(e.target.value))}/></label><label>Repeat alert after (minutes)<input required type="number" min="1" max="1440" value={d.cooldownMinutes??10} onChange={e=>f('cooldownMinutes',Number(e.target.value))}/></label></div>}</Field><Field label="Description" wide><textarea value={d.description||''} onChange={e=>f('description',e.target.value)}/></Field></div><GeofenceEditor value={d} onChange={setD}/><div className="modalActions"><button type="button" onClick={onClose}>Cancel</button><button className="primary"><Save/>Save Geofence</button></div></form>}

function kmlExport(geos){let body='<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document>';for(const g of geos){body+=`<Placemark><name>${g.name}</name>`;if(g.type==='polygon'&&g.points?.length)body+=`<Polygon><outerBoundaryIs><LinearRing><coordinates>${g.points.map(p=>`${p[1]},${p[0]},0`).join(' ')} ${g.points[0][1]},${g.points[0][0]},0</coordinates></LinearRing></outerBoundaryIs></Polygon>`;else body+=`<Point><coordinates>${g.lng},${g.lat},0</coordinates></Point><description>Circle radius ${g.radius||500} m</description>`;body+='</Placemark>'}body+='</Document></kml>';fileDownload('geofences.kml',body,'application/vnd.google-earth.kml+xml')}
function GeofencesPage({company,vehicles,store,setStore,toast}){const[editing,setEditing]=useState(null),[selected,setSelected]=useState(null),[q,setQ]=useState(''),fileRef=useRef();const rows=store.localGeofences.filter(g=>g.companyId===company.id&&(!q||g.name?.toLowerCase().includes(q.toLowerCase())));const active=rows.filter(g=>g.active!==false).length,events=dedupeAlerts(store.alerts.filter(a=>String(a.companyId)===String(company.id)&&String(a.type).includes('Geofence'))).slice(-30);function importKml(file){if(!file)return;const r=new FileReader();r.onload=()=>{try{const xml=new DOMParser().parseFromString(r.result,'text/xml'),places=[...xml.querySelectorAll('Placemark')];let n=store;for(const p of places){const name=p.querySelector('name')?.textContent||'Imported Geofence',coords=p.querySelector('coordinates')?.textContent?.trim();if(!coords)continue;const pts=coords.split(/\s+/).map(x=>{const [lng,lat]=x.split(',').map(Number);return[lat,lng]}).filter(x=>x.every(Number.isFinite));n=addRow(n,'localGeofences',{companyId:company.id,name,type:pts.length>2?'polygon':'circle',points:pts.length>2?pts:[],lat:pts[0]?.[0]||25.2854,lng:pts[0]?.[1]||51.531,radius:500,active:true,entryAlert:true,exitAlert:true,vehicleIds:[]})}setStore(n);toast('KML imported')}catch{toast('Unable to import KML')}};r.readAsText(file)}return <section className="page"><PageHead title="Geofences" subtitle="Create and manage geofences to monitor vehicle entry and exit activity." actions={<><input ref={fileRef} hidden type="file" accept=".kml" onChange={e=>importKml(e.target.files[0])}/><button onClick={()=>fileRef.current?.click()}><Upload/>Import Geofences</button><button onClick={()=>kmlExport(rows)}><Download/>Export KML</button><button className="primary" onClick={()=>setEditing({})}><Plus/>Add Geofence</button></>}/><div className="kpiRow geoKpi"><KPI icon={MapPin} label="Total Geofences" value={rows.length} sub="All geofences"/><KPI icon={CheckCircle2} label="Active" value={active} sub="Currently active" tone="green"/><KPI icon={Pause} label="Inactive" value={rows.length-active} sub="Disabled" tone="red"/><KPI icon={Activity} label="Total Events (30 Days)" value={events.length} sub="Entry / Exit events" tone="purple"/></div><div className="geoLayout"><div className="geoList"><div className="searchBox"><Search/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search geofences..."/></div>{rows.map(g=><button key={g.id} className={selected?.id===g.id?'selected':''} onClick={()=>setSelected(g)}><i style={{borderColor:g.active!==false?'#1caf66':'#98a6b0'}}/><span><b>{g.name}</b><small>{g.type==='circle'?`Circle • ${g.radius||500} m`:`Polygon • ${g.points?.length||0} points`}</small></span><Pill type={g.active!==false?'ok':'warn'}>{g.active!==false?'Active':'Inactive'}</Pill><MoreHorizontal/></button>)}{!rows.length&&<Empty text="No geofences"/>}</div><div className="geoMap"><MapContainer zoomAnimation={false} fadeAnimation={false} markerZoomAnimation={false} center={[25.2854,51.531]} zoom={11}><Basemap/>{rows.map(g=>g.type==='polygon'&&g.points?.length>2?<Polygon key={g.id} positions={g.points} eventHandlers={{click:()=>setSelected(g)}}/>:<Circle key={g.id} center={[Number(g.lat)||25.2854,Number(g.lng)||51.531]} radius={Number(g.radius)||500} eventHandlers={{click:()=>setSelected(g)}}/>)}</MapContainer></div>{selected&&<div className="geoDetails"><div className="drawerHead"><h3>Geofence Details</h3><button onClick={()=>setSelected(null)}><X/></button></div><div className="geoTitle"><MapPin/><div><h2>{selected.name}</h2><p>{selected.type} • {selected.type==='circle'?`${selected.radius} m`:`${selected.points?.length||0} points`}</p></div><Pill type={selected.active!==false?'ok':'warn'}>{selected.active!==false?'Active':'Inactive'}</Pill></div><div className="infoList"><p><MapPin/><span>Type</span><b>{selected.type}</b></p><p><MapPin/><span>Center</span><b>{selected.lat?.toFixed?.(4)||'—'}, {selected.lng?.toFixed?.(4)||'—'}</b></p><p><Car/><span>Vehicles</span><b>{selected.vehicleIds?.length||0}</b></p><p><Info/><span>Description</span><b>{selected.description||'—'}</b></p></div><div className="drawerActions"><button onClick={()=>setEditing(selected)}><Edit3/>Edit</button><button onClick={()=>{setStore(updateRow(store,'localGeofences',selected.id,{active:selected.active===false}));setSelected({...selected,active:selected.active===false})}}><Pause/>{selected.active===false?'Activate':'Deactivate'}</button><button className="danger" onClick={()=>{setStore(deleteRow(store,'localGeofences',selected.id));setSelected(null)}}><Trash2/>Delete</button></div></div>}</div><div className="card geoEvents"><h2>Recent Geofence Events</h2><table><thead><tr><th>Time</th><th>Vehicle</th><th>Event</th><th>Geofence</th></tr></thead><tbody>{events.length?events.slice().reverse().map(a=><tr key={a.id}><td>{fmtDateTime(a.createdAt)}</td><td>{a.vehicleName}</td><td>{a.type}</td><td>{a.geofenceName||'—'}</td></tr>):<tr><td colSpan="4">No geofence events</td></tr>}</tbody></table></div>{editing!==null&&<Modal title={editing?.id?'Edit Geofence':'Add Geofence'} subtitle="Create a virtual boundary and get alerts when vehicles enter or exit." onClose={()=>setEditing(null)} wide><GeofenceForm initial={editing||{}} company={company} vehicles={vehicles} store={store} setStore={setStore} onClose={()=>setEditing(null)} toast={toast}/></Modal>}</section>}

function maintStatus(m,vehicle){if(m.status==='Completed')return'Completed';const now=new Date(),due=m.dueDate?new Date(m.dueDate):null,km=Number(vehicle?.position?.attributes?.odometer||0)/1000,dueKm=Number(m.dueOdometer||0);if((due&&due<now)||(dueKm&&km>=dueKm))return'Overdue';if((due&&due-now<7*DAY)||(dueKm&&dueKm-km<500))return'Due Soon';return'Scheduled'}
function LocationForm({initial={},kind,company,store,setStore,onClose,toast}){const key=kind==='poi'?'pois':'parkingSlots',[d,setD]=useState({name:'',icon:kind==='poi'?'🏢':undefined,category:kind==='parking'?'Parking':undefined,lat:25.2854,lng:51.531,capacity:kind==='parking'?1:undefined,address:'Doha, Qatar',description:'',active:true,...initial});const f=(k,v)=>setD(x=>({...x,[k]:v}));async function save(e){e.preventDefault();const row={...d,companyId:company.id};setStore(d.id?updateRow(store,key,d.id,row):addRow(store,key,row));toast(`${kind==='poi'?'POI':'Parking slot'} saved`);onClose()}return <form onSubmit={save} className="geoForm"><div className="formGrid"><Field label="Name *"><input required value={d.name} onChange={e=>f('name',e.target.value)}/></Field>{kind==='poi'?<Field label="POI Icon" wide><div className="poiIconPicker">{POI_ICONS.map(x=><button type="button" key={x} className={d.icon===x?'selected':''} onClick={()=>f('icon',x)}>{x}</button>)}</div></Field>:<Field label="Category"><input value={d.category||''} onChange={e=>f('category',e.target.value)}/></Field>}{kind==='parking'&&<Field label="Capacity"><input type="number" min="1" value={d.capacity||1} onChange={e=>f('capacity',Number(e.target.value))}/></Field>}<Field label="Status"><select value={d.active?'Active':'Inactive'} onChange={e=>f('active',e.target.value==='Active')}><option>Active</option><option>Inactive</option></select></Field><Field label="Address" wide><input value={d.address||''} onChange={e=>f('address',e.target.value)}/></Field><Field label="Description" wide><textarea value={d.description||''} onChange={e=>f('description',e.target.value)}/></Field></div><div className="geoPick"><MapContainer zoomAnimation={false} fadeAnimation={false} markerZoomAnimation={false} center={[Number(d.lat)||25.2854,Number(d.lng)||51.531]} zoom={13}><Basemap/><PickMap mode="circle" onCircle={p=>setD(x=>({...x,lat:p.lat,lng:p.lng}))} onPolygon={()=>{}}/><Marker position={[Number(d.lat)||25.2854,Number(d.lng)||51.531]} icon={kind==='poi'?poiMarkerIcon(d.icon,d.name):undefined}/></MapContainer><small>Click the map to set the exact location.</small></div><div className="modalActions"><button type="button" onClick={onClose}>Cancel</button><button className="primary"><Save/>Save</button></div></form>}
function LocationManagerPage({kind,company,store,setStore,toast}){const key=kind==='poi'?'pois':'parkingSlots',title=kind==='poi'?'POI (Points of Interest)':'Parking Slots',[editing,setEditing]=useState(null),[selected,setSelected]=useState(null),[q,setQ]=useState('');const rows=(store[key]||[]).filter(x=>x.companyId===company.id&&(!q||[x.name,x.address].join(' ').toLowerCase().includes(q.toLowerCase())));return <section className="page"><PageHead title={title} subtitle={kind==='poi'?'Create reusable fleet points such as offices, depots, fuel stations and customer sites.':'Manage parking locations and capacities for your fleet.'} actions={<button className="primary" onClick={()=>setEditing({})}><Plus/>{kind==='poi'?'Add POI':'Add Parking Slot'}</button>}/><div className="splitPage"><div className="tableCard"><div className="filters"><div className="searchBox"><Search/><input value={q} onChange={e=>setQ(e.target.value)} placeholder={`Search ${kind==='poi'?'POI':'parking'}...`}/></div></div><table><thead><tr><th>#</th><th>Name</th><th>{kind==='poi'?'Icon':'Category'}</th><th>Address</th>{kind==='parking'&&<th>Capacity</th>}<th>Status</th><th>Actions</th></tr></thead><tbody>{rows.map((x,i)=><tr key={x.id}><td>{i+1}</td><td><b>{x.name}</b></td><td>{kind==='poi'?<span className="poiTableIcon">{poiIcon(x.icon)}</span>:(x.category||'—')}</td><td>{x.address||'—'}</td>{kind==='parking'&&<td>{x.capacity||'—'}</td>}<td><Pill type={x.active!==false?'ok':'bad'}>{x.active!==false?'Active':'Inactive'}</Pill></td><td><div className="rowBtns"><RowActionMenu label={`Actions for ${x.name}`} items={[{label:'View',icon:Eye,onSelect:()=>setSelected(x)},{label:'Edit',icon:Edit3,onSelect:()=>setEditing(x)},{label:'Delete',icon:Trash2,tone:'danger',onSelect:()=>{setStore(deleteRow(store,key,x.id));toast('Deleted')}}]}/></div></td></tr>)}{!rows.length&&<tr><td colSpan={kind==='parking'?7:6}><Empty text={`No ${kind==='poi'?'POI':'parking slots'} yet`}/></td></tr>}</tbody></table></div>{selected&&<Drawer title={`${kind==='poi'?'POI':'Parking'} Details`} onClose={()=>setSelected(null)}><div className="infoList"><p><MapPin/><span>Name</span><b>{selected.name}</b></p>{kind==='poi'?<p><MapPin/><span>Icon</span><b className="poiDetailIcon">{poiIcon(selected.icon)}</b></p>:<p><Layers3/><span>Category</span><b>{selected.category||'—'}</b></p>}<p><MapPin/><span>Address</span><b>{selected.address||'—'}</b></p><p><Globe2/><span>Coordinates</span><b>{Number(selected.lat).toFixed(5)}, {Number(selected.lng).toFixed(5)}</b></p>{kind==='parking'&&<p><Car/><span>Capacity</span><b>{selected.capacity||'—'}</b></p>}</div><div className="locationMiniMap"><MapContainer zoomAnimation={false} fadeAnimation={false} markerZoomAnimation={false} center={[Number(selected.lat)||25.2854,Number(selected.lng)||51.531]} zoom={14}><Basemap/><Marker position={[Number(selected.lat)||25.2854,Number(selected.lng)||51.531]} icon={kind==='poi'?poiMarkerIcon(selected.icon,selected.name):undefined}/></MapContainer></div><div className="drawerActions"><button onClick={()=>setEditing(selected)}><Edit3/>Edit</button></div></Drawer>}</div>{editing!==null&&<Modal title={editing?.id?`Edit ${kind==='poi'?'POI':'Parking Slot'}`:`Add ${kind==='poi'?'POI':'Parking Slot'}`} onClose={()=>setEditing(null)} wide><LocationForm initial={editing||{}} kind={kind} company={company} store={store} setStore={setStore} onClose={()=>setEditing(null)} toast={toast}/></Modal>}</section>}
function expiryDays(v){const raw=v?.local?.expirationDate||v?.local?.expiryDate||v?.local?.expiry||v?.local?.expiresAt||v?.expirationDate||v?.expiryDate||v?.expiry;if(!raw)return null;const t=Date.parse(raw);if(!Number.isFinite(t))return null;return Math.ceil((t-Date.now())/86400000)}
const EXPIRY_NOTICE_DAYS=30;
function ExpiryBanner({banner}){const heading=String(banner?.heading||'').trim(),text=String(banner?.text||'').trim(),color=/^#[0-9a-f]{6}$/i.test(String(banner?.textColor||''))?banner.textColor:'#d71920';if(!heading&&!text)return null;return <div className="expiryTicker" role="status">{heading&&<div className="expiryTickerHeading">{heading}</div>}{text&&<div className="expiryTickerViewport"><div className="expiryTickerTrack" style={{'--ticker-color':color}}><span>{text}</span><span aria-hidden="true">{text}</span></div></div>}</div>}
function NewsPage({news,onMarkRead}){return <section className="page newsPage"><PageHead title="News & Updates" subtitle="Announcements, image greetings, and service notices from your Super Admin."/><div className="newsUserList">{news.length?news.map(item=><article className={item.read?'':'unread'} key={item.id} onClick={()=>!item.read&&onMarkRead(item.id)}>{(item.imageData||item.imageUrl)&&<img className="newsUserImage" src={item.imageData||item.imageUrl} alt=""/>}<div className="newsUserIcon"><Megaphone/></div><div className="newsUserContent"><div className="newsUserMeta"><span className="newsTypeBadge">{item.kind==='image'?'Greeting':item.kind==='service'?'Service message':'Announcement'}</span>{!item.read&&<span>New</span>}</div>{item.heading&&<h2>{item.heading}</h2>}{item.description&&<p>{item.description}</p>}<small>{new Date(item.createdAt).toLocaleString()}</small></div></article>):<div className="card newsEmpty"><Megaphone/><h2>No news yet</h2><p>New announcements from your Super Admin will appear here.</p></div>}</div></section>}
function NewsPopups({news,onMarkRead,onOpen}){const[sessionDismissed,setSessionDismissed]=useState(()=>{try{return JSON.parse(sessionStorage.getItem('inviha_news_popup_dismissed')||'[]')}catch{return[]}});const dismiss=id=>{const next=[...new Set([...sessionDismissed,String(id)])];setSessionDismissed(next);try{sessionStorage.setItem('inviha_news_popup_dismissed',JSON.stringify(next))}catch{}onMarkRead(id)};const item=news.find(x=>!x.read&&!sessionDismissed.includes(String(x.id)))||news.find(x=>x.kind==='image'&&!sessionDismissed.includes(String(x.id)));if(!item)return null;const image=item.imageData||item.imageUrl;const imageOnly=item.kind==='image'&&!!image&&!item.heading&&!item.description;return <div className={`newsPopup newsPopupModal${imageOnly?' newsPopupImageOnly':''}`} role="dialog" aria-label="News update"><button type="button" className="newsPopupX" aria-label="Close" onClick={()=>dismiss(item.id)}>×</button>{image&&<img className="newsPopupImage" src={image} alt=""/>}<div className="newsPopupBody">{!imageOnly&&<><small className="newsPopupType">{item.kind==='service'?'Service message':'Important update'}</small>{item.heading&&<h2>{item.heading}</h2>}{item.description&&<p>{item.description}</p>}<small className="newsPopupDate">{new Date(item.createdAt).toLocaleString()}</small></>}<div><button type="button" onClick={()=>{dismiss(item.id);onOpen()}}>View News <ChevronRight/></button><button type="button" className="newsPopupClose" onClick={()=>dismiss(item.id)}>Close</button></div></div></div>}function ProfilePage({company,setPage,accountExpiry}){return <section className="page"><PageHead title="My Profile" subtitle="Company administrator profile." actions={<button className="primary" onClick={()=>setPage('settings')}><Edit3/>Edit in Settings</button>}/><div className="card profilePageCard"><div className="profileHead"><div className="avatarLarge">{(company.adminName||company.contact||'A')[0]}</div><div><h2>{company.adminName||company.contact||'Company Admin'}</h2><p>Company Admin • {company.name}</p></div></div><div className="infoList"><p><Mail/><span>Email</span><b>{company.email||'—'}</b></p><p><Phone/><span>Phone</span><b>{company.phone||'—'}</b></p><p><MapPin/><span>Address</span><b>{company.address||'—'}</b></p><p><Globe2/><span>Time Zone</span><b>{company.timezone||'Asia/Qatar'}</b></p><p><Clock3/><span>Company expiry</span><b>{company.expiry?String(company.expiry).slice(0,10):'Unlimited'}</b></p><p><Clock3/><span>Account expiry</span><b>{accountExpiry?String(accountExpiry).replace('T',' '):'Unlimited'}</b></p></div></div></section>}
function MaintenanceForm({initial={},company,vehicles,store,setStore,onClose,toast}){const[d,setD]=useState({serviceType:'Engine Oil',intervalValue:10000,intervalUnit:'Kilometers',reminderBefore:Number(company.settings?.maintenanceReminderDays??7),priority:'Normal',autoNext:true,...initial,companyId:company.id});const f=(k,v)=>setD(x=>({...x,[k]:v}));async function save(e){e.preventDefault();let n=d.id?updateRow(store,'maintenance',d.id,d):addRow(store,'maintenance',d);if(!await setStore(n))return;toast('Maintenance saved');onClose()}return <form className="formGrid" onSubmit={save}><Field label="Vehicle *"><select required value={d.vehicleId||''} onChange={e=>f('vehicleId',e.target.value)}><option value="">Select vehicle</option>{vehicles.map(v=><option key={v.id} value={v.local?.id||v.id}>{v.name}</option>)}</select></Field><Field label="Title *"><input required value={d.title||''} onChange={e=>f('title',e.target.value)} placeholder="Engine Oil Change"/></Field><Field label="Service Type *"><select value={d.serviceType} onChange={e=>f('serviceType',e.target.value)}>{['Engine Oil','Tire Rotation','Brake Inspection','Battery Check','Air Filter','General Service','Repair'].map(x=><option key={x}>{x}</option>)}</select></Field><Field label="Service Interval"><div className="pair"><input type="number" value={d.intervalValue} onChange={e=>f('intervalValue',Number(e.target.value))}/><select value={d.intervalUnit} onChange={e=>f('intervalUnit',e.target.value)}><option>Kilometers</option><option>Days</option><option>Months</option></select></div></Field><Field label="Due Date"><input type="date" value={d.dueDate||''} onChange={e=>f('dueDate',e.target.value)}/></Field><Field label="Due Odometer"><input type="number" value={d.dueOdometer||''} onChange={e=>f('dueOdometer',e.target.value)}/></Field><Field label="Reminder Before"><input type="number" value={d.reminderBefore} onChange={e=>f('reminderBefore',Number(e.target.value))}/></Field><Field label="Priority"><select value={d.priority} onChange={e=>f('priority',e.target.value)}><option>Low</option><option>Normal</option><option>High</option></select></Field><Field label="Cost"><input type="number" value={d.cost||''} onChange={e=>f('cost',e.target.value)}/></Field><Field label="Notes" wide><textarea value={d.notes||''} onChange={e=>f('notes',e.target.value)}/></Field><Field label="Next Service" wide><label className="toggleLine"><input type="checkbox" checked={d.autoNext} onChange={e=>f('autoNext',e.target.checked)}/> Create next service automatically when completed</label></Field><div className="modalActions wide"><button type="button" onClick={onClose}>Cancel</button><button className="primary"><Save/>Save Maintenance</button></div></form>}
function MaintenancePage({company,vehicles,store,setStore,toast}){const[editing,setEditing]=useState(null),[selected,setSelected]=useState(null),[q,setQ]=useState('');const rows=store.maintenance.filter(m=>m.companyId===company.id&&(!q||JSON.stringify(m).toLowerCase().includes(q.toLowerCase()))).map(m=>({...m,computedStatus:maintStatus(m,vehicles.find(v=>String(v.local?.id||v.id)===String(m.vehicleId)))}));function complete(m){let n=updateRow(store,'maintenance',m.id,{status:'Completed',completedAt:new Date().toISOString(),lastServiceDate:new Date().toISOString().slice(0,10)});if(m.autoNext){const next={...m,id:undefined,status:'Scheduled',title:m.title,createdAt:undefined};if(m.intervalUnit==='Days')next.dueDate=new Date(Date.now()+Number(m.intervalValue||1)*DAY).toISOString().slice(0,10);else if(m.intervalUnit==='Months'){const d=new Date();d.setMonth(d.getMonth()+Number(m.intervalValue||1));next.dueDate=d.toISOString().slice(0,10)}else next.dueOdometer=Number(m.dueOdometer||0)+Number(m.intervalValue||0);n=addRow(n,'maintenance',next)}setStore(n);toast('Maintenance completed')}return <section className="page"><PageHead title="Maintenance" subtitle="Schedule and track vehicle maintenance to keep your fleet in optimal condition." actions={<button className="primary" onClick={()=>setEditing({})}><Plus/>Add Maintenance</button>}/><div className="splitPage"><div className="tableCard"><div className="filters"><div className="searchBox"><Search/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search maintenance..."/></div></div><table><thead><tr><th>#</th><th>Vehicle</th><th>Service Type</th><th>Due Date</th><th>Due Odometer</th><th>Status</th><th>Cost</th><th>Actions</th></tr></thead><tbody>{rows.map((m,i)=>{const v=vehicles.find(v=>String(v.local?.id||v.id)===String(m.vehicleId));return <tr key={m.id}><td>{i+1}</td><td>{v?.name||'—'}</td><td>{m.title||m.serviceType}</td><td>{fmtDate(m.dueDate)}</td><td>{m.dueOdometer?`${m.dueOdometer} km`:'—'}</td><td><Pill type={m.computedStatus==='Overdue'?'bad':m.computedStatus==='Due Soon'?'warn':'ok'}>{m.computedStatus}</Pill></td><td>{m.cost||'—'}</td><td><div className="rowBtns"><RowActionMenu label={`Actions for ${m.title||m.serviceType||'maintenance record'}`} items={[{label:'View',icon:Eye,onSelect:()=>setSelected(m)},{label:'Edit',icon:Edit3,onSelect:()=>setEditing(m)},{label:'Delete',icon:Trash2,tone:'danger',onSelect:()=>setStore(deleteRow(store,'maintenance',m.id))}]}/></div></td></tr>})}{!rows.length&&<tr><td colSpan="8"><Empty text="No maintenance records"/></td></tr>}</tbody></table></div>{selected&&<Drawer title="Maintenance Details" onClose={()=>setSelected(null)}><div className="alertDetailHead"><Wrench/><div><h2>{selected.title||selected.serviceType}</h2><p>{vehicles.find(v=>String(v.local?.id||v.id)===String(selected.vehicleId))?.name||'—'}</p></div><Pill type={maintStatus(selected,vehicles.find(v=>String(v.local?.id||v.id)===String(selected.vehicleId)))==='Overdue'?'bad':'ok'}>{maintStatus(selected,vehicles.find(v=>String(v.local?.id||v.id)===String(selected.vehicleId)))}</Pill></div><div className="infoList"><p><Wrench/><span>Service Type</span><b>{selected.serviceType}</b></p><p><CalendarDays/><span>Due Date</span><b>{fmtDate(selected.dueDate)}</b></p><p><Gauge/><span>Due Odometer</span><b>{selected.dueOdometer||'—'}</b></p><p><Info/><span>Priority</span><b>{selected.priority}</b></p><p><FileText/><span>Notes</span><b>{selected.notes||'—'}</b></p></div>{selected.status!=='Completed'&&<button className="primary full" onClick={()=>{complete(selected);setSelected(null)}}><Check/>Mark as Completed</button>}<div className="drawerActions"><button onClick={()=>setEditing(selected)}><Edit3/>Edit</button><button className="danger" onClick={()=>{setStore(deleteRow(store,'maintenance',selected.id));setSelected(null)}}><Trash2/>Delete</button></div></Drawer>}</div>{editing!==null&&<Modal title={editing?.id?'Edit Maintenance':'Add Maintenance'} subtitle="Schedule a maintenance service for your vehicle." onClose={()=>setEditing(null)} wide><MaintenanceForm initial={editing||{}} company={company} vehicles={vehicles} store={store} setStore={setStore} onClose={()=>setEditing(null)} toast={toast}/></Modal>}</section>}

const sensorDefaults=[['Ignition','Digital Input','ignition',''],['Engine','Digital Input','engineRunning',''],['Battery Level','Analog Input','batteryLevel','%'],['External Power','Analog Input','power','V'],['GSM Signal','Signal','rssi','%'],['GPS Status','GPS','valid',''],['Seat Belt','Digital Input','seatBelt',''],['Driver ID','RFID / iButton','driverUniqueId',''],['Fuel Level','Analog Input','fuel','%'],['Temperature','Analog Input','temperature','°C'],['Door Sensor','Digital Input','door',''],['PTO','Digital Input','pto',''],['Motion','Digital Input','motion','']];
function sensorVal(v,s,store){if(s.type==='RFID / iButton'||/^(driver|driver id|rfid\/?ibutton)$/i.test(s.name||'')||['driver_identifier','driverUniqueId','rfid','ibutton'].includes(s.sourceKey))return v?.currentDriver?.identifier?`${v.currentDriver.name} · ${v.currentDriver.identifier}`:'Not identified';const p=v?.position;if(!p)return'Not available';if(s.sourceKey==='valid')return p.valid===false?'Invalid':'Fixed';if(['driverUniqueId','driver_identifier','rfid','ibutton'].includes(s.sourceKey))return v.currentDriver?.identifier?`${v.currentDriver.name} · ${v.currentDriver.identifier}`:'Not identified';return sensorReading(p,s)}

function SensorForm({initial={},company,vehicles,store,setStore,onClose,toast}){const[d,setD]=useState({name:'Ignition',type:'Digital Input',sourceKey:'ignition',unit:'',enabled:true,...initial,companyId:company.id});const f=(k,v)=>setD(x=>({...x,[k]:v}));const driverSensor=d.type==='RFID / iButton'||/^(driver|driver id|rfid\/?ibutton)$/i.test(d.name||'');async function save(e){e.preventDefault();if(driverSensor){d.type='RFID / iButton';d.sourceKey='driver_identifier';}let n=d.id?updateRow(store,'sensorConfigs',d.id,d):addRow(store,'sensorConfigs',d);if(!await setStore(n))return;toast('Sensor configuration saved');onClose()}return <form onSubmit={save} className="formGrid"><Field label="Vehicle *"><select required value={d.vehicleId||''} onChange={e=>f('vehicleId',e.target.value)}><option value="">Select vehicle</option>{vehicles.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select></Field><Field label="Sensor preset"><select value={sensorPresets[d.name]?d.name:'Custom'} onChange={e=>{const name=e.target.value;if(name==='Custom')return;setD(x=>({...x,name,...sensorPresets[name],scale:1,offset:0,invert:false,onLabel:'ON',offLabel:'OFF',normalValue:''}))}}>{[...Object.keys(sensorPresets),'Custom'].map(x=><option key={x}>{x}</option>)}</select></Field><Field label="Sensor Name *"><input required value={d.name} onChange={e=>f('name',e.target.value)}/></Field><Field label="Sensor Type"><select value={d.type} onChange={e=>f('type',e.target.value)}><option>Digital Input</option><option>Digital Output</option><option>Analog Input</option><option>RFID / iButton</option><option>GPS</option><option>Signal</option></select></Field><Field label="Telemetry / I/O Source Key *"><input required readOnly={driverSensor} value={driverSensor?'driver_identifier':d.sourceKey} onChange={e=>f('sourceKey',e.target.value)} placeholder="ignition / input / io200"/></Field><Field label="Device protocol / profile"><input value={d.deviceProfile||''} onChange={e=>f('deviceProfile',e.target.value)} placeholder="Protocol and model"/></Field>{d.name==='Overspeed'?<Field label="Speed limit (km/h)"><input required type="number" min="1" value={d.speedLimit??100} onChange={e=>f('speedLimit',Number(e.target.value))}/><small>Shows whether live speed exceeds this limit. Create an Overspeed alert rule to send a notification.</small></Field>:digitalSensor(d)?<><Field label="ON label"><input required value={d.onLabel||'ON'} onChange={e=>f('onLabel',e.target.value)}/></Field><Field label="OFF label"><input required value={d.offLabel||'OFF'} onChange={e=>f('offLabel',e.target.value)}/></Field><Field label="Invert ON/OFF"><input type="checkbox" checked={!!d.invert} onChange={e=>f('invert',e.target.checked)}/></Field></>:d.type==='RFID / iButton'?<div className="note wide">Displays the identified driver from the Driver Identification mapping above. No battery, ignition, or numeric scaling is used.</div>:<><Field label="Scale"><input type="number" step="any" value={d.scale??1} onChange={e=>f('scale',Number(e.target.value))}/></Field><Field label="Offset"><input type="number" step="any" value={d.offset??0} onChange={e=>f('offset',Number(e.target.value))}/></Field><Field label="Unit"><input value={d.unit||''} onChange={e=>f('unit',e.target.value)}/></Field></>}<Field label="Notes" wide><textarea value={d.notes||''} onChange={e=>f('notes',e.target.value)}/></Field><Field label="Status" wide><label className="toggleLine"><input type="checkbox" checked={d.enabled} onChange={e=>f('enabled',e.target.checked)}/> Enable this sensor</label></Field><div className="modalActions wide"><button type="button" onClick={onClose}>Cancel</button><button className="primary"><Save/>Save Sensor</button></div></form>}
function SensorsPage({company,vehicles,store,setStore,toast}){const [id,setId]=useState(''),[editing,setEditing]=useState(null),[showIo,setShowIo]=useState(false);const v=vehicles.find(x=>String(x.id)===id)||vehicles[0];async function removeSensor(sensor){if(!window.confirm(`Delete ${sensor.name} from ${v?.name||'this vehicle'}?`))return;const next={...store,sensorConfigs:(store.sensorConfigs||[]).filter(x=>String(x.id)!==String(sensor.id))};if(await setStore(next))toast('Sensor deleted.')}return <section className="page"><PageHead title="Sensors & I/O" subtitle="Select a vehicle, then add, edit or delete its sensors and manage physical I/O mappings." actions={<button className="primary" onClick={()=>setEditing({vehicleId:v?.id})} disabled={!v}><Plus/>Add Sensor</button>}/><div className="card sensorsIoPage"><label>Vehicle<select value={v?.id||''} onChange={e=>{setId(e.target.value);setShowIo(false)}}><option value="" disabled>Select vehicle</option>{vehicles.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>{v?<><AssignedSensors vehicle={v} store={store} management onEdit={setEditing} onDelete={removeSensor} onMap={()=>setShowIo(true)}/>{showIo?<section className="ioManagementSection"><header><div><h2>I/O Mapping</h2><p>Advanced setup for physical DIN, AIN, DOUT, 1-Wire and reader channels.</p></div><button type="button" onClick={()=>setShowIo(false)}>Close I/O Mapping</button></header><SensorsIoPanel vehicleId={v.id} request={profileRequest} onSaved={()=>{toast('I/O mappings saved');window.dispatchEvent(new Event('inviha-refresh'))}}/></section>:null}</>:<p>Add a vehicle before configuring sensors.</p>}</div>{editing!==null&&<SensorConfigForm initial={editing} company={company} vehicles={vehicles} store={store} setStore={setStore} toast={toast} onClose={()=>setEditing(null)}/>}</section>}

const userModules=['Map','Vehicles','Drivers','Reports','Alerts','Geofences','Maintenance','Sensors','Users','Settings','Immobilizer'];
function UserForm({initial={},company,vehicles,store,setStore,onClose,toast}){const[showPassword,setShowPassword]=useState(false),[d,setD]=useState({role:company.settings?.defaultRole||'Viewer',status:'Active',language:'English',timezone:'Asia/Qatar',permissions:Object.fromEntries(userModules.map(x=>[x,x!=='Immobilizer'])),vehicleIds:[],...initial,companyId:company.id});const f=(k,v)=>setD(x=>({...x,[k]:v,...(k==='role'&&store.roleTemplates?.[company.id]?.[v]?{permissions:store.roleTemplates[company.id][v]}:{})}));const allSelected=vehicles.length>0&&vehicles.every(v=>(d.vehicleIds||[]).some(id=>String(id)===String(v.id)));async function save(e){e.preventDefault();if(!d.id&&String(d.password||'').length<4)return toast('Password must contain at least 4 characters.');if(d.id&&d.password&&String(d.password).length<4)return toast('Password must contain at least 4 characters.');try{await api.saveUser(d);await reloadUsers();toast('User saved to server');onClose()}catch(e){toast('User not saved: '+e.message)}}async function reloadUsers(){const users=await api.users();await setStore({...store,users})}const timezones=[['Asia/Qatar','Doha / Qatar (GMT+3)'],['Asia/Kolkata','Delhi / India (GMT+5:30)'],['Asia/Dubai','Dubai / UAE (GMT+4)'],['Asia/Riyadh','Riyadh / Saudi Arabia (GMT+3)'],['Europe/London','London (GMT+0)'],['Europe/Paris','Paris (GMT+1)'],['America/New_York','New York (GMT-5)'],['America/Los_Angeles','Los Angeles (GMT-8)'],['Asia/Singapore','Singapore (GMT+8)'],['Asia/Tokyo','Tokyo (GMT+9)'],['Australia/Sydney','Sydney (GMT+10)'],['UTC','UTC (GMT+0)']];return <form className="userForm" onSubmit={save}><div className="formGrid"><Field label="Full Name *"><input required value={d.name||''} onChange={e=>f('name',e.target.value)}/></Field><Field label="Role *"><select value={d.role} onChange={e=>f('role',e.target.value)}><option>Company Admin</option><option>Fleet Manager</option><option>Dispatcher</option><option>Supervisor</option><option>Viewer</option></select></Field><Field label="Email *"><input required type="email" value={d.email||''} onChange={e=>f('email',e.target.value)}/></Field><Field label="Status"><select value={d.status} onChange={e=>f('status',e.target.value)}><option>Active</option><option>Inactive</option></select></Field><Field label="Phone"><input value={d.mobile||''} onChange={e=>f('mobile',e.target.value)}/></Field><Field label="Password *"><span className="fleetPassword"><input required={!d.id} minLength={4} type={showPassword?"text":"password"} value={d.password||''} onChange={e=>f('password',e.target.value)}/><button type="button" aria-label={showPassword?"Hide password":"Show password"} onClick={()=>setShowPassword(!showPassword)}><Eye/></button></span></Field><Field label="Language"><select value={d.language} onChange={e=>f('language',e.target.value)}><option>English</option><option>Arabic</option></select></Field><Field label="Time Zone"><select value={d.timezone||'Asia/Qatar'} onChange={e=>f('timezone',e.target.value)}>{timezones.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></Field><Field label="Vehicle Access" wide><div className="checks tiles"><label className="selectAllVehicles"><input type="checkbox" checked={allSelected} onChange={e=>f('vehicleIds',e.target.checked?vehicles.map(v=>v.id):[])}/>Select all vehicles</label>{vehicles.map(v=><label key={v.id}><input type="checkbox" checked={(d.vehicleIds||[]).some(id=>String(id)===String(v.id))} onChange={e=>f('vehicleIds',e.target.checked?[...(d.vehicleIds||[]).filter(id=>String(id)!==String(v.id)),v.id]:(d.vehicleIds||[]).filter(x=>String(x)!==String(v.id)))}/>{v.name}</label>)}</div></Field><Field label="Permissions" wide><div className="checks tiles">{userModules.map(x=><label key={x}><input type="checkbox" checked={x==='Immobilizer'?d.permissions?.[x]===true:d.permissions?.[x]!==false} onChange={e=>f('permissions',{...(d.permissions||{}),[x]:e.target.checked})}/>{x}</label>)}</div></Field></div><div className="modalActions"><button type="button" onClick={onClose}>Cancel</button><button className="primary"><Save/>Create / Save User</button></div></form>}
function UsersPage({company,vehicles,store,setStore,toast}){const[editing,setEditing]=useState(null),[selected,setSelected]=useState(null),[q,setQ]=useState(''),[role,setRole]=useState('all'),[roleSettings,setRoleSettings]=useState(false),[userTab,setUserTab]=useState('details');const rows=store.users.filter(u=>u.companyId===company.id&&(role==='all'||u.role===role)&&(!q||[u.name,u.email,u.role].join(' ').toLowerCase().includes(q.toLowerCase())));function resetPwd(u){toast('Open Edit and enter a new password, then save it to the server.')}return <section className="page"><PageHead title="Users" subtitle="Manage company users, roles, vehicle access, and permissions." actions={<><button onClick={()=>setRoleSettings(true)}><Settings/>Role Settings</button><button className="primary" onClick={()=>setEditing({})}><Plus/>Add User</button></>}/><div className="splitPage"><div className="tableCard"><div className="filters"><div className="searchBox"><Search/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search users..."/></div><select value={role} onChange={e=>setRole(e.target.value)}><option value="all">All Roles</option><option>Company Admin</option><option>Fleet Manager</option><option>Dispatcher</option><option>Supervisor</option><option>Viewer</option></select></div><table><thead><tr><th>#</th><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Vehicle Access</th><th>Actions</th></tr></thead><tbody>{rows.map((u,i)=><tr key={u.id}><td>{i+1}</td><td><div className="entity"><span className="avatarSmall">{u.name?.[0]||'U'}</span><b>{u.name}</b></div></td><td>{u.email}</td><td><Pill type="info">{u.role}</Pill></td><td><Pill type={u.status==='Active'?'ok':'bad'}>{u.status||'Active'}</Pill></td><td>{u.vehicleIds?.length||0}</td><td><div className="rowBtns"><RowActionMenu label={`Actions for ${u.name}`} items={[{label:'View',icon:Eye,onSelect:()=>setSelected(u)},{label:'Edit',icon:Edit3,onSelect:()=>setEditing(u)},{label:'Deactivate',icon:Power,tone:'danger',onSelect:async()=>{try{await api.saveUser({...u,status:'Inactive'});await setStore({...store,users:await api.users()});toast('Account deactivated')}catch(e){toast(e.message)}}}]}/></div></td></tr>)}{!rows.length&&<tr><td colSpan="7"><Empty text="No company users yet"/></td></tr>}</tbody></table></div>{selected&&<Drawer title="User Details" onClose={()=>setSelected(null)}><div className="profileHead"><div className="avatarLarge">{selected.name?.[0]}</div><div><h2>{selected.name}</h2><p>{selected.email}</p></div><Pill>{selected.status}</Pill></div><div className="detailTabs"><button className={userTab==='details'?'active':''} onClick={()=>setUserTab('details')}>Details</button><button className={userTab==='permissions'?'active':''} onClick={()=>setUserTab('permissions')}>Permissions</button><button className={userTab==='activity'?'active':''} onClick={()=>setUserTab('activity')}>Activity</button></div>{userTab==='details'&&<div className="infoList"><p><UserRound/><span>Full Name</span><b>{selected.name}</b></p><p><Mail/><span>Email</span><b>{selected.email}</b></p><p><Phone/><span>Phone</span><b>{selected.mobile||'—'}</b></p><p><ShieldCheck/><span>Role</span><b>{selected.role}</b></p><p><Car/><span>Vehicles</span><b>{selected.vehicleIds?.length||0} assigned</b></p><p><Globe2/><span>Language</span><b>{selected.language}</b></p></div>}{userTab==='permissions'&&<div className="checks tiles roleChecks">{userModules.map(x=><label key={x}><input type="checkbox" readOnly checked={x==='Immobilizer'?selected.permissions?.[x]===true:selected.permissions?.[x]!==false}/>{x}</label>)}</div>}{userTab==='activity'&&<div className="infoList"><p><Clock3/><span>Last Login</span><b>{selected.lastLogin?fmtDateTime(selected.lastLogin):'Not recorded'}</b></p><p><Activity/><span>Status</span><b>{selected.status||'Active'}</b></p><p><Car/><span>Vehicle Scope</span><b>{selected.vehicleIds?.length||0} vehicles</b></p></div>}<div className="drawerActions"><button onClick={()=>setEditing(selected)}><Edit3/>Edit</button><button onClick={()=>resetPwd(selected)}><KeyRound/>Reset Password</button><button className="danger" onClick={async()=>{try{await api.saveUser({...selected,status:'Inactive'});await setStore({...store,users:await api.users()});setSelected({...selected,status:'Inactive'})}catch(e){toast(e.message)}}}><Power/>Deactivate</button></div></Drawer>}</div>{editing!==null&&<Modal title={editing?.id?'Edit User':'Add User'} subtitle="Create a company user with role, vehicle access and permissions." onClose={()=>setEditing(null)} wide><UserForm initial={editing||{}} company={company} vehicles={vehicles} store={store} setStore={setStore} onClose={()=>setEditing(null)} toast={toast}/></Modal>}{roleSettings&&<Modal title="Role Settings" onClose={()=>setRoleSettings(false)}><RoleSettings company={company} store={store} setStore={setStore} onClose={()=>setRoleSettings(false)} toast={toast}/></Modal>}</section>}
function RoleSettings({company,store,setStore,onClose,toast}){const[role,setRole]=useState('Viewer'),[perms,setPerms]=useState(()=>store.roleTemplates?.[company.id]?.Viewer||Object.fromEntries(userModules.map(x=>[x,x!=='Immobilizer'])));useEffect(()=>setPerms(store.roleTemplates?.[company.id]?.[role]||Object.fromEntries(userModules.map(x=>[x,x!=='Immobilizer']))),[role]);function save(){setStore(saveStore({...store,roleTemplates:{...store.roleTemplates,[company.id]:{...(store.roleTemplates?.[company.id]||{}),[role]:perms}}}));toast('Role template saved');onClose()}return <div><Field label="Role"><select value={role} onChange={e=>setRole(e.target.value)}><option>Fleet Manager</option><option>Dispatcher</option><option>Supervisor</option><option>Viewer</option></select></Field><div className="checks tiles roleChecks">{userModules.map(x=><label key={x}><input type="checkbox" checked={x==='Immobilizer'?perms[x]===true:perms[x]!==false} onChange={e=>setPerms({...perms,[x]:e.target.checked})}/>{x}</label>)}</div><div className="modalActions"><button onClick={onClose}>Cancel</button><button className="primary" onClick={save}>Save Role</button></div></div>}


function AuthenticatedApp({resetSession}){const[store,setStoreRaw]=useState(()=>ensureCompany(loadStore())),[devices,setDevices]=useState([]),[positions,setPositions]=useState([]),[page,setPageRaw]=useState(()=>readClientPage('company',window.location.pathname)),[selected,setSelected]=useState(null),[toast,setToast]=useState(''),[lastRefresh,setLastRefresh]=useState(null),[authUser,setAuthUser]=useState(null),[authChecked,setAuthChecked]=useState(false),[serverStateLoaded,setServerStateLoaded]=useState(false);const company=store.companies[0];const[news,setNews]=useState([]),[newsLoaded,setNewsLoaded]=useState(false);useLanguageSetting(company?.language);
useEffect(()=>{
 if(!authUser?.id)return;
 let checking=false;
 const checkSession=event=>{
  if(event.detail==='/auth/me'){
   window.removeEventListener('masar-company-unauthorized',checkSession);
   resetSession();
  }else if(!checking){
   checking=true;
   api.me().catch(()=>{}).finally(()=>{checking=false});
  }
 };
 window.addEventListener('masar-company-unauthorized',checkSession);
 return ()=>window.removeEventListener('masar-company-unauthorized',checkSession);
},[authUser?.id,resetSession]);
useEffect(()=>{if(!authUser)return;let alive=true;const syncExpiry=async()=>{try{const [co,u,remote]=await Promise.all([api.company(),api.me(),api.companyState()]);if(!alive||saving.current)return;setAuthUser(u);if(Number.isSafeInteger(Number(remote?.version)))version.current=Number(remote.version);const profile=remote?.data?.companyProfile||{},preferences=remote?.data?.companyPreferences||{};setStoreRaw(prev=>saveStore(withCompanySettingsSnapshot(prev,co?.id,profile,preferences,{expiry:co.metadata?.expiry||''})))}catch{}};const timer=setInterval(syncExpiry,30000);window.addEventListener('focus',syncExpiry);return()=>{alive=false;clearInterval(timer);window.removeEventListener('focus',syncExpiry)}},[authUser?.id]);useEffect(()=>{if(!authUser)return;let active=true;const loadNews=()=>api.news().then(rows=>{if(active){setNews(Array.isArray(rows)?rows:[]);setNewsLoaded(true)}}).catch(()=>{});loadNews();const timer=setInterval(loadNews,15000);return()=>{active=false;clearInterval(timer)}},[authUser?.id]);useDriverUpdates(!!authUser);useAlertSound(store.alerts,company,serverStateLoaded);const version=useRef(0),saving=useRef(false),ruleNormalizationAttempt=useRef('');const[saveStatus,setSaveStatus]=useState('');useEffect(()=>{if(!saveStatus||/saving/i.test(saveStatus))return;const t=setTimeout(()=>setSaveStatus(''),/not saved|unable|failed/i.test(saveStatus)?8000:3000);return()=>clearTimeout(t)},[saveStatus]);const setStore=async n=>{if(authUser?.role!=='company_admin'&&(!authUser?.metadata?.displayRole||authUser.metadata.displayRole==='Viewer')){setSaveStatus('Read-only account: ask your company administrator to make changes.');return}if(saving.current){setSaveStatus('Please wait for the current save to finish.');return}if(!serverStateLoaded){setStoreRaw(saveStore(n));setSaveStatus('Saved locally.');return true}saving.current=true;setSaveStatus('Saving changes…');try{if(JSON.stringify(n.companies)!==JSON.stringify(store.companies)&&Object.keys(n).filter(k=>k!=='companies').every(k=>JSON.stringify(n[k])===JSON.stringify(store[k]))){const profile=await compactProfile(n.companies[0]);const r=await api.saveCompanySettings(profile);version.current=r.version;setStoreRaw(saveStore(withCompanySettingsSnapshot({...n,companies:store.companies},company.id,profile,profile.settings||{})));setSaveStatus('Saved');return true}for(const v of n.vehicles){const before=store.vehicles.find(x=>x.id===v.id);if(!before||JSON.stringify(before)!==JSON.stringify(v)){const saved=await api.saveVehicle(v,!!before);v.id=Number(saved.vehicle.id)}}for(const v of store.vehicles.filter(v=>!n.vehicles.some(x=>x.id===v.id)))await api.deleteVehicle(v.id);const {vehicles,companies,users,...shared}=n;shared.companyProfile=companies[0];try{const r=await api.saveCompanyState(shared,version.current);version.current=r.version;setStoreRaw(saveStore(n));setSaveStatus('Saved');return true}catch(e){if(e.status!==409)throw e;const latest=await api.companyState();if(!latest?.data||!Number.isSafeInteger(Number(latest.version)))throw e;const changedKeys=Object.keys(shared).filter(key=>key!=='companyProfile'&&JSON.stringify(shared[key]??null)!==JSON.stringify(store[key]??null));const merged={...latest.data};for(const key of changedKeys)merged[key]=shared[key];const retry=await api.saveCompanyState(merged,Number(latest.version));version.current=retry.version;const next={...n};for(const key of Object.keys(latest.data||{}))if(!changedKeys.includes(key))next[key]=latest.data[key];for(const key of changedKeys)next[key]=merged[key];setStoreRaw(saveStore(next));setSaveStatus('Saved');return true}}catch(e){setStoreRaw(saveStore(n));setSaveStatus('Saved locally; server sync pending.');return true}finally{saving.current=false}};
const saveSettingsSection=async(candidate,section)=>{if(authUser?.role!=='company_admin')throw new Error('Company administrator access is required.');if(saving.current)throw new Error('Please wait for the current save to finish.');if(!serverStateLoaded)throw new Error('Company data is not loaded. Please sign in again.');const compactCandidate=await compactProfile(candidate);const payload=Object.fromEntries([...section.rootKeys.map(key=>[key,compactCandidate[key]??'']),...section.settingKeys.map(key=>[key,compactCandidate.settings?.[key]])]);saving.current=true;setSaveStatus('Saving settings…');try{const result=await api.saveCompanySettingsSection(section.id,payload,version.current);version.current=Number(result.version);const profile=result.profile||{},preferences=result.preferences||{};const saved={...company,...profile,id:company.id,settings:{...(company.settings||{}),...(profile.settings||{}),...preferences}};setStoreRaw(previous=>saveStore(withCompanySettingsSnapshot(previous,company.id,profile,preferences)));setSaveStatus('Settings saved');return saved}catch(error){if(error.status===409&&error.body){version.current=Number(error.body.version)||version.current;setStoreRaw(previous=>saveStore(withCompanySettingsSnapshot(previous,company.id,error.body.profile||{},error.body.preferences||{})))}setSaveStatus('Not saved: '+error.message);throw error}finally{saving.current=false}};
const exportCompanyData=()=>{const data=buildCompanyExport(store,company);fileDownload(`${company.name||'company'}-data.json`,JSON.stringify(data,null,2),'application/json');toastMsg('Company archive downloaded')};
useEffect(()=>{if(!serverStateLoaded||authUser?.role!=='company_admin')return;const current=store.alertRules||[],normalized=normalizeAlertRules(current);if(normalized.length===current.length){ruleNormalizationAttempt.current='';return}const signature=JSON.stringify(current);if(saving.current||ruleNormalizationAttempt.current===signature)return;ruleNormalizationAttempt.current=signature;void setStore({...store,alertRules:normalized})},[serverStateLoaded,authUser?.role,store.alertRules,saveStatus]);useEffect(()=>{
 let active=true;
 const controller=new AbortController();
 const sessionTimeout=setTimeout(()=>controller.abort(),10000);
 async function restoreSession(){
  const signal=controller.signal;
  const u=await api.me({signal});
  if(!active)return;
  if(u.role==='super_admin')throw new Error('wrong_role');
  const [co,remote]=await Promise.all([api.company({signal}),api.companyState({signal})]);
  if(!active)return;
  setAuthUser(u);setStoreRaw(prev=>{version.current=remote?.version||0;if(remote.branding)localStorage.setItem(GLOBAL_BRAND_KEY,JSON.stringify(remote.branding));const fresh=ensureCompany(loadStore());const base=preserveLocalSchoolState({...fresh,...(remote?.data||{}),headerBanner:remote?.headerBanner||null,companyUserCount:remote?.userCount??0},fresh);return saveStore({...base,companies:co?[{...(base.companies?.[0]||{}),...(co.metadata||{}),...(base.companyProfile||{}),expiry:co.metadata?.expiry||'',vehiclePermissions:Object.fromEntries([['addVehicle','Add Vehicle'],['editVehicle','Edit Vehicle'],['deleteVehicle','Delete Vehicle'],['changeImei','Change IMEI'],['changeTrackerConfiguration','Change Tracker Configuration'],['immobilizer','Immobilizer']].map(([k,label])=>[k,co.metadata?.vehiclePermissions?.[label]===true])),id:Number(co.id),name:base.companyProfile?.name||co.name,email:base.companyProfile?.email||co.email,status:co.status,settings:{...(base.companies?.[0]?.settings||{}),...(base.companyProfile?.settings||{}),...(base.companyPreferences||{})}}]:base.companies})});setServerStateLoaded(true)}
 restoreSession().catch(()=>{
  if(active){setAuthToken('');setServerStateLoaded(false)}
 }).finally(()=>{clearTimeout(sessionTimeout);if(active)setAuthChecked(true)});
 return ()=>{active=false;clearTimeout(sessionTimeout);controller.abort()};
},[]);const toastMsg=x=>{setToast(x);setTimeout(()=>setToast(''),2200)};const posBy=useMemo(()=>Object.fromEntries(positions.map(p=>[String(p.deviceId),p])),[positions]);useEffect(()=>{if(company&&store.vehicles.some(v=>!v.companyId)&&store.companies.length===1){setStore(saveStore({...store,vehicles:store.vehicles.map(v=>v.companyId? v:{...v,companyId:company.id})}))}},[]);const [statusNow,setStatusNow]=useState(Date.now());useEffect(()=>{const t=setInterval(()=>setStatusNow(Date.now()),5000);return()=>clearInterval(t)},[]);const refreshing=useRef(false);function applyVehicleRows(vs,usersOverride){if(!Array.isArray(vs))return;const d=vs.filter(v=>v.live_access!==false&&v.traccar_device_id!=null).map(v=>({id:v.traccar_device_id,name:v.name,uniqueId:v.imei,status:v.connection_status||v.device_status,lastUpdate:v.last_update,currentDriver:v.current_driver}));const p=vs.filter(v=>v.live_access!==false&&v.traccar_device_id!=null).map(v=>({current_driver:v.current_driver,telemetry:v.telemetry,mapped_io:v.mapped_io,deviceId:v.traccar_device_id,communicationTime:v.last_update,address:v.address||'',latitude:v.latitude,longitude:v.longitude,altitude:v.altitude??null,course:v.course??null,speed:v.speed_kph==null?null:Number(v.speed_kph)/1.852,valid:v.position_valid,serverTime:v.position_time||v.last_update,deviceTime:v.device_time,fixTime:v.fix_time,protocol:v.protocol,attributes:{...(v.attributes||{}),ignition:v.ignition,motion:v.motion}}));setDevices(d);setPositions(p);if(company){const mapped=vs.map(v=>({id:Number(v.id),companyId:Number(v.company_id),deviceId:v.traccar_device_id,name:v.name||'Vehicle',plate:v.plate_number||'',imei:v.imei||'',...(v.metadata||{}),expiryDate:v.expiration_date?String(v.expiration_date).slice(0,10):'',expirationDate:v.expiration_date?String(v.expiration_date).slice(0,10):'',expiry:v.expiration_date?String(v.expiration_date).slice(0,10):'',unlimited:!v.expiration_date,expired:v.expired===true,liveAccess:v.live_access!==false,accessStatus:v.access_status||'active',accessMessage:v.access_message||'',category:v.metadata?.category||'Car',make:v.metadata?.make||'',model:v.metadata?.model||'',deviceModel:v.device_model||'',deviceModelId:v.device_model_id,trackingType:v.tracking_type||'Normal',protocol:v.protocol||'GT06',group:v.metadata?.group||'',status:v.active===false?'Inactive':'Active'}));setStoreRaw(prev=>saveStore({...prev,vehicles:mapped,...(Array.isArray(usersOverride)?{users:usersOverride}:{})}))}setLastRefresh(new Date())}async function refresh(){if(!authUser||refreshing.current)return;refreshing.current=true;try{const[vs,users,policy,remote]=await Promise.all([api.vehicles(),api.users().catch(()=>[]),api.trackingPolicy(),saving.current?Promise.resolve(null):api.companyState()]);applyVehicleRows(vs,users);if(remote&&!saving.current){version.current=remote.version;setStoreRaw(prev=>{const remoteData=remote.data||{},policyPreferences=policy?.enabled?{offlineMinutes:policy.offlineMinutes,untrackedMinutes:policy.untrackedMinutes}:{};const next=preserveLocalSchoolState({...prev,...remoteData,...(remote.headerBanner!==undefined?{headerBanner:remote.headerBanner}:{}),vehicles:prev.vehicles,users:prev.users},prev);return saveStore(withCompanySettingsSnapshot(next,company.id,remoteData.companyProfile||{}, {...(remoteData.companyPreferences||{}),...policyPreferences}))})}}catch{/* Keep the last received positions. The stream reconnects only after a real connection drop. */}finally{refreshing.current=false}}useEffect(()=>{if(!authUser)return;let alive=true,stopStream=()=>{},safetyTimer=null;refresh().then(()=>{if(!alive)return;stopStream=subscribeVehicles(rows=>applyVehicleRows(rows),connected=>{if(!connected)setLastRefresh(x=>x)});safetyTimer=setInterval(()=>api.vehicles().then(rows=>{if(alive)applyVehicleRows(rows)}).catch(()=>{}),30000)});const manualRefresh=()=>refresh();window.addEventListener('inviha-refresh',manualRefresh);return()=>{alive=false;clearInterval(safetyTimer);stopStream();window.removeEventListener('inviha-refresh',manualRefresh)}},[authUser?.id,company?.id]);const companyVehicles=useMemo(()=>{const locals=store.vehicles.filter(v=>v.companyId===company?.id);return locals.map(l=>{const d=devices.find(x=>String(x.id)===String(l.deviceId)),p=d?posBy[String(d.id)]:null,driver=store.drivers.find(x=>x.companyId===company.id&&String(x.assignedVehicleId)===String(l.id));const expired=l.expired===true||l.liveAccess===false||l.accessStatus==='expired';return{id:l.id,local:l,deviceId:d?.id||l.deviceId||'',lastUpdate:d?.lastUpdate||p?.communicationTime||null,name:l.name||d?.name||'Vehicle',plate:l.plate||'',make:l.make||'',model:l.model||'',category:l.category||'Car',group:l.group||'',imei:d?.uniqueId||l.imei||'',protocol:l.protocol||d?.protocol||p?.protocol||'GT06',deviceModel:l.deviceModel||l.model||d?.deviceModel||'',position:expired?null:p,state:expired?'expired':stateOf(d,p,company?.settings?.offlineMinutes||300,company?.settings?.noSignalMinutes||5,company?.settings?.untrackedMinutes),speed:expired?0:kmh(p),expired,liveAccess:l.liveAccess!==false,accessMessage:l.accessMessage||'',driverName:expired?'Not available':d?.currentDriver?.name||'—',currentDriver:d?.currentDriver||null,assignedDriverName:driver?.name||'',device:d}})},[store.vehicles,store.drivers,devices,posBy,company?.id,company?.settings?.offlineMinutes,company?.settings?.untrackedMinutes,statusNow]);useEffect(()=>{if(selected){const n=companyVehicles.find(v=>v.id===selected.id);if(n?.expired){setSelected(null);setToast(n.accessMessage||'Vehicle subscription expired. Please renew to continue live tracking.')}else if(n)setSelected(n)}},[positions]);useEffect(()=>{const show=()=>setToast('New alert received. Open Alert Settings and click Test Sound to enable audio.');window.addEventListener('inviha-audio-error',show);return()=>window.removeEventListener('inviha-audio-error',show)},[]);const unread=unreadAlertCount(store.alerts,company?.id);const markNewsRead=async id=>{setNews(rows=>rows.map(item=>String(item.id)===String(id)?{...item,read:true}:item));try{await api.markNewsRead(id)}catch{}};const newsUnread=news.filter(item=>!item.read).length;function setPage(p){if(p==='alerts'&&company){const hasUnread=store.alerts.some(a=>String(a.companyId)===String(company.id)&&!a.read);if(hasUnread)setStoreRaw(saveStore({...store,alerts:store.alerts.map(a=>String(a.companyId)===String(company.id)?{...a,read:true}:a)}))}pushClientPage('company',p);setPageRaw(p);window.scrollTo(0,0)}useEffect(()=>{const pop=()=>{setPageRaw(readClientPage('company',window.location.pathname));window.scrollTo(0,0)};window.addEventListener('popstate',pop);return()=>window.removeEventListener('popstate',pop)},[]);useEffect(()=>{const go=e=>setPage(e.detail);window.addEventListener('inviha-page',go);return()=>window.removeEventListener('inviha-page',go)},[]);let content;const common={company,vehicles:companyVehicles,store,setStore,toast:toastMsg,allDevices:devices,userRole:authUser?.role,userPermissions:authUser?.metadata?.permissions};if(page==='dashboard')content=<DashboardPage {...common} posBy={posBy} setPage={setPage}/>;else if(page==='news')content=<NewsPage news={news} onMarkRead={markNewsRead}/>;else if(page==='map')content=<MapPage {...common} selected={selected} setSelected={setSelected} setPage={setPage} alerts={dedupeAlerts(store.alerts.filter(a=>String(a.companyId)===String(company.id)))}/>;else if(page==='playback')content=<Playback {...common} selected={selected}/>;else if(page==='vehicles')content=<VehiclesPage {...common} selected={selected} setSelected={setSelected} setPage={setPage}/>;else if(page==='commands')content=<CommandsPage {...common}/>;else if(page==='immobilizer')content=<ImmobilizerPage {...common}/>;else if(page==='drivers')content=<DriversPage {...common} setPage={setPage}/>;else if(page==='reports')content=<ReportsPage {...common}/>;else if(page==='alerts')content=<AlertsManagerPage {...common}/>;else if(page==='geofences')content=<GeofencesPage {...common}/>;else if(page==='poi')content=<LocationManagerPage kind="poi" {...common}/>;else if(page==='parking')content=<LocationManagerPage kind="parking" {...common}/>;else if(page==='profile')content=<ProfilePage company={company} setPage={setPage} accountExpiry={authUser?.metadata?.expirationDate}/>;else if(page==='maintenance')content=<MaintenancePage {...common}/>;else if(page==='language')content=<LanguagePreferences value={company.language} onSave={language=>setStore(updateRow(store,'companies',company.id,{...company,language}))}/>;else if(page==='sensors')content=<SensorsPage {...common}/>;else if(page==='logistics')content=<LogisticsPlaceholder title="Logistics" description="Manage logistics operations and delivery workflows."/>;else if(page==='delivery')content=<LogisticsPlaceholder title="Delivery" description="Track delivery assignments and status." icon={Route}/>;else if(page==='live-video')content=<LogisticsPlaceholder title="Live Video" description="Monitor delivery vehicle cameras live." icon={Play}/>;else if(page==='users')content=<UsersPage {...common}/>;else content=<CompanySettingsPage company={company} counts={{users:store.users.filter(row=>String(row.companyId)===String(company.id)).length}} onNavigate={setPage} onSaveSection={saveSettingsSection} onExportData={exportCompanyData} readOnly={authUser?.role!=='company_admin'}/>;if(!authChecked)return <BrandLoading label="Loading secure session"/>;if(!authUser)return <CompanyLogin company={company} onReady={async u=>{setAuthUser(u);try{const[co,remote]=await Promise.all([api.company(),api.companyState()]);setStoreRaw(prev=>{version.current=remote?.version||0;if(remote.branding)localStorage.setItem(GLOBAL_BRAND_KEY,JSON.stringify(remote.branding));const fresh=ensureCompany(loadStore());const base=preserveLocalSchoolState({...fresh,...(remote?.data||{}),headerBanner:remote?.headerBanner||null,companyUserCount:remote?.userCount??0},fresh);return saveStore({...base,companies:co?[{...(base.companies?.[0]||{}),...(co.metadata||{}),...(base.companyProfile||{}),expiry:co.metadata?.expiry||'',vehiclePermissions:Object.fromEntries([['addVehicle','Add Vehicle'],['editVehicle','Edit Vehicle'],['deleteVehicle','Delete Vehicle'],['changeImei','Change IMEI'],['changeTrackerConfiguration','Change Tracker Configuration'],['immobilizer','Immobilizer']].map(([k,label])=>[k,co.metadata?.vehiclePermissions?.[label]===true])),id:Number(co.id),name:base.companyProfile?.name||co.name,email:base.companyProfile?.email||co.email,status:co.status,settings:{...(base.companies?.[0]?.settings||{}),...(base.companyProfile?.settings||{}),...(base.companyPreferences||{})}}]:base.companies})});setServerStateLoaded(true)}catch{setServerStateLoaded(false);setAuthUser(null);setAuthToken('');setToast('Unable to load company data. Please sign in again.')} }}/>;const doLogout=async()=>{try{await api.logout()}catch{}setAuthToken('');setAuthUser(null);setServerStateLoaded(false);setStoreRaw(ensureCompany(loadStore()));setDevices([]);setPositions([])};return <><Shell company={company} page={page} setPage={p=>{setSelected(null);setPage(p)}} alertCount={unread} newsCount={newsUnread} headerBanner={store.headerBanner} vehicles={companyVehicles} news={news} onContactSuperAdmin={()=>{window.location.href=`mailto:${readGlobalBranding().supportEmail||'support@inviha.com'}?subject=Vehicle%20expiry%20support`}} onLogout={doLogout}>{authUser.role==='company_user'&&(!authUser.metadata?.displayRole||authUser.metadata.displayRole==='Viewer')&&<div className="saveStatus">Read-only access. Changes require a company administrator.</div>}{content}<AlertPopups alerts={store.alerts} rules={store.alertRules} company={company} ready={serverStateLoaded} onOpen={()=>setPage('alerts')}/><NewsPopups news={news} onMarkRead={markNewsRead} onOpen={()=>setPage('news')}/><Toast t={/not saved|unable|failed/i.test(saveStatus)?saveStatus:toast||saveStatus}/></Shell><ExportDialogHost/></>}



const commandTemplates={gt06:[['Status','STATUS#'],['Parameters','PARAM#'],['Server settings','SERVER#'],['Reset','RESET#']],teltonika:[['Device info','getinfo'],['Current status','getstatus'],['I/O values','getio'],['Version','getver']]};



function CompanyPortal(){
 const [generation,resetSession]=React.useReducer(n=>n+1,0);
 return <AuthenticatedApp key={generation} resetSession={resetSession}/>;
}

export default function App(){
 const path=window.location.pathname.replace(/\/+$/,'')||'/';
 const hostname=window.location.hostname.toLowerCase();
 if(path==='/privacy-policy')return <PrivacyPolicyPage/>;
 if(path==='/data-deletion')return <DataDeletionPage/>;
 if(hostname==='trackschoolbus.masar.qa')return <SchoolPortalApp/>;
 if(/^\/schoolbus(?:\/|$)/i.test(path))return <SchoolPortalApp/>;
 return <CompanyPortal/>;
}
