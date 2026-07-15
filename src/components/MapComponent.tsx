import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Person } from '../types';

interface MapComponentProps {
  people: Person[];
  selectedPerson: Person | null;
  onSelectPerson: (person: Person) => void;
  isPickingLocation: boolean;
  onLocationPicked: (lat: number, lng: number) => void;
  pickingAddress: string;
}

export default function MapComponent({
  people,
  selectedPerson,
  onSelectPerson,
  isPickingLocation,
  onLocationPicked,
  pickingAddress,
}: MapComponentProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Record<string, L.Marker>>({});
  const tempMarkerRef = useRef<L.Marker | null>(null);

  // Initialize Map
  useEffect(() => {
    if (!containerRef.current) return;

    // Initialize Leaflet map
    const map = L.map(containerRef.current, {
      zoomControl: false, // We will place it on the right side beautifully
    }).setView([-30.0983, -51.1275], 14);

    // Add zoom control to top-right
    L.control.zoom({ position: 'topright' }).addTo(map);

    // Standard high-quality OpenStreetMap tiles
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;

    // Fix leaflet marker asset paths (just in case)
    delete (L.Icon.Default.prototype as any)._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
      iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
      shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
    });

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Handle map click for location picking
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleMapClick = (e: L.LeafletMouseEvent) => {
      if (isPickingLocation) {
        onLocationPicked(e.latlng.lat, e.latlng.lng);
      }
    };

    map.on('click', handleMapClick);

    return () => {
      map.off('click', handleMapClick);
    };
  }, [isPickingLocation, onLocationPicked]);

  // Sync Markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Clear existing markers that are no longer in people
    const currentIds = new Set(people.map((p) => p.id));
    Object.keys(markersRef.current).forEach((id) => {
      if (!currentIds.has(id)) {
        markersRef.current[id].remove();
        delete markersRef.current[id];
      }
    });

    // Add or update markers for people
    people.forEach((person) => {
      const isSelected = selectedPerson?.id === person.id;
      const customIcon = L.divIcon({
        className: 'custom-div-icon',
        html: `
          <div class="flex flex-col items-center pointer-events-auto">
            <!-- First Name label above pin -->
            <div class="px-2 py-1 text-[11px] font-bold text-white bg-slate-900 border border-slate-700 rounded-lg shadow-md whitespace-nowrap transition-all duration-200 ${
              isSelected ? 'scale-110 ring-2 ring-indigo-400 bg-indigo-600 border-indigo-500' : 'hover:scale-105'
            }">
              ${person.firstName || person.name.split(' ')[0]}
            </div>
            <!-- Pin Arrow -->
            <div class="w-1.5 h-1.5 bg-slate-900 -mt-0.5 rotate-45 ${
              isSelected ? 'bg-indigo-600' : ''
            }"></div>
            <!-- Pin Node -->
            <div class="w-3.5 h-3.5 rounded-full border-2 border-white shadow-md mt-0.5 transition-all duration-200 ${
              isSelected ? 'bg-indigo-500 scale-125 ring-2 ring-indigo-300' : 'bg-indigo-600 hover:scale-110'
            }"></div>
          </div>
        `,
        iconSize: [60, 36],
        iconAnchor: [30, 36],
      });

      if (markersRef.current[person.id]) {
        // Update position and icon
        markersRef.current[person.id].setLatLng([person.lat, person.lng]);
        markersRef.current[person.id].setIcon(customIcon);
      } else {
        // Create new marker
        const marker = L.marker([person.lat, person.lng], { icon: customIcon })
          .addTo(map)
          .on('click', () => {
            onSelectPerson(person);
          });
        markersRef.current[person.id] = marker;
      }
    });
  }, [people, selectedPerson, onSelectPerson]);

  // Handle flying/centering to selected person
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedPerson) return;

    // flyTo with smooth animation
    map.flyTo([selectedPerson.lat, selectedPerson.lng], 16, {
      duration: 1.5,
      easeLinearity: 0.25,
    });
  }, [selectedPerson]);

  // Handle temporary picking marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (isPickingLocation) {
      // Set map cursor to crosshair
      const mapContainer = containerRef.current;
      if (mapContainer) {
        mapContainer.style.cursor = 'crosshair';
      }

      // Add simple instruction popup or notification on center of map
      const center = map.getCenter();
      if (!tempMarkerRef.current) {
        tempMarkerRef.current = L.marker(center, {
          draggable: true,
          icon: L.icon({
            iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
            iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
            shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
            iconSize: [25, 41],
            iconAnchor: [12, 41],
          })
        }).addTo(map);

        tempMarkerRef.current.on('dragend', (e) => {
          const marker = e.target;
          const position = marker.getLatLng();
          onLocationPicked(position.lat, position.lng);
        });
      }
    } else {
      const mapContainer = containerRef.current;
      if (mapContainer) {
        mapContainer.style.cursor = '';
      }
      if (tempMarkerRef.current) {
        tempMarkerRef.current.remove();
        tempMarkerRef.current = null;
      }
    }
  }, [isPickingLocation, onLocationPicked]);

  return (
    <div className="relative w-full h-full min-h-[350px] md:min-h-0 flex-1 bg-slate-50 overflow-hidden">
      {/* Map container */}
      <div id="map" ref={containerRef} className="w-full h-full z-0" />

      {/* Picking Location overlay alert */}
      {isPickingLocation && (
        <div className="absolute top-4 left-4 right-12 z-10 flex justify-center pointer-events-none">
          <div className="bg-slate-950/95 text-white px-5 py-3 rounded-2xl shadow-xl shadow-indigo-100/10 border border-indigo-500/50 flex items-center space-x-2.5 text-xs font-semibold pointer-events-auto">
            <span className="w-2 h-2 bg-indigo-500 rounded-full animate-ping shrink-0"></span>
            <span>
              <strong className="text-indigo-400 font-bold">Modo de Seleção:</strong> Clique no mapa ou arraste o alfinete azul para marcar o local exato de: <em className="text-indigo-200 font-medium not-italic">"{pickingAddress || 'Novo endereço'}"</em>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
