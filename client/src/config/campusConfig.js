/**
 * Campus locations and 4-Agent pipeline metadata for CampusTrace AI.
 */

export const CAMPUS_LOCATIONS = [
  { name: 'Block A', zone: 'Academic Wing A' },
  { name: 'Block B', zone: 'Academic Wing B' },
  { name: 'Block C', zone: 'Academic Wing C' },
  { name: 'Canteen', zone: 'Campus Dining' },
  { name: 'Play Ground', zone: 'Sports Field' },
  { name: 'Parking', zone: 'Vehicle Bay' },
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
