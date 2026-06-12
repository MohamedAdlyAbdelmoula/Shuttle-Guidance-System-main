/**
 * university-graph.ts
 * Coordinates from OpenStreetMap — Assiut University
 * Gates: real GPS coordinates from OSM URLs
 * Faculties: extracted from OSM map screenshots
 */

export interface Station {
  id: string
  name: string
  lat: number
  lng: number
}

export interface GraphNode {
  id: string
  x: number  // lng
  y: number  // lat
}

export interface GraphEdge {
  from: string
  to: string
  cost: number  // meters approx
}

export const STATIONS: Station[] = [

  // ══ GATES — real OSM coordinates ══
  { id: 'gate_maintenance', name: 'بوابة الصيانة', lat: 27.184440, lng: 31.168540 },
  { id: 'gate_main', name: 'بوابة الجامعة الرئيسية', lat: 27.186347, lng: 31.174880 },
  { id: 'gate_canal', name: 'بوابة الترعة', lat: 27.191397, lng: 31.173000 },

  // ══ NORTH FACULTIES ══
  { id: 'faculty_agr', name: 'كلية الزراعة', lat: 27.188350, lng: 31.168949 },
  { id: 'faculty_phys_edu', name: 'كلية التربية الرياضية', lat: 27.188500, lng: 31.166495 },
  { id: 'stadium', name: 'ملعب جامعة أسيوط', lat: 27.188874, lng: 31.174286 },

  // ══ WEST-CENTRE FACULTIES ══
  { id: 'faculty_sci', name: 'كلية العلوم', lat: 27.18895, lng: 31.17130 },
  { id: 'faculty_pharm', name: 'كلية الصيدلة', lat: 27.188180, lng: 31.165757 },
  { id: 'faculty_med', name: 'كلية الطب', lat: 27.187162, lng: 31.167650 },

  // ══ CENTRE ══
  { id: 'fci_labs', name: 'كلية الحاسبات (FCI)', lat: 27.186198, lng: 31.168162 },
  { id: 'faculty_dent', name: 'كلية طب الأسنان', lat: 27.186960, lng: 31.169494 },

  // ══ NORTH-EAST FACULTIES ══
  { id: 'faculty_edu', name: 'كلية التربية', lat: 27.189405, lng: 31.172900 },

  // ══ EAST FACULTIES ══
  { id: 'faculty_law_com', name: 'كلية الحقوق والتجارة', lat: 27.187958, lng: 31.173506 },
  { id: 'faculty_eng', name: 'كلية الهندسة', lat: 27.18763, lng: 31.17230 },

  // ══ STUDENT DORMS — south-east ══
  { id: 'dorm_a_d', name: 'المدينة الجامعية (أ)', lat: 27.187850, lng: 31.178294 },
  { id: 'dorm_h_w', name: 'المدينة الجامعية (د)', lat: 27.188250, lng: 31.175300 },

]

export const NODES: GraphNode[] = STATIONS.map(s => ({
  id: s.id,
  x: s.lng,
  y: s.lat,
}))

export const EDGES: GraphEdge[] = [

  // Gates → nearest stops
  { from: 'gate_hospital', to: 'hospital', cost: 150 },
  { from: 'gate_hospital', to: 'faculty_sci', cost: 200 },
  { from: 'gate_hospital', to: 'faculty_pharm', cost: 220 },

  { from: 'gate_maintenance', to: 'faculty_med', cost: 180 },
  { from: 'gate_maintenance', to: 'guest_house', cost: 200 },
  { from: 'gate_maintenance', to: 'faculty_law_com', cost: 250 },

  { from: 'gate_main', to: 'faculty_dent', cost: 150 },
  { from: 'gate_main', to: 'fci_labs', cost: 200 },
  { from: 'gate_main', to: 'dorm_a_d', cost: 280 },

  { from: 'gate_canal', to: 'faculty_agr', cost: 180 },
  { from: 'gate_canal', to: 'stadium', cost: 220 },
  { from: 'gate_canal', to: 'faculty_edu', cost: 280 },

  // North axis
  { from: 'faculty_phys_edu', to: 'faculty_agr', cost: 250 },
  { from: 'faculty_phys_edu', to: 'faculty_pharm', cost: 180 },
  { from: 'faculty_agr', to: 'stadium', cost: 280 },
  { from: 'faculty_agr', to: 'faculty_edu', cost: 200 },
  { from: 'faculty_edu', to: 'stadium', cost: 350 },

  // West vertical axis
  { from: 'faculty_sci', to: 'faculty_pharm', cost: 120 },
  { from: 'faculty_pharm', to: 'faculty_med', cost: 180 },
  { from: 'faculty_med', to: 'guest_house', cost: 160 },
  { from: 'faculty_med', to: 'hospital', cost: 320 },
  { from: 'guest_house', to: 'faculty_law_com', cost: 180 },
  { from: 'faculty_law_com', to: 'faculty_eng', cost: 160 },
  { from: 'faculty_eng', to: 'hospital', cost: 280 },

  // Central roundabout hub
  { from: 'roundabout', to: 'faculty_sci', cost: 320 },
  { from: 'roundabout', to: 'faculty_edu', cost: 250 },
  { from: 'roundabout', to: 'guest_house', cost: 160 },
  { from: 'roundabout', to: 'surgery', cost: 200 },
  { from: 'roundabout', to: 'fci_labs', cost: 150 },
  { from: 'surgery', to: 'stadium', cost: 350 },

  // East axis
  { from: 'fci_labs', to: 'faculty_med', cost: 200 },
  { from: 'fci_labs', to: 'faculty_dent', cost: 180 },
  { from: 'fci_labs', to: 'faculty_law_com', cost: 200 },
  { from: 'faculty_dent', to: 'surgery', cost: 200 },
  { from: 'faculty_dent', to: 'dorm_a_d', cost: 220 },

  // Dorms
  { from: 'dorm_a_d', to: 'dorm_h_w', cost: 200 },
  { from: 'dorm_a_d', to: 'faculty_eng', cost: 380 },
  { from: 'dorm_h_w', to: 'faculty_eng', cost: 450 },
]
