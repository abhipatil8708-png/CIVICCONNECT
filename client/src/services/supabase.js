import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(
  supabaseUrl && 
  supabaseAnonKey && 
  supabaseUrl !== 'https://your-project-id.supabase.co' &&
  !supabaseUrl.includes('your-project-id')
);

// Initialize Supabase Client if credentials are provided
export const supabase = isSupabaseConfigured 
  ? createClient(supabaseUrl, supabaseAnonKey) 
  : null;

// ==============================================================================
// DEPARTMENTAL IDENTITIES AND ROUTING TABLE (Shivamogga, Karnataka)
// ==============================================================================
export const DEPARTMENTS = [
  {
    id: "pwd-roads",
    code: "PWD-ROAD",
    name: "Public Works & Road Infrastructure Division",
    kannadaName: "ಲೋಕೋಪಯೋಗಿ ಮತ್ತು ರಸ್ತೆ ಮೂಲಸೌಕರ್ಯ ವಿಭಾಗ",
    authority: "Public Works Department (PWD) / Shivamogga City Municipal Corporation",
    category: "Road Damage",
    accentColor: "#D32F2F", // Karnataka Red
    icon: "Construction",
    slaHours: 48,
    helpline: "08182 - 222140",
    description: "Maintenance of city arterials, asphalt resurfacing, pothole repairs, culverts, and pedestrian pavements."
  },
  {
    id: "ulb-swm",
    code: "SWM-ULB",
    name: "Solid Waste Management & Sanitation Wing",
    kannadaName: "ಘನತ್ಯಾಜ್ಯ ನಿರ್ವಹಣೆ ಮತ್ತು ನೈರ್ಮಲ್ಯ ವಿಭಾಗ",
    authority: "Health & Sanitation Section, Shivamogga Urban Local Body (ULB)",
    category: "Garbage Overflow",
    accentColor: "#16A34A",
    icon: "Trash2",
    slaHours: 24,
    helpline: "08182 - 222160",
    description: "Daily waste collection, community dumpster clearance, plastic ban enforcement, and street sweeping."
  },
  {
    id: "kuwsdb-drainage",
    code: "KUWSDB-SEW",
    name: "Underground Drainage & Sewerage Board",
    kannadaName: "ಒಳಚರಂಡಿ ಮತ್ತು ತ್ಯಾಜ್ಯ ನೀರು ನಿರ್ವಹಣಾ ಮಂಡಳಿ",
    authority: "Karnataka Urban Water Supply & Drainage Board (KUWSDB - Drainage)",
    category: "Drainage and Sewage",
    accentColor: "#EA580C",
    icon: "AlertTriangle",
    slaHours: 24,
    helpline: "08182 - 222180",
    description: "Stormwater drain desilting, manhole maintenance, sewage overflow abatement, and wastewater pumping."
  },
  {
    id: "mescom-lighting",
    code: "ELEC-MESCOM",
    name: "Public Lighting & Electrical Maintenance",
    kannadaName: "ಸಾರ್ವಜನಿಕ ವಿದ್ಯುತ್ ದೀಪ ಮತ್ತು ನಿರ್ವಹಣಾ ಶಾಖೆ",
    authority: "Mangalore Electricity Supply Company (MESCOM) & Municipal Electrical Wing",
    category: "Broken Streetlights",
    accentColor: "#FFB703", // Karnataka Gold
    icon: "Lightbulb",
    slaHours: 24,
    helpline: "1912 / 08182 - 222100",
    description: "Streetlight LED fixtures, underground cable fault repair, transformer security, and timer control panels."
  },
  {
    id: "kuwsdb-water",
    code: "KUWSDB-WTR",
    name: "Urban Water Supply & Distribution Board",
    kannadaName: "ನಗರ ನೀರು ಸರಬರಾಜು ಮತ್ತು ವಿತರಣಾ ಮಂಡಳಿ",
    authority: "Karnataka Urban Water Supply & Drainage Board (KUWSDB - Water Works)",
    category: "Water Leakage",
    accentColor: "#0284C7",
    icon: "Droplets",
    slaHours: 12,
    helpline: "08182 - 222120",
    description: "Drinking water distribution mains, pipeline burst emergency clamps, valve maintenance, and purity audits."
  },
  {
    id: "city-planning",
    code: "URBAN-PLAN",
    name: "General Civic Amenities & Urban Planning Council",
    kannadaName: "ಸಾಮಾನ್ಯ ನಾಗರಿಕ ಸೌಕರ್ಯ ಮತ್ತು ನಗರಾಭಿವೃದ್ಧಿ ಪ್ರಾಧಿಕಾರ",
    authority: "Shivamogga Urban Development Authority (SUDA) / Municipal Council",
    category: "Other / Uncertain",
    accentColor: "#64748B",
    icon: "Building2",
    slaHours: 72,
    helpline: "08182 - 222100",
    description: "Public parks, civic infrastructure encroachments, stray animal hazards, and cross-departmental coordination."
  }
];

