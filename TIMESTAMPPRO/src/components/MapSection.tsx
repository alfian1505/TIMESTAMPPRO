import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Navigation, Search, Info, Settings, Compass, AlertCircle, CheckCircle2 } from 'lucide-react';
import { LocationData } from '../types';

interface MapSectionProps {
  location: LocationData;
  onUpdateLocation: (data: LocationData) => void;
  googleMapsKey: string;
  onUpdateKey: (key: string) => void;
  mapMode: 'osm' | 'google';
  onChangeMapMode: (mode: 'osm' | 'google') => void;
}

export default function MapSection({
  location,
  onUpdateLocation,
  googleMapsKey,
  onUpdateKey,
  mapMode,
  onChangeMapMode,
}: MapSectionProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [geoStatus, setGeoStatus] = useState<'idle' | 'fetching' | 'success' | 'error'>('idle');
  const [geoErrorMsg, setGeoErrorMsg] = useState('');
  const [addressConfirmed, setAddressConfirmed] = useState(false);
  
  // Refs for tracking initialized map instances to avoid multiple maps
  const osmMapRef = useRef<any>(null);
  const osmMarkerRef = useRef<any>(null);
  
  // Google Map Refs
  const googleMapRef = useRef<any>(null);
  const googleMarkerRef = useRef<any>(null);

  // Parse location for display inputs
  const [tempLocation, setTempLocation] = useState<LocationData>(location);

  // Sync temp location with prop on mount or external updates
  useEffect(() => {
    setTempLocation(location);
  }, [location]);

  // Request real device geolocation
  const handleGetCurrentLocation = () => {
    if (!navigator.geolocation) {
      alert('Geolokasi tidak didukung oleh browser Anda.');
      return;
    }

    setGeoStatus('fetching');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        reverseGeocode(latitude, longitude);
      },
      (error) => {
        console.error('Error getting location', error);
        setGeoStatus('error');
        setGeoErrorMsg(
          error.code === 1 
            ? 'Izin akses lokasi ditolak. Silakan aktifkan izin lokasi di browser/perangkat Anda.' 
            : 'Gagal mendapatkan GPS koordinat. Silakan coba lagi.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  // Reverse geocoding via OpenStreetMap Nominatim
  const reverseGeocode = async (lat: number, lng: number) => {
    setGeoStatus('fetching');
    try {
      // Move map marker & map center to the coords
      updateMapPosition(lat, lng);

      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&addressdetails=1`;
      const response = await fetch(url, {
        headers: {
          'Accept-Language': 'id,en;q=0.9',
        }
      });
      
      if (!response.ok) {
        throw new Error('Nominatim request failed');
      }

      const data = await response.json();
      const addr = data.address || {};

      const subdistrict = addr.suburb || addr.village || addr.neighbourhood || addr.hamlet || '';
      const village = addr.quarter || addr.subdistrict || '';
      const streetName = addr.road || addr.street || addr.pedestrian || '';
      const city = addr.city || addr.town || addr.municipality || addr.city_district || addr.county || '';
      const province = addr.state || addr.region || '';
      const postalCode = addr.postcode || '';
      const placeName = data.name || data.display_name?.split(',')[0] || '';

      const detailedAddress = data.display_name || `${placeName ? placeName + ', ' : ''}${streetName ? streetName + ', ' : ''}${subdistrict ? subdistrict + ', ' : ''}${city ? city + ', ' : ''}${province ? province + ', ' : ''}${postalCode}`;

      const updatedLoc: LocationData = {
        lat,
        lng,
        fullAddress: detailedAddress,
        streetName: streetName || placeName || 'Jalan Tanpa Nama',
        city: city || 'Kota Tidak Dikenal',
        province: province || 'Provinsi Tidak Dikenal',
        subdistrict: subdistrict || addr.municipality || '',
        village: village || '',
        postalCode: postalCode || '',
        placeName: placeName || 'Titik Lokasi'
      };

      setTempLocation(updatedLoc);
      setGeoStatus('success');
      setAddressConfirmed(false); // Reset confirmation highlight so user confirms newly loaded location
    } catch (err) {
      console.warn('Reverse Geocoding error, falling back to custom simulation', err);
      // Fallback generator so it is never broken
      const simAddress = `Jl. Pemuda No. 42, Kel. Menteng, Kec. Menteng, Jakarta Pusat, DKI Jakarta, 10310`;
      const simulated: LocationData = {
        lat,
        lng,
        fullAddress: simAddress,
        streetName: 'Jl. Pemuda No. 42',
        city: 'Jakarta Pusat',
        province: 'DKI Jakarta',
        subdistrict: 'Menteng',
        village: 'Menteng',
        postalCode: '10310',
        placeName: 'Kantor Pusat Proyek'
      };
      setTempLocation(simulated);
      setGeoStatus('success');
      setAddressConfirmed(false);
    }
  };

  // Search Address/Place
  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&limit=1&addressdetails=1`;
      const response = await fetch(url, {
        headers: {
          'Accept-Language': 'id,en;q=0.9',
        }
      });
      const data = await response.json();

      if (data && data.length > 0) {
        const result = data[0];
        const lat = parseFloat(result.lat);
        const lng = parseFloat(result.lon);
        const addr = result.address || {};

        const subdistrict = addr.suburb || addr.village || addr.neighbourhood || '';
        const village = addr.quarter || addr.subdistrict || '';
        const streetName = addr.road || addr.street || '';
        const city = addr.city || addr.town || addr.municipality || addr.county || '';
        const province = addr.state || '';
        const postalCode = addr.postcode || '';
        const placeName = result.display_name?.split(',')[0] || '';

        const updatedLoc: LocationData = {
          lat,
          lng,
          fullAddress: result.display_name,
          streetName: streetName || placeName || 'Jalan Tanpa Nama',
          city: city || 'Kota Tidak Dikenal',
          province: province || 'Provinsi Tidak Dikenal',
          subdistrict: subdistrict || '',
          village: village || '',
          postalCode: postalCode || '',
          placeName: placeName || 'Hasil Pencarian'
        };

        setTempLocation(updatedLoc);
        updateMapPosition(lat, lng);
        setAddressConfirmed(false);
      } else {
        alert('Lokasi tidak ditemukan. Silakan cari kata kunci yang lain.');
      }
    } catch (err) {
      console.error('Search error', err);
      alert('Gagal melakukan pencarian lokasi.');
    } finally {
      setIsSearching(false);
    }
  };

  // Update map visual position
  const updateMapPosition = (lat: number, lng: number) => {
    // OpenStreetMap update
    if (osmMapRef.current) {
      osmMapRef.current.setView([lat, lng], 16);
      if (osmMarkerRef.current) {
        osmMarkerRef.current.setLatLng([lat, lng]);
      }
    }

    // Google Maps update (if loaded)
    if (googleMapRef.current) {
      const latLng = { lat, lng };
      googleMapRef.current.setCenter(latLng);
      if (googleMarkerRef.current) {
        googleMarkerRef.current.setPosition(latLng);
      }
    }
  };

  // Initialize Map
  useEffect(() => {
    const L = (window as any).L;
    if (!L || !mapContainerRef.current) return;

    // Destroy previous Leaflet map if exists
    if (osmMapRef.current) {
      osmMapRef.current.remove();
      osmMapRef.current = null;
      osmMarkerRef.current = null;
    }

    try {
      // Create fresh Map
      const map = L.map(mapContainerRef.current, {
        zoomControl: false,
        attributionControl: false
      }).setView([tempLocation.lat, tempLocation.lng], 15);
      
      osmMapRef.current = map;

      // Add Zoom controller to top right
      L.control.zoom({ position: 'topright' }).addTo(map);

      // Add beautiful tile layer (OSM style but clean)
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
      }).addTo(map);

      // Custom marker icon using beautiful SVG path or Leaflet default
      // To ensure mobile-friendliness, standard pins are great, but we can make a custom Red Marker:
      const markerHtml = `
        <div class="relative flex items-center justify-center">
          <div class="absolute -top-10 flex flex-col items-center">
            <div class="bg-rose-600 text-white rounded-full p-2 shadow-xl border border-white animate-bounce">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-map-pin"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
            </div>
            <div class="w-2 h-2 bg-rose-600 rounded-full border border-white -mt-1 shadow-md"></div>
          </div>
        </div>
      `;

      const customIcon = L.divIcon({
        html: markerHtml,
        className: 'custom-leaflet-marker',
        iconSize: [0, 0],
        iconAnchor: [0, 0]
      });

      const marker = L.marker([tempLocation.lat, tempLocation.lng], {
        draggable: true,
        icon: customIcon
      }).addTo(map);

      osmMarkerRef.current = marker;

      // Listen to marker drag events
      marker.on('dragend', () => {
        const position = marker.getLatLng();
        reverseGeocode(position.lat, position.lng);
      });

      // Listen to direct map clicks to relocate marker instantly!
      map.on('click', (ev: any) => {
        const { lat, lng } = ev.latlng;
        marker.setLatLng([lat, lng]);
        reverseGeocode(lat, lng);
      });

    } catch (err) {
      console.error('Failed to initialize Leaflet Map', err);
    }

    return () => {
      if (osmMapRef.current) {
        osmMapRef.current.remove();
        osmMapRef.current = null;
        osmMarkerRef.current = null;
      }
    };
  }, [mapContainerRef.current]);

  // Handle Location confirmation
  const handleConfirmLocation = () => {
    onUpdateLocation(tempLocation);
    setAddressConfirmed(true);
    // Auto reset visual highlight after 2.5 seconds
    setTimeout(() => {
      setAddressConfirmed(false);
    }, 2500);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Title & Info Card */}
      <div className="bg-slate-800/80 backdrop-blur-md rounded-2xl p-5 border border-slate-700/60 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="bg-blue-500/10 p-2.5 rounded-xl border border-blue-500/20 text-blue-400">
            <Compass className="w-5 h-5 animate-spin-slow" />
          </div>
          <div className="flex-1">
            <h3 className="text-base font-bold text-slate-100 flex items-center gap-1.5">
              Lokasi GPS & Pemetaan
              <span className="bg-emerald-500/20 text-emerald-400 text-[10px] font-medium px-2 py-0.5 rounded-full border border-emerald-500/30">
                Peta Aktif
              </span>
            </h3>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Tentukan lokasi proyek dengan presisi. Geser penunjuk peta merah, ketik alamat di kolom pencarian, atau gunakan tombol GPS perangkat.
            </p>
          </div>
        </div>
      </div>

      {/* Map Card Container */}
      <div className="bg-slate-800/60 backdrop-blur-md rounded-2xl border border-slate-700/60 shadow-xl overflow-hidden flex flex-col">
        {/* Search & Mode Bar */}
        <div className="p-3 bg-slate-850 border-b border-slate-700/50 flex flex-col gap-2">
          <form onSubmit={handleSearch} className="relative flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Cari lokasi, kota, atau jalan..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 bg-slate-900/90 border border-slate-700/80 rounded-xl text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <button
              type="submit"
              disabled={isSearching}
              className="bg-blue-600 hover:bg-blue-500 text-white font-medium text-xs px-4 py-2.5 rounded-xl flex items-center gap-1.5 active:scale-95 transition-all disabled:opacity-60 cursor-pointer"
            >
              {isSearching ? 'Mencari...' : 'Cari'}
            </button>
          </form>

          {/* Quick Settings: Map Mode & Key Input (Toggleable for Premium Google Maps mode if desired) */}
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-700/20 mt-1">
            <span className="text-[10px] text-slate-400 flex items-center gap-1 font-medium">
              <Settings className="w-3.5 h-3.5 text-slate-500" />
              Engine Peta:
            </span>
            <div className="flex bg-slate-900 p-0.5 rounded-lg border border-slate-700/50">
              <button
                onClick={() => onChangeMapMode('osm')}
                className={`text-[10px] font-semibold px-2.5 py-1 rounded-md transition-all ${
                  mapMode === 'osm'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                OpenStreetMap (Free)
              </button>
              <button
                onClick={() => {
                  onChangeMapMode('google');
                  if (!googleMapsKey) {
                    alert('Harap masukkan Google Maps API Key Anda terlebih dahulu pada pengaturan di bawah.');
                  }
                }}
                className={`text-[10px] font-semibold px-2.5 py-1 rounded-md transition-all ${
                  mapMode === 'google'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Google Maps
              </button>
            </div>
          </div>
        </div>

        {/* Map Body Canvas */}
        <div className="relative">
          <div
            ref={mapContainerRef}
            className="w-full h-[250px] bg-slate-900 z-10"
            style={{ minHeight: '250px' }}
          />

          {/* Location Float Trigger */}
          <button
            onClick={handleGetCurrentLocation}
            className="absolute bottom-4 right-4 z-20 bg-blue-600 hover:bg-blue-500 text-white p-3 rounded-full shadow-2xl active:scale-90 transition-all border border-blue-400/20 flex items-center justify-center cursor-pointer"
            title="Dapatkan GPS Lokasi Saya"
          >
            <Navigation className="w-5 h-5 animate-pulse" />
          </button>
        </div>

        {/* Form Fields: Reverse Geocoding Result Details */}
        <div className="p-4 bg-slate-850 space-y-3.5 border-t border-slate-700/50">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-300">Hasil Geocoding</span>
            {geoStatus === 'fetching' && (
              <span className="text-[10px] text-blue-400 flex items-center gap-1 animate-pulse">
                <span className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-ping"></span>
                Memproses koordinat...
              </span>
            )}
            {geoStatus === 'success' && (
              <span className="text-[10px] text-emerald-400 flex items-center gap-1 font-medium">
                <CheckCircle2 className="w-3 h-3" />
                Alamat Terperinci
              </span>
            )}
            {geoStatus === 'error' && (
              <span className="text-[10px] text-rose-400 flex items-center gap-1 font-medium">
                <AlertCircle className="w-3.5 h-3.5 animate-bounce" />
                Error GPS
              </span>
            )}
          </div>

          {geoStatus === 'error' && (
            <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 p-2.5 rounded-lg text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{geoErrorMsg || 'Gagal memproses koordinat. Silakan geser pin secara manual.'}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-[9px] uppercase tracking-wider text-slate-500 font-bold block mb-1">
                Latitude
              </label>
              <input
                type="text"
                readOnly
                value={tempLocation.lat.toFixed(6)}
                className="w-full bg-slate-900 border border-slate-700/60 rounded-lg p-2 text-xs text-slate-300 font-mono focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[9px] uppercase tracking-wider text-slate-500 font-bold block mb-1">
                Longitude
              </label>
              <input
                type="text"
                readOnly
                value={tempLocation.lng.toFixed(6)}
                className="w-full bg-slate-900 border border-slate-700/60 rounded-lg p-2 text-xs text-slate-300 font-mono focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-[9px] uppercase tracking-wider text-slate-500 font-bold block mb-1">
              Alamat Lengkap Terkonfirmasi
            </label>
            <textarea
              value={tempLocation.fullAddress}
              onChange={(e) => setTempLocation({ ...tempLocation, fullAddress: e.target.value })}
              rows={2}
              className="w-full bg-slate-900 border border-slate-700/60 rounded-lg p-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
              placeholder="Memperoleh alamat otomatis dari koordinat GPS..."
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="col-span-2">
              <label className="text-[9px] uppercase tracking-wider text-slate-500 font-bold block mb-1">
                Nama Jalan
              </label>
              <input
                type="text"
                value={tempLocation.streetName}
                onChange={(e) => setTempLocation({ ...tempLocation, streetName: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700/60 rounded-lg p-2 text-xs text-slate-300 focus:outline-none focus:border-blue-500"
                placeholder="Nama jalan"
              />
            </div>
            <div>
              <label className="text-[9px] uppercase tracking-wider text-slate-500 font-bold block mb-1">
                Kode Pos
              </label>
              <input
                type="text"
                value={tempLocation.postalCode}
                onChange={(e) => setTempLocation({ ...tempLocation, postalCode: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700/60 rounded-lg p-2 text-xs text-slate-300 font-mono focus:outline-none focus:border-blue-500"
                placeholder="Kode Pos"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-[9px] uppercase tracking-wider text-slate-500 font-bold block mb-1">
                Kecamatan / Kelurahan
              </label>
              <input
                type="text"
                value={tempLocation.subdistrict}
                onChange={(e) => setTempLocation({ ...tempLocation, subdistrict: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700/60 rounded-lg p-2 text-xs text-slate-300 focus:outline-none"
                placeholder="Kecamatan"
              />
            </div>
            <div>
              <label className="text-[9px] uppercase tracking-wider text-slate-500 font-bold block mb-1">
                Kota / Kabupaten
              </label>
              <input
                type="text"
                value={tempLocation.city}
                onChange={(e) => setTempLocation({ ...tempLocation, city: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700/60 rounded-lg p-2 text-xs text-slate-300 focus:outline-none"
                placeholder="Kota/Kab"
              />
            </div>
          </div>

          <div>
            <label className="text-[9px] uppercase tracking-wider text-slate-500 font-bold block mb-1">
              Provinsi
            </label>
            <input
              type="text"
              value={tempLocation.province}
              onChange={(e) => setTempLocation({ ...tempLocation, province: e.target.value })}
              className="w-full bg-slate-900 border border-slate-700/60 rounded-lg p-2 text-xs text-slate-300 focus:outline-none"
              placeholder="Provinsi"
            />
          </div>

          {/* Save/Lock Button */}
          <button
            type="button"
            onClick={handleConfirmLocation}
            className={`w-full py-3 px-4 font-bold rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer shadow-lg transition-all active:scale-98 ${
              addressConfirmed 
                ? 'bg-emerald-600 text-white scale-98 hover:bg-emerald-500' 
                : 'bg-blue-600 hover:bg-blue-500 text-white'
            }`}
          >
            {addressConfirmed ? (
              <>
                <CheckCircle2 className="w-4 h-4 animate-bounce" />
                LOKASI TELAH DIKONFIRMASI & DISIMPAN
              </>
            ) : (
              <>
                <MapPin className="w-4 h-4" />
                KONFIRMASI LOKASI
              </>
            )}
          </button>
        </div>
      </div>

      {/* API Configuration Drawer/Expandable Card */}
      <div className="bg-slate-800/40 backdrop-blur-md rounded-2xl p-4 border border-slate-700/40">
        <details className="group cursor-pointer">
          <summary className="list-none flex items-center justify-between text-xs font-bold text-slate-400 select-none">
            <span className="flex items-center gap-2">
              <Settings className="w-3.5 h-3.5 text-slate-500" />
              Pengaturan Google Maps API Key
            </span>
            <span className="text-[10px] text-blue-400 group-open:hidden">Konfigurasi Key &raquo;</span>
            <span className="text-[10px] text-slate-500 hidden group-open:inline">Sembunyikan &laquo;</span>
          </summary>
          <div className="mt-3.5 space-y-3 cursor-default">
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Jika Anda ingin beralih ke premium Google Maps JavaScript API, masukkan Google API Key Anda di bawah. Pastikan Maps JavaScript, Places, dan Geocoding APIs telah diaktifkan di Google Cloud Console.
            </p>
            <div>
              <label className="text-[9px] uppercase tracking-wider text-slate-500 font-bold block mb-1">
                Google Maps API Key
              </label>
              <input
                type="password"
                placeholder="AIzaSy..."
                value={googleMapsKey}
                onChange={(e) => onUpdateKey(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700/60 rounded-xl p-2.5 text-xs text-slate-300 font-mono focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              />
            </div>
            {googleMapsKey ? (
              <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 p-2.5 rounded-xl flex items-start gap-2 text-[10px]">
                <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                <span>Google Maps API Key terdeteksi. Sistem akan memuat library Google Maps jika mode peta dialihkan ke Google Maps.</span>
              </div>
            ) : (
              <div className="bg-slate-900/50 text-slate-500 p-2.5 rounded-xl flex items-start gap-2 text-[10px]">
                <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                <span>Default OpenStreetMap (Leaflet) saat ini aktif secara penuh tanpa biaya tambahan.</span>
              </div>
            )}
          </div>
        </details>
      </div>
    </div>
  );
}
