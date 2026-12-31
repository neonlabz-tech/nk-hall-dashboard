import type { EventCategoryConfig, EventTypeKey } from "@/types";

export const EVENT_TYPES: EventTypeKey[] = [
  "Hindu Wedding",
  "Christian Wedding",
  "Birthday Party",
  "Puberty Function",
  "Other Events",
  "Special events",
];

export const EVENT_TIME_SLOTS_TAMIL = [
  { value: "06:00 AM - 02:00 PM", tamilLabel: "காலை நிகழ்வு (06:00 AM - 02:00 PM)" },
  { value: "09:00 AM - 04:00 PM", tamilLabel: "பகல் நிகழ்வு (09:00 AM - 04:00 PM)" },
  { value: "05:00 PM - 11:00 PM", tamilLabel: "மாலை / இரவு நிகழ்வு (05:00 PM - 11:00 PM)" },
  { value: "07:00 AM - 10:00 PM", tamilLabel: "முழு நாள் நிகழ்வு (07:00 AM - 10:00 PM)" },
];

export const FEAST_MENU_OPTIONS = [
  "சன்குவிக்க்",
  "பூந்தி",
  "கலைவாணி",
  "பொன்னி",
  "பருப்பு",
  "குழம்பு",
  "கத்தரிக்காய் பிரட்டல்கறி",
  "கத்தரிக்காய் சட்னி",
  "உருளைக்கிழங்கு",
  "மரவள்ளி + பூசணிகறி",
  "வல்லாரை",
  "பொன்னாங்காணி",
];

export const SAMBAL_OPTIONS = [
  "அன்னாசி + வெங்காயம் + கெக்கிரிக்காய் + தக்காளி + ப.மிளகாய்",
  "கரட் சம்பல்",
  "தயிர் + வெங்காயம் + ப.மிளகாய் + தக்காளி + கெக்கிரிக்காய்",
  "வெங்காயம் + சோஸ்",
];