export const getDepartmentForCategory = (category) => {
  const match = DEPARTMENTS.find(d => d.category === category);
  return match || DEPARTMENTS[5];
};

// ==============================================================================
// LOCAL STORAGE ISOLATED MULTI-BUCKET ARCHITECTURE
// ==============================================================================
const RAMESH_GOWDA_ID = 'demo-citizen-id-1';
const RAMESH_GOWDA_EMAIL = 'ramesh.gowda@gmail.com';

const KEY_RAMESH_COMPLAINTS = `civicconnect_user_complaints_${RAMESH_GOWDA_ID}`;
const KEY_CITIZEN_REGISTRY = 'civicconnect_registered_citizen_ids';
const KEY_PARENT_ISSUES = 'civicconnect_parent_issues_v2';
const KEY_ISSUE_SUPPORTS = 'civicconnect_issue_supports_v2';

// Initial realistic Parent Issues (Underlying master issues)
const INITIAL_PARENT_ISSUES = [
  {
    id: "parent-issue-1001",
    issue_code: "CC-ISSUE-1001",
    title: "Severe Road Surface Crater on B.H. Road near Ashoka Circle",
    category: "Road Damage",
    department: "Public Works & Road Infrastructure Division (PWD)",
    location_name: "B.H. Road, near Ashoka Circle, Ward 12, Shivamogga",
    latitude: 13.9299,
    longitude: 75.5681,
    status: "In Progress",
    priority: "High",
    supporters_count: 24,
    linked_complaint_ids: ["shiv-cmp-1001"],
    admin_notes: "Multiple citizen reports confirmed. PWD road asphalt hot-mix crew deployed for patch recarpeting.",
    created_at: new Date(Date.now() - 3 * 86400000).toISOString(),
    updated_at: new Date(Date.now() - 1 * 86400000).toISOString()
  },
  {
    id: "parent-issue-1002",
    issue_code: "CC-ISSUE-1002",
    title: "Waste Dumpster Overflow & Stray Animal Hazard - Vinobha Nagar",
    category: "Garbage Overflow",
    department: "Solid Waste Management & Sanitation Wing (SWM/ULB)",
    location_name: "8th Cross, Vinobha Nagar Main Market, Ward 18, Shivamogga",
    latitude: 13.9421,
    longitude: 75.5724,
    status: "Pending",
    priority: "Medium",
    supporters_count: 18,
    linked_complaint_ids: ["shiv-cmp-1002"],
    admin_notes: "Garbage compactor vehicle scheduled for double shift clearance.",
    created_at: new Date(Date.now() - 1 * 86400000).toISOString(),
    updated_at: new Date(Date.now() - 1 * 86400000).toISOString()
  },
  {
    id: "parent-issue-1003",
    issue_code: "CC-ISSUE-1003",
    title: "Drinking Water Pipeline Burst near Gandhi Park",
    category: "Water Leakage",
    department: "Urban Water Supply & Distribution Board (KUWSDB - Water Works)",
    location_name: "Park Road, opposite Gandhi Park, Ward 5, Shivamogga",
    latitude: 13.9332,
    longitude: 75.5654,
    status: "In Progress",
    priority: "Critical",
    supporters_count: 42,
    linked_complaint_ids: ["shiv-cmp-1004"],
    admin_notes: "Main 300mm distribution pipe cracked. Isolation valve closed and replacement pipe delivered on-site.",
    created_at: new Date(Date.now() - 8 * 3600000).toISOString(),
    updated_at: new Date(Date.now() - 2 * 3600000).toISOString()
  }
];

