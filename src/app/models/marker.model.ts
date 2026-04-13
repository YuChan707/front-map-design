export interface MarkerData {
  id: string;
  'date-create': string;
  'name-event': string;
  description: string;
  image: string;
  video: string;
  'share-event': boolean;
  label: string;
  tag: string[];
  lat: number;
  lng: number;
  color: string;
}

export interface AddMarkerForm {
  'name-event': string;
  description: string;
  image: string;
  video: string;
  label: string;
  tag: string;
}
