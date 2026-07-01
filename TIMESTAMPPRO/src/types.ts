export interface LocationData {
  lat: number;
  lng: number;
  fullAddress: string;
  streetName: string;
  city: string;
  province: string;
  subdistrict: string;
  village: string;
  postalCode: string;
  placeName: string;
}

export type OverlayPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export interface OverlayConfig {
  position: OverlayPosition;
  textColor: string;
  fontSize: number; // in pixels relative to scale
  dateFormat: string; // 'DD/MM/YYYY' | 'YYYY-MM-DD' | 'DD MMM YYYY' | 'MMM DD, YYYY'
  timeFormat: string; // 'HH:mm:ss' | 'HH:mm' | 'hh:mm:ss A'
  showBackground: boolean;
  backgroundOpacity: number; // 0 to 1
  logoScale: number; // scale factor for company logo
  shadowColor: string;
  customTextSize: 'small' | 'medium' | 'large' | 'xlarge';
}

export interface DocumentationInfo {
  companyName: string;
  projectName: string;
  officerName: string;
  jobNotes: string;
  docNumber: string;
  companyLogo: string; // base64 representation of uploaded image
}

export interface AppTemplate {
  documentation: DocumentationInfo;
  location: LocationData;
  overlay: OverlayConfig;
  googleMapsKey: string;
  mapMode: 'osm' | 'google';
}