// Initial Seed complaints for Ramesh Gowda
const RAMESH_SEED_COMPLAINTS = [
  {
    id: "shiv-cmp-1001",
    complaint_number: "CC-SHIV-2026-1001",
    parent_issue_id: "parent-issue-1001",
    parent_issue_code: "CC-ISSUE-1001",
    citizen_id: RAMESH_GOWDA_ID,
    citizen_name: "Ramesh Gowda",
    citizen_email: RAMESH_GOWDA_EMAIL,
    title: "Deep Pothole & Asphalt Erosion on B.H. Road",
    description: "A hazardous pothole approximately 2 feet wide has formed near the Ashoka Circle junction on B.H. Road. Two-wheelers frequently swerve dangerously into oncoming traffic.",
    category: "Road Damage",
    department: "Public Works & Road Infrastructure Division (PWD)",
    priority: "High",
    image_url: "https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?auto=format&fit=crop&w=800&q=80",
    location_name: "B.H. Road, near Ashoka Circle, Ward 12, Shivamogga",
    latitude: 13.9299,
    longitude: 75.5681,
    status: "In Progress",
    ai_predicted_category: "Road Damage",
    ai_confidence: 0.94,
    supports_count: 24,
    admin_remarks: "Field inspection completed by Shivamogga City Corporation PWD team on Nov 22. Asphalt patchwork scheduled for completion within 48 hours.",
    created_at: new Date(Date.now() - 3 * 86400000).toISOString(),
    updated_at: new Date(Date.now() - 1 * 86400000).toISOString(),
    history: [
      {
        previous_status: null,
        new_status: "Pending",
        remarks: "Initial complaint submitted via CivicConnect Portal.",
        updated_at: new Date(Date.now() - 3 * 86400000).toISOString()
      },
      {
        previous_status: "Pending",
        new_status: "In Progress",
        remarks: "Assigned to PWD Ward 12 Junior Engineer. Patch repair ordered.",
        updated_at: new Date(Date.now() - 1 * 86400000).toISOString()
      }
    ]
  },
  {
    id: "shiv-cmp-1002",
    complaint_number: "CC-SHIV-2026-1002",
    parent_issue_id: "parent-issue-1002",
    parent_issue_code: "CC-ISSUE-1002",
    citizen_id: RAMESH_GOWDA_ID,
    citizen_name: "Ramesh Gowda",
    citizen_email: RAMESH_GOWDA_EMAIL,
    title: "Overflowing Waste Dumpster near Vinobha Nagar Main Market",
    description: "Community waste bin has not been cleared for four days. Stray cattle and dogs are scattering garbage across the street, causing foul odor and health concerns.",
    category: "Garbage Overflow",
    department: "Solid Waste Management & Sanitation Wing (SWM/ULB)",
    priority: "Medium",
    image_url: "https://images.unsplash.com/photo-1605600659908-0ef719419d41?auto=format&fit=crop&w=800&q=80",
    location_name: "8th Cross, Vinobha Nagar, Ward 18, Shivamogga",
    latitude: 13.9421,
    longitude: 75.5724,
    status: "Pending",
    ai_predicted_category: "Garbage Overflow",
    ai_confidence: 0.92,
    supports_count: 18,
    admin_remarks: "Complaint received and notified to Health Inspector (Solid Waste Management).",
    created_at: new Date(Date.now() - 1 * 86400000).toISOString(),
    updated_at: new Date(Date.now() - 1 * 86400000).toISOString(),
    history: [
      {
        previous_status: null,
        new_status: "Pending",
        remarks: "Complaint logged by citizen.",
        updated_at: new Date(Date.now() - 1 * 86400000).toISOString()
      }
    ]
  },
  {
    id: "shiv-cmp-1003",
    complaint_number: "CC-SHIV-2026-1003",
    parent_issue_id: null,
    parent_issue_code: null,
    citizen_id: RAMESH_GOWDA_ID,
    citizen_name: "Ramesh Gowda",
    citizen_email: RAMESH_GOWDA_EMAIL,
    title: "Broken Streetlight on 3rd Main Gopal Gowda Extension",
    description: "Streetlight fixture is cracked and non-operational for over two weeks, making the street pitch dark and unsafe for women and children at night.",
    category: "Broken Streetlights",
    department: "Public Lighting & Electrical Maintenance (MESCOM)",
    priority: "Medium",
    image_url: "https://images.unsplash.com/photo-1508873696983-2df5293cb325?auto=format&fit=crop&w=800&q=80",
    location_name: "3rd Main, Gopal Gowda Extension, Ward 24, Shivamogga",
    latitude: 13.9165,
    longitude: 75.5892,
    status: "Resolved",
    ai_predicted_category: "Broken Streetlights",
    ai_confidence: 0.89,
    supports_count: 6,
    admin_remarks: "MESCOM and City Electrical Department replaced the faulty 45W LED fixture. Tested and confirmed operational.",
    created_at: new Date(Date.now() - 5 * 86400000).toISOString(),
    updated_at: new Date(Date.now() - 1 * 3600000).toISOString(),
    history: [
      {
        previous_status: null,
        new_status: "Pending",
        remarks: "Complaint received.",
        updated_at: new Date(Date.now() - 5 * 86400000).toISOString()
      },
      {
        previous_status: "Pending",
        new_status: "In Progress",
        remarks: "Electrical repair team dispatched.",
        updated_at: new Date(Date.now() - 2 * 86400000).toISOString()
      },
      {
        previous_status: "In Progress",
        new_status: "Resolved",
        remarks: "Faulty LED fixture replaced and streetlight restored.",
        updated_at: new Date(Date.now() - 1 * 3600000).toISOString()
      }
    ]
  },
  {
    id: "shiv-cmp-1004",
    complaint_number: "CC-SHIV-2026-1004",
    parent_issue_id: "parent-issue-1003",
    parent_issue_code: "CC-ISSUE-1003",
    citizen_id: RAMESH_GOWDA_ID,
    citizen_name: "Ramesh Gowda",
    citizen_email: RAMESH_GOWDA_EMAIL,
    title: "Potable Water Pipeline Burst near Gandhi Park",
    description: "Main clean drinking water distribution pipe has cracked open. Thousands of liters of water are wasting and pooling into neighboring commercial basements.",
    category: "Water Leakage",
    department: "Urban Water Supply & Distribution Board (KUWSDB - Water Works)",
    priority: "Critical",
    image_url: "https://images.unsplash.com/photo-1584824486509-112e4181ff6b?auto=format&fit=crop&w=800&q=80",
    location_name: "Park Road, opposite Gandhi Park, Ward 5, Shivamogga",
    latitude: 13.9332,
    longitude: 75.5654,
    status: "In Progress",
    ai_predicted_category: "Water Leakage",
    ai_confidence: 0.95,
    supports_count: 42,
    admin_remarks: "Karnataka Urban Water Supply and Drainage Board (KUWSDB) valve shut off for immediate line clamp fitting.",
    created_at: new Date(Date.now() - 8 * 3600000).toISOString(),
    updated_at: new Date(Date.now() - 2 * 3600000).toISOString(),
    history: [
      {
        previous_status: null,
        new_status: "Pending",
        remarks: "Urgent water leakage reported.",
        updated_at: new Date(Date.now() - 8 * 3600000).toISOString()
      },
      {
        previous_status: "Pending",
        new_status: "In Progress",
        remarks: "Water supply team on-site for pipeline replacement.",
        updated_at: new Date(Date.now() - 2 * 3600000).toISOString()
      }
    ]
  }
];

