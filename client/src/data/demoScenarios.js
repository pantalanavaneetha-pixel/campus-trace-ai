export const CAMPUS_LOCATIONS = [
  { name: 'Main Library', zone: 'North Quad' },
  { name: 'Cafeteria', zone: 'Central Commons' },
  { name: 'Academic Block A', zone: 'Engineering Wing' },
  { name: 'Auditorium', zone: 'Arts Plaza' },
  { name: 'Sports Complex', zone: 'South Field' },
];

export const AGENT_PIPELINE = [
  {
    id: 'vision',
    name: 'Vision Intake',
    serverName: 'Vision & Intake Agent',
    color: '#7C3AED',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
    dotClass: 'bg-[#7C3AED]',
    ringClass: 'ring-violet-500/20 border-violet-300 bg-violet-50/70',
  },
  {
    id: 'spatial',
    name: 'Spatial-Temporal Matcher',
    serverName: 'Spatial-Temporal Matcher',
    color: '#F59E0B',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    dotClass: 'bg-[#F59E0B]',
    ringClass: 'ring-amber-500/20 border-amber-300 bg-amber-50/70',
  },
  {
    id: 'verifier',
    name: 'Ownership Verifier',
    serverName: 'Ownership Verifier',
    color: '#10B981',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-[#10B981]',
    ringClass: 'ring-emerald-500/20 border-emerald-300 bg-emerald-50/70',
  },
  {
    id: 'coordinator',
    name: 'Recovery Coordinator',
    serverName: 'Recovery Coordinator',
    color: '#0369A1',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    dotClass: 'bg-[#0369A1]',
    ringClass: 'ring-sky-500/20 border-sky-300 bg-sky-50/70',
  },
];

export const SAMPLE_TEST_PAIR = {
  lost: {
    type: 'LOST',
    title: 'Dell 65W USB-C Laptop Charger',
    description:
      'Left my black matte Dell USB-C laptop power brick near the window outlets on the 2nd floor quiet zone. Coiled cable with a strap.',
    location: 'Main Library',
    timestampOffsetMinutes: 75,
    illustrationKey: 'dell-charger',
  },
  found: {
    type: 'FOUND',
    title: 'Black Dell USB-C Power Adapter',
    description:
      'Found plugged into an outlet by the Main Library east window carrels. Has a coiled cable and a small sticker on the brick.',
    location: 'Main Library',
    timestampOffsetMinutes: 25,
    privateNote:
      'Holographic astronaut helmet sticker on top-right corner of the brick, burnt-orange velcro cable tie, 65W label on underside.',
    illustrationKey: 'dell-charger',
  },
};