export const DEFAULT_EVENT_CONFIGS: EventCategoryConfig[] = [
  {
    id: "evt-hindu-wedding",
    eventType: "Hindu Wedding",
    tamilTitle: "இந்து திருமண மண்டப முன்பதிவு படிவம்",
    tamilDescription: "NK என்.கே மண்டபம் — இந்து திருமண விண்ணப்பப் படிவம்",
    tamilInstructions: "",
    defaultBasePrice: 450000,
    active: true,
    fields: [
      {
        key: "groomName",
        tamilLabel: "மணமகன் பெயர் (மகன்)",
        tamilPlaceholder: "மணமகனின் முழுப் பெயர்",
        type: "text",
        required: true,
      },
      {
        key: "brideName",
        tamilLabel: "மணமகள் பெயர் (மகள்)",
        tamilPlaceholder: "மணமகளின் முழுப் பெயர்",
        type: "text",
        required: true,
      },
    ],
  },
  {
    id: "evt-christian-wedding",
    eventType: "Christian Wedding",
    tamilTitle: "கிறிஸ்தவ திருமண மண்டப முன்பதிவு படிவம்",
    tamilDescription: "NK என்.கே மண்டபம் — கிறிஸ்தவ திருமண விண்ணப்பப் படிவம்",
    tamilInstructions: "",
    defaultBasePrice: 425000,
    active: true,
    fields: [
      {
        key: "groomName",
        tamilLabel: "மணமகன் பெயர் (மகன்)",
        tamilPlaceholder: "மணமகனின் முழுப் பெயர்",
        type: "text",
        required: true,
      },
      {
        key: "brideName",
        tamilLabel: "மணமகள் பெயர் (மகள்)",
        tamilPlaceholder: "மணமகளின் முழுப் பெயர்",
        type: "text",
        required: true,
      },
    ],
  },
  {
    id: "evt-birthday",
    eventType: "Birthday Party",
    tamilTitle: "பிறந்தநாள் விழா மண்டப முன்பதிவு படிவம்",
    tamilDescription: "NK என்.கே மண்டபம் — பிறந்தநாள் விழா விண்ணப்பம்",
    tamilInstructions: "",
    defaultBasePrice: 175000,
    active: true,
    fields: [
      {
        key: "birthdayPersonName",
        tamilLabel: "பிறந்தநாள் கொண்டாடுபவர் பெயர்",
        tamilPlaceholder: "பிறந்தநாள் கொண்டாடுபவரின் பெயரை உள்ளிடவும்",
        type: "text",
        required: true,
      },
      {
        key: "age",
        tamilLabel: "வயது",
        tamilPlaceholder: "உதாரணம்: 1, 16, 25",
        type: "number",
        required: true,
      },
    ],
  },
  {
    id: "evt-puberty",
    eventType: "Puberty Function",
    tamilTitle: "பூப்புனித நீராட்டு விழா முன்பதிவு படிவம்",
    tamilDescription: "NK என்.கே மண்டபம் — பூப்புனித நீராட்டு விழா விண்ணப்பம்",
    tamilInstructions: "",
    defaultBasePrice: 320000,
    active: true,
    fields: [
      {
        key: "functionPersonName",
        tamilLabel: "விழா நாயகி பெயர்",
        tamilPlaceholder: "விழா நாயகியின் முழுப் பெயரை உள்ளிடவும்",
        type: "text",
        required: true,
      },
      {
        key: "parentGuardianName",
        tamilLabel: "பெற்றோர் / பாதுகாவலர் பெயர்",
        tamilPlaceholder: "தந்தை / தாய் அல்லது பாதுகாவலர் பெயர்",
        type: "text",
        required: true,
      },
    ],
  },
  {
    id: "evt-other",
    eventType: "Other Events",
    tamilTitle: "பிற நிகழ்வுகள் மண்டப முன்பதிவு படிவம்",
    tamilDescription: "NK என்.கே மண்டபம் — பிற நிகழ்வு விண்ணப்பம்",
    tamilInstructions: "",
    defaultBasePrice: 220000,
    active: true,
    fields: [
      {
        key: "customEventTitle",
        tamilLabel: "நிகழ்வின் பெயர்",
        tamilPlaceholder: "உதாரணம்: நிச்சயதார்த்தம் / குடும்ப விழா",
        type: "text",
        required: true,
      },
      {
        key: "organizerName",
        tamilLabel: "ஏற்பாட்டாளர் பெயர்",
        tamilPlaceholder: "நிகழ்வு ஏற்பாட்டாளரின் பெயரை உள்ளிடவும்",
        type: "text",
        required: true,
      },
    ],
  },
  {
    id: "evt-special",
    eventType: "Special events",
    tamilTitle: "சிறப்பு நிகழ்வுகள் மண்டப முன்பதிவு படிவம்",
    tamilDescription: "NK என்.கே மண்டபம் — சிறப்பு நிகழ்வு விண்ணப்பம்",
    tamilInstructions: "",
    defaultBasePrice: 350000,
    active: true,
    fields: [
      {
        key: "specialEventTitle",
        tamilLabel: "சிறப்பு நிகழ்வின் தலைப்பு",
        tamilPlaceholder: "சிறப்பு நிகழ்வின் பெயரை உள்ளிடவும்",
        type: "text",
        required: true,
      },
      {
        key: "chiefHostName",
        tamilLabel: "முதன்மை அமைப்பாளர் / நிறுவனம்",
        tamilPlaceholder: "அமைப்பாளர் அல்லது நிறுவனத்தின் பெயர்",
        type: "text",
        required: true,
      },
    ],
  },
];

export function isWeddingEventType(eventType: string): boolean {
  return (
    eventType === "Hindu Wedding" ||
    eventType === "Christian Wedding" ||
    eventType === "Tamil Wedding"
  );
}

export function isHinduWeddingEventType(eventType: string): boolean {
  return eventType === "Hindu Wedding" || eventType === "Tamil Wedding";
}