// Helper: Citizen Registry (IDs of registered citizens with data)
const getRegisteredCitizenIds = () => {
  try {
    const raw = localStorage.getItem(KEY_CITIZEN_REGISTRY);
    const list = raw ? JSON.parse(raw) : [RAMESH_GOWDA_ID];
    if (!list.includes(RAMESH_GOWDA_ID)) list.push(RAMESH_GOWDA_ID);
    return list;
  } catch (_) {
    return [RAMESH_GOWDA_ID];
  }
};

const registerCitizenId = (id) => {
  try {
    const list = getRegisteredCitizenIds();
    if (!list.includes(id)) {
      list.push(id);
      localStorage.setItem(KEY_CITIZEN_REGISTRY, JSON.stringify(list));
    }
  } catch (_) {}
};

// ==============================================================================
// PARENT ISSUES & CITIZEN SUPPORT (ENDORSEMENT) LOGIC
// ==============================================================================
export const getParentIssues = () => {
  try {
    const raw = localStorage.getItem(KEY_PARENT_ISSUES);
    if (!raw) {
      localStorage.setItem(KEY_PARENT_ISSUES, JSON.stringify(INITIAL_PARENT_ISSUES));
      return INITIAL_PARENT_ISSUES;
    }
    return JSON.parse(raw);
  } catch (_) {
    return INITIAL_PARENT_ISSUES;
  }
};

