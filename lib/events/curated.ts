export type CampusEventCategory =
  | "All"
  | "Competitions"
  | "Clubs & Organizations"
  | "Cultural"
  | "Academic"
  | "Career"
  | "Sports";

export type CampusEvent = {
  id: string;
  category: Exclude<CampusEventCategory, "All">;
  tag?: string;
  title: string;
  date: string;
  location: string;
  participants: number;
  organizer: string;
};

export const CAMPUS_CURATED_EVENTS: CampusEvent[] = [
  {
    id: "pc-2026",
    category: "Competitions",
    title: "IIUC Programming Contest 2026",
    date: "Apr 12, 2026 · 9:00 AM",
    location: "Central Auditorium, Kumira",
    participants: 240,
    organizer: "CSE Department & IIUC Computer Club",
  },
  {
    id: "tech-fest-2026",
    category: "Clubs & Organizations",
    title: "IIUC Tech Fest 2026",
    date: "Apr 20, 2026 · 10:00 AM",
    location: "Academic Building 1 & Central Field",
    participants: 520,
    organizer: "IIUC Computer Club",
  },
  {
    id: "nasheed-2026",
    category: "Cultural",
    title: "Islamic Cultural Program & Nasheed Evening",
    date: "Apr 25, 2026 · 4:30 PM",
    location: "Central Mosque & Auditorium",
    participants: 380,
    organizer: "IIUC Cultural & Da'wah Society",
  },
  {
    id: "female-zone-2026",
    category: "Academic",
    tag: "Female Zone",
    title: "Female Zone: Women in Tech & Research Seminar",
    date: "May 02, 2026 · 2:30 PM",
    location: "Female Campus Seminar Hall",
    participants: 165,
    organizer: "IIUC Female Zone",
  },
  {
    id: "career-webinar-2026",
    category: "Career",
    title: "Career & Higher Studies Webinar: Roadmap for Engineers",
    date: "May 08, 2026 · 8:00 PM",
    location: "Online (Zoom / IIUC Connect Live)",
    participants: 310,
    organizer: "IIUC Alumni & Career Hub",
  },
  {
    id: "sports-2026",
    category: "Sports",
    title: "Inter-Department Football & Cricket Tournament",
    date: "May 15, 2026 · 3:30 PM",
    location: "IIUC Central Sports Ground",
    participants: 190,
    organizer: "IIUC Sports Club",
  },
];