export const saveParentIssues = (issues) => {
  try {
    localStorage.setItem(KEY_PARENT_ISSUES, JSON.stringify(issues));
  } catch (err) {
    console.error("Failed saving parent issues:", err);
  }
};

/**
 * Citizen Endorsement / Support for an Existing Issue
 * Prevents duplicate support from the same account.
 */
export const supportParentIssue = (parentIssueId, citizenId) => {
  if (!parentIssueId || !citizenId) return { success: false, message: "Missing identifier" };

  try {
    const rawSupports = localStorage.getItem(KEY_ISSUE_SUPPORTS);
    const supports = rawSupports ? JSON.parse(rawSupports) : [];

    const alreadySupported = supports.some(s => s.parent_issue_id === parentIssueId && s.citizen_id === citizenId);
    if (alreadySupported) {
      return { success: false, alreadySupported: true, message: "You have already endorsed this civic issue." };
    }

    // Add support record
    supports.push({ parent_issue_id: parentIssueId, citizen_id: citizenId, created_at: new Date().toISOString() });
    localStorage.setItem(KEY_ISSUE_SUPPORTS, JSON.stringify(supports));

    // Increment count on parent issue
    const issues = getParentIssues();
    const target = issues.find(i => i.id === parentIssueId);
    if (target) {
      target.supporters_count = (target.supporters_count || 1) + 1;
      saveParentIssues(issues);
    }

    return { success: true, count: target?.supporters_count || 1 };
  } catch (err) {
    console.error("Support error:", err);
    return { success: false, message: err.message };
  }
};

export const hasUserSupportedIssue = (parentIssueId, citizenId) => {
  if (!parentIssueId || !citizenId) return false;
  try {
    const raw = localStorage.getItem(KEY_ISSUE_SUPPORTS);
    const supports = raw ? JSON.parse(raw) : [];
    return supports.some(s => s.parent_issue_id === parentIssueId && s.citizen_id === citizenId);
  } catch (_) {
    return false;
  }
};

// ==============================================================================
// MULTI-SIGNAL DUPLICATE COMPLAINT DETECTION ENGINE
// ==============================================================================
/**
 * Computes great-circle distance between two GPS coordinates in meters.
 */
export const calculateDistanceMeters = (lat1, lon1, lat2, lon2) => {
  if (!lat1 || !lon1 || !lat2 || !lon2) return 999999;
  const R = 6371000; // Earth radius in meters
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return Math.round(R * c);
};

/**
 * Text token Jaccard and substring similarity between two descriptions.
 */
export const calculateTextSimilarity = (textA, textB) => {
  if (!textA || !textB) return 0;
  const cleanA = textA.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(w => w.length > 2);
  const cleanB = textB.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(w => w.length > 2);

  if (cleanA.length === 0 || cleanB.length === 0) return 0;

  const setA = new Set(cleanA);
  const setB = new Set(cleanB);
  const intersection = [...setA].filter(x => setB.has(x)).length;
  const union = new Set([...cleanA, ...cleanB]).size;

  return union === 0 ? 0 : intersection / union;
};

/**
 * Evaluates candidate complaint against existing database for suspected duplicates.
 * Returns matches sorted by duplicate score with explainable reasons.
 */
export const checkDuplicateComplaints = (candidate, excludeId = null) => {
  const allComplaints = getAllComplaintsForAdmin();
  const parentIssues = getParentIssues();
  const matches = [];

  const hasCandidateCoords = candidate.latitude != null && candidate.longitude != null;
  const candidateLat = candidate.latitude;
  const candidateLon = candidate.longitude;
  const candidateText = `${candidate.title || ''} ${candidate.description || ''} ${candidate.location_name || ''}`;

  allComplaints.forEach((existing) => {
    if (excludeId && existing.id === excludeId) return;

    // 1. Geographic Proximity Score (only when real GPS coordinates exist; never fabricate)
    const hasBothCoords = hasCandidateCoords && existing.latitude != null && existing.longitude != null;
    const distMeters = hasBothCoords
      ? calculateDistanceMeters(candidateLat, candidateLon, existing.latitude, existing.longitude)
      : null;
    let geoScore = 0;
    if (distMeters !== null) {
      if (distMeters <= 150) geoScore = 1.0;
      else if (distMeters <= 400) geoScore = 0.85;
      else if (distMeters <= 800) geoScore = 0.60;
      else if (distMeters <= 1500) geoScore = 0.30;
    }

    // 2. Category Match Score
    const sameCategory = candidate.category && existing.category && candidate.category === existing.category;
    const catScore = sameCategory ? 1.0 : 0.2;

    // 3. Semantic Text Similarity Score
    const existingText = `${existing.title || ''} ${existing.description || ''} ${existing.location_name || ''}`;
    const textScore = calculateTextSimilarity(candidateText, existingText);

    // 4. Ward / Location Name Overlap
    let locScore = 0;
    if (candidate.location_name && existing.location_name) {
      locScore = calculateTextSimilarity(candidate.location_name, existing.location_name);
    }

    // Composite Weighted Score (0 to 100%)
    // Geo: 40%, Category: 25%, Text: 25%, Location: 10%
    const compositeScore = Math.round((geoScore * 0.40 + catScore * 0.25 + textScore * 0.25 + locScore * 0.10) * 100);

    // If similarity >= 55% or (same category and within 250m)
    if (compositeScore >= 55 || (sameCategory && distMeters !== null && distMeters <= 250)) {
      const matchReasons = [];
      if (sameCategory) matchReasons.push(`Identical Category: ${candidate.category}`);
      if (distMeters !== null && distMeters <= 250) matchReasons.push(`Immediate Vicinity (${distMeters} meters away)`);
      else if (distMeters !== null && distMeters <= 800) matchReasons.push(`Nearby Ward Location (${distMeters}m)`);
      if (textScore >= 0.3) matchReasons.push(`Similar Issue Description (${Math.round(textScore * 100)}% keyword match)`);

      matches.push({
        complaint: existing,
        matchScore: Math.min(Math.max(compositeScore, 58), 98),
        distanceMeters: distMeters,
        reasons: matchReasons,
        parentIssue: parentIssues.find(p => p.id === existing.parent_issue_id) || null
      });
    }
  });

  return matches.sort((a, b) => b.matchScore - a.matchScore);
};

// ==============================================================================
// CITIZEN COMPLAINT ISOLATION LOGIC
// ==============================================================================
export const getComplaintsForCitizen = (citizenId, citizenEmail = '') => {
  if (!citizenId && !citizenEmail) return [];

  // Check Ramesh Gowda demo account
  if (citizenId === RAMESH_GOWDA_ID || (citizenEmail && citizenEmail.toLowerCase() === RAMESH_GOWDA_EMAIL)) {
    try {
      const raw = localStorage.getItem(KEY_RAMESH_COMPLAINTS);
      if (!raw) {
        localStorage.setItem(KEY_RAMESH_COMPLAINTS, JSON.stringify(RAMESH_SEED_COMPLAINTS));
        return RAMESH_SEED_COMPLAINTS;
      }
      return JSON.parse(raw);
    } catch (_) {
      return RAMESH_SEED_COMPLAINTS;
    }
  }

  // Any other registered citizen accesses only their dedicated bucket
  const key = `civicconnect_user_complaints_${citizenId}`;
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch (_) {
    return [];
  }
};

export const saveComplaintForCitizen = (newComplaint) => {
  const citizenId = newComplaint.citizen_id;
  const key = `civicconnect_user_complaints_${citizenId}`;
  try {
    const raw = localStorage.getItem(key);
    const existing = raw ? JSON.parse(raw) : (citizenId === RAMESH_GOWDA_ID ? RAMESH_SEED_COMPLAINTS : []);
    const updated = [newComplaint, ...existing];
    localStorage.setItem(key, JSON.stringify(updated));
    registerCitizenId(citizenId);
    return updated;
  } catch (err) {
    console.error("Error saving citizen complaint:", err);
    return [newComplaint];
  }
};

export const getAllComplaintsForAdmin = () => {
  const citizenIds = getRegisteredCitizenIds();
  let all = [];
  citizenIds.forEach((id) => {
    const userComplaints = getComplaintsForCitizen(id);
    all = all.concat(userComplaints);
  });
  return all.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
};

export const updateComplaintStatusAdmin = (complaintId, newStatus, remarks) => {
  const citizenIds = getRegisteredCitizenIds();
  let updatedRecord = null;

  citizenIds.forEach((id) => {
    const key = `civicconnect_user_complaints_${id}`;
    const raw = localStorage.getItem(key);
    let userComplaints = raw ? JSON.parse(raw) : (id === RAMESH_GOWDA_ID ? RAMESH_SEED_COMPLAINTS : []);
    let modified = false;

    userComplaints = userComplaints.map((cmp) => {
      if (cmp.id === complaintId) {
        modified = true;
        const historyEntry = {
          previous_status: cmp.status,
          new_status: newStatus,
          remarks: remarks || `Status updated to ${newStatus} by Municipal Admin`,
          updated_at: new Date().toISOString()
        };
        updatedRecord = {
          ...cmp,
          status: newStatus,
          admin_remarks: remarks,
          updated_at: new Date().toISOString(),
          history: [...(cmp.history || []), historyEntry]
        };
        return updatedRecord;
      }
      return cmp;
    });

    if (modified) {
      localStorage.setItem(key, JSON.stringify(userComplaints));
    }
  });

  return updatedRecord;
};

/**
 * Links a complaint to a Parent Issue (e.g. CC-ISSUE-1001)
 */
export const linkComplaintToParentIssue = (complaintId, parentIssueId, adminRemarks = "") => {
  const issues = getParentIssues();
  const parent = issues.find(p => p.id === parentIssueId);
  if (!parent) return false;

  const citizenIds = getRegisteredCitizenIds();
  citizenIds.forEach((id) => {
    const key = `civicconnect_user_complaints_${id}`;
    const raw = localStorage.getItem(key);
    let userComplaints = raw ? JSON.parse(raw) : (id === RAMESH_GOWDA_ID ? RAMESH_SEED_COMPLAINTS : []);
    let modified = false;

    userComplaints = userComplaints.map((cmp) => {
      if (cmp.id === complaintId) {
        modified = true;
        return {
          ...cmp,
          parent_issue_id: parent.id,
          parent_issue_code: parent.issue_code,
          admin_remarks: adminRemarks || `Linked to Master Civic Issue ${parent.issue_code} for consolidated municipal resolution.`
        };
      }
      return cmp;
    });

    if (modified) {
      localStorage.setItem(key, JSON.stringify(userComplaints));
    }
  });

  // Also add complaintId to parent's linked list if not present
  if (!parent.linked_complaint_ids) parent.linked_complaint_ids = [];
  if (!parent.linked_complaint_ids.includes(complaintId)) {
    parent.linked_complaint_ids.push(complaintId);
    saveParentIssues(issues);
  }

  return true;
};

export const unlinkComplaintFromParentIssue = (complaintId, adminRemarks = "") => {
  const issues = getParentIssues();
  issues.forEach(parent => {
    if (parent.linked_complaint_ids) {
      parent.linked_complaint_ids = parent.linked_complaint_ids.filter(id => id !== complaintId);
    }
  });
  saveParentIssues(issues);

  const citizenIds = getRegisteredCitizenIds();
  citizenIds.forEach((id) => {
    const key = `civicconnect_user_complaints_${id}`;
    const raw = localStorage.getItem(key);
    let userComplaints = raw ? JSON.parse(raw) : (id === RAMESH_GOWDA_ID ? RAMESH_SEED_COMPLAINTS : []);
    let modified = false;

    userComplaints = userComplaints.map((cmp) => {
      if (cmp.id === complaintId) {
        modified = true;
        return {
          ...cmp,
          parent_issue_id: null,
          parent_issue_code: null,
          admin_remarks: adminRemarks || "Unlinked from master issue; treated as distinct grievance."
        };
      }
      return cmp;
    });

    if (modified) {
      localStorage.setItem(key, JSON.stringify(userComplaints));
    }
  });

  return true;
};

export const findComplaintByReferenceLocal = (refNumber) => {
  const all = getAllComplaintsForAdmin();
  return all.find(c => c.complaint_number.toUpperCase() === refNumber.trim().toUpperCase()) || null;
};

// Legacy compatibility wrapper
export const getStoredComplaints = () => getAllComplaintsForAdmin();
export const saveStoredComplaints = () => {};
