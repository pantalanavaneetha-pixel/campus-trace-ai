export const CAMPUS_LOCATIONS = [
  { name: 'Main Library', zone: 'North Quad', angleDeg: 38, radiusPct: 44 },
  { name: 'Cafeteria', zone: 'Central Commons', angleDeg: 118, radiusPct: 36 },
  { name: 'Academic Block A', zone: 'Engineering Wing', angleDeg: 205, radiusPct: 58 },
  { name: 'Auditorium', zone: 'Arts Plaza', angleDeg: 268, radiusPct: 48 },
  { name: 'Sports Complex', zone: 'South Field', angleDeg: 324, radiusPct: 72 },
];

export const AGENT_META = {
  vision: {
    id: 'vision',
    name: 'Vision Extraction Agent',
    shortName: 'Vision Agent',
    color: '#7C3AED',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
    dotClass: 'bg-[#7C3AED]',
  },
  spatial: {
    id: 'spatial',
    name: 'Spatial-Temporal Agent',
    shortName: 'Spatial-Temporal',
    color: '#F59E0B',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    dotClass: 'bg-[#F59E0B]',
  },
  verification: {
    id: 'verification',
    name: 'Ownership & Handoff Agent',
    shortName: 'Verification Agent',
    color: '#10B981',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-[#10B981]',
  },
};

const minsAgo = (minutes) => {
  const d = new Date(Date.now() - minutes * 60 * 1000);
  return d.toISOString();
};

export function createDemoState() {
  const items = [
    // Case 1: Dell Laptop Charger
    {
      id: 'lost-charger-01',
      type: 'lost',
      title: 'Dell 65W USB-C Laptop Charger',
      description:
        'Left my black Dell USB-C laptop power brick plugged into an outlet on the 2nd floor study tables. Has a coiled cable.',
      location: 'Main Library',
      subLocation: '2nd Floor Quiet Zone',
      timestamp: minsAgo(102),
      illustrationKey: 'dell-charger',
      showHiddenMarkers: false,
      tags: ['Electronics', 'Dell', 'USB-C', 'Black Matte'],
      radarOffset: { dAngle: -7, dRadius: -4 },
    },
    {
      id: 'found-charger-01',
      type: 'found',
      title: 'Dell USB-C Power Adapter w/ Sticker',
      description:
        'Found near the east window carrels in Main Library. Wrapped neatly with a strap and has a distinctive sticker on the brick.',
      location: 'Main Library',
      subLocation: '2nd Floor East Carrels',
      timestamp: minsAgo(68),
      illustrationKey: 'dell-charger',
      showHiddenMarkers: true,
      tags: ['Electronics', '65W Brick', 'Sticker Marker', 'Orange Tie'],
      hiddenDetails: 'Holographic Astronaut Helmet sticker, burnt-orange velcro tie, 65W USB-C rating',
      radarOffset: { dAngle: 6, dRadius: 5 },
    },

    // Case 2: Student ID Card
    {
      id: 'lost-id-02',
      type: 'lost',
      title: 'Campus Student ID Card & Lanyard',
      description:
        'Dropped my campus smart ID card on a lanyard while walking from Academic Block A toward the afternoon seminar.',
      location: 'Academic Block A',
      subLocation: 'Room A-204 Corridor',
      timestamp: minsAgo(195),
      illustrationKey: 'student-id',
      showHiddenMarkers: false,
      tags: ['ID Card', 'SmartCard', 'Lanyard'],
      radarOffset: { dAngle: -6, dRadius: 4 },
    },
    {
      id: 'found-id-02',
      type: 'found',
      title: 'Student SmartCard ID on Blue Lanyard',
      description:
        'Picked up outside the Auditorium north entrance steps. Kept secure at the Student Affairs kiosk.',
      location: 'Auditorium',
      subLocation: 'North Atrium Steps',
      timestamp: minsAgo(162),
      illustrationKey: 'student-id',
      showHiddenMarkers: true,
      tags: ['ID Card', 'Woven Lanyard', 'Lab Access Seal'],
      hiddenDetails: 'Deep indigo woven lanyard w/ silver clasp, 24/7 Robotics Lab gold seal, barcode ending ...92',
      radarOffset: { dAngle: 4, dRadius: -3 },
    },

    // Case 3: Matte Blue Water Bottle
    {
      id: 'lost-bottle-03',
      type: 'lost',
      title: 'Matte Blue Insulated Water Bottle',
      description:
        '32oz cobalt matte stainless steel bottle misplaced after intramural practice near the bleachers.',
      location: 'Sports Complex',
      subLocation: 'Main Court Bleachers',
      timestamp: minsAgo(260),
      illustrationKey: 'water-bottle',
      showHiddenMarkers: false,
      tags: ['Drinkware', 'Matte Blue', '32oz Steel'],
      radarOffset: { dAngle: -5, dRadius: -5 },
    },
    {
      id: 'found-bottle-03',
      type: 'found',
      title: 'Cobalt Insulated Bottle w/ Decal',
      description:
        'Turned in near the Cafeteria west patio exit. Has a crisp sticker decal on the side and a small mark near the base.',
      location: 'Cafeteria',
      subLocation: 'West Patio Exit',
      timestamp: minsAgo(215),
      illustrationKey: 'water-bottle',
      showHiddenMarkers: true,
      tags: ['Drinkware', 'Chug Cap', 'Mountain Decal'],
      hiddenDetails: 'White minimalist mountain decal, lower-left base rim dent, matte black chug cap w/ carabiner',
      radarOffset: { dAngle: 8, dRadius: 6 },
    },
  ];

  const matches = [
    {
      id: 'match-charger-01',
      lostId: 'lost-charger-01',
      foundId: 'found-charger-01',
      overallScore: 96,
      visionScore: 97,
      spatialScore: 98,
      temporalScore: 92,
      spatialReasoning:
        'Both reports originated inside Main Library (2nd Floor Quiet Zone → East Carrels, ~18m apart) with a 34-minute discovery window.',
      verified: false,
      securityQuestions: [
        {
          id: 'q1',
          prompt: 'Which distinctive sticker is adhered to the corner of the power brick?',
          options: [
            'Holographic Astronaut Helmet',
            'GitHub Octocat Logo',
            'Neon Yellow Lightning Bolt',
            'No sticker — plain matte black',
          ],
          correctIndex: 0,
        },
        {
          id: 'q2',
          prompt: 'What color strap is securing the coiled USB-C cable?',
          options: [
            'Bright Burnt-Orange Velcro Strap',
            'Standard Black Dell Strap',
            'Clear Silicone Band',
          ],
          correctIndex: 0,
        },
        {
          id: 'q3',
          prompt: 'Which wattage rating is printed on the power brick label?',
          options: ['65W USB-C', '130W Barrel Jack', '45W Slim Adapter'],
          correctIndex: 0,
        },
      ],
      pickupDetails: {
        desk: 'Main Library — Circulation & Security Desk (Level 1)',
        locker: 'Smart Locker #B-14',
        coordinates: '37.4275° N, 122.1697° W · Zone L1-East',
        handoffPin: 'CT-8492',
        hours: 'Open until 11:30 PM today',
      },
    },
    {
      id: 'match-id-02',
      lostId: 'lost-id-02',
      foundId: 'found-id-02',
      overallScore: 91,
      visionScore: 94,
      spatialScore: 84,
      temporalScore: 95,
      spatialReasoning:
        'Direct 3-minute pedestrian corridor connects Academic Block A to Auditorium Atrium (~180m), matching the 33-minute report delta.',
      verified: false,
      securityQuestions: [
        {
          id: 'q1',
          prompt: 'What lanyard style & clasp is attached to the ID card holder?',
          options: [
            'Deep Indigo Woven Strap w/ Silver Clasp',
            'Red Breakaway Plastic Clip',
            'Black Retractable Badge Reel',
          ],
          correctIndex: 0,
        },
        {
          id: 'q2',
          prompt: 'Which special access sticker is placed on the lower-right corner?',
          options: [
            '24/7 Robotics Lab Gold Seal',
            'Campus Fitness Center Green Pass',
            'Residential Hall Wing C Sticker',
          ],
          correctIndex: 0,
        },
        {
          id: 'q3',
          prompt: 'What are the last two digits of the library barcode strip?',
          options: ['...92', '...14', '...67'],
          correctIndex: 0,
        },
      ],
      pickupDetails: {
        desk: 'Auditorium — Student Affairs Lost & Found Kiosk',
        locker: 'Secure Vault Drawer #A-03',
        coordinates: '37.4268° N, 122.1712° W · North Atrium',
        handoffPin: 'CT-3107',
        hours: 'Staffed until 8:00 PM today',
      },
    },
    {
      id: 'match-bottle-03',
      lostId: 'lost-bottle-03',
      foundId: 'found-bottle-03',
      overallScore: 88,
      visionScore: 93,
      spatialScore: 79,
      temporalScore: 91,
      spatialReasoning:
        'Sports Complex to Cafeteria West Patio is a common post-practice walking path (~340m, 5 min walk) within the 45-minute window.',
      verified: false,
      securityQuestions: [
        {
          id: 'q1',
          prompt: 'Which sticker decal appears midway down the bottle body?',
          options: [
            'White Minimalist Mountain Range',
            'Varsity Athletics Crest',
            'Retro Neon Sunburst',
          ],
          correctIndex: 0,
        },
        {
          id: 'q2',
          prompt: 'Where is the minor dent/scuff mark located on the bottle?',
          options: [
            'Lower-left base rim',
            'Upper shoulder near the cap',
            'No dents — flawless finish',
          ],
          correctIndex: 0,
        },
        {
          id: 'q3',
          prompt: 'What style of lid is attached to this bottle?',
          options: [
            'Matte Black Chug Cap w/ Carabiner Loop',
            'Flip-Up Silicone Straw Lid',
            'Brushed Steel Twist Cap',
          ],
          correctIndex: 0,
        },
      ],
      pickupDetails: {
        desk: 'Cafeteria — Central Commons Information Booth',
        locker: 'Smart Locker #C-08',
        coordinates: '37.4281° N, 122.1684° W · Commons West',
        handoffPin: 'CT-5520',
        hours: 'Open until 10:00 PM today',
      },
    },
  ];

  const logs = [
    {
      id: 'log-1',
      agent: 'vision',
      time: '11:32:04',
      title: 'Visual Embeddings Extracted (Case #1)',
      detail:
        'Detected Dell 65W USB-C adapter; isolated 2 private verification markers [astronaut sticker, orange tie].',
      metric: '97% feature clarity',
    },
    {
      id: 'log-2',
      agent: 'spatial',
      time: '11:32:06',
      title: 'Main Library Co-Location Lock',
      detail:
        'Matched Lost #01 (2nd Fl Quiet Zone) with Found #01 (East Carrels) — 18m Euclidean delta, Δt = 34m.',
      metric: '96% match score',
    },
    {
      id: 'log-3',
      agent: 'verification',
      time: '11:32:08',
      title: 'Challenge Armed for Dell Charger',
      detail:
        'Synthesized 3-step hidden-attribute challenge; Smart Locker #B-14 coordinates sealed pending owner pass.',
      metric: 'Ready to verify',
    },
    {
      id: 'log-4',
      agent: 'vision',
      time: '11:34:19',
      title: 'SmartCard OCR & Seal Isolation (Case #2)',
      detail:
        'Masked PII fields automatically; extracted indigo woven lanyard + Robotics Lab gold seal signature.',
      metric: 'PII redacted',
    },
    {
      id: 'log-5',
      agent: 'spatial',
      time: '11:34:22',
      title: 'Campus Corridor Trajectory Match',
      detail:
        'Correlated Academic Block A → Auditorium Atrium footpath (180m, 3m walk) with 33m timestamp offset.',
      metric: '91% match score',
    },
    {
      id: 'log-6',
      agent: 'spatial',
      time: '11:36:40',
      title: 'Cross-Zone Match: Matte Blue Bottle (Case #3)',
      detail:
        'Linked Sports Complex bleachers to Cafeteria West Patio along post-practice transit vector (Δt = 45m).',
      metric: '88% match score',
    },
    {
      id: 'log-7',
      agent: 'verification',
      time: '11:36:43',
      title: '3 Active Beacons Awaiting Owner Verification',
      detail:
        'All 3 found items have active security challenges armed. Select any matched beacon to verify ownership.',
      metric: '3/3 armed',
    },
  ];

  return { items, matches, logs };
}

/**
 * Generates simulated multi-agent processing when a user submits a new report.
 */
export function processNewSubmission(newItem, existingItems) {
  const oppositeType = newItem.type === 'lost' ? 'found' : 'lost';
  const candidates = existingItems.filter((item) => item.type === oppositeType);

  const tokens = `${newItem.title} ${newItem.description}`
    .toLowerCase()
    .split(/\W+/)
    .filter((w) => w.length > 2);

  let bestCandidate = null;
  let bestScore = 0;

  for (const cand of candidates) {
    const candText = `${cand.title} ${cand.description} ${cand.tags.join(' ')}`.toLowerCase();
    const overlap = tokens.filter((t) => candText.includes(t)).length;
    const sameLoc = cand.location === newItem.location ? 22 : 8;
    const score = Math.min(97, 54 + overlap * 9 + sameLoc);
    if (score > bestScore) {
      bestScore = score;
      bestCandidate = cand;
    }
  }

  const nowTime = new Date().toTimeString().slice(0, 8);
  const newLogs = [
    {
      id: `log-${Date.now()}-1`,
      agent: 'vision',
      time: nowTime,
      title: `Vision Scan: ${newItem.title}`,
      detail: newItem.imageUrl
        ? `Encoded uploaded image into 512-d visual embedding; extracted structural tags [${newItem.tags.join(', ')}].`
        : `Parsed textual visual descriptors and indexed semantic markers [${newItem.tags.join(', ')}].`,
      metric: 'Embedding ready',
    },
  ];

  let createdMatch = null;

  if (bestCandidate && bestScore >= 72) {
    const lostItem = newItem.type === 'lost' ? newItem : bestCandidate;
    const foundItem = newItem.type === 'found' ? newItem : bestCandidate;
    const sameLoc = lostItem.location === foundItem.location;
    const spatialScore = sameLoc ? 96 : 81;
    const visionScore = Math.min(96, bestScore + 3);
    const temporalScore = 90;

    newLogs.push({
      id: `log-${Date.now()}-2`,
      agent: 'spatial',
      time: nowTime,
      title: `Spatial-Temporal Match (${bestScore}%)`,
      detail: sameLoc
        ? `Co-located inside ${lostItem.location}. High probability intersection detected.`
        : `Plausible campus walk path between ${lostItem.location} and ${foundItem.location}.`,
      metric: `${bestScore}% confidence`,
    });

    const hiddenMarker =
      foundItem.hiddenDetails?.split(',')[0]?.trim() ||
      'Unique scuff / sticker marker noted by finder';

    createdMatch = {
      id: `match-${Date.now()}`,
      lostId: lostItem.id,
      foundId: foundItem.id,
      overallScore: bestScore,
      visionScore,
      spatialScore,
      temporalScore,
      spatialReasoning: sameLoc
        ? `Both ${lostItem.type === 'lost' ? 'reports' : 'entries'} pinpointed to ${lostItem.location} within an overlapping discovery window.`
        : `Campus graph connects ${lostItem.location} ↔ ${foundItem.location} along standard student foot-traffic routes.`,
      verified: false,
      securityQuestions: [
        {
          id: 'q1',
          prompt: 'Which unique hidden detail or physical marker identifies this found item?',
          options: [
            hiddenMarker,
            'Metallic silver monogram plate',
            'Bright neon green lanyard tag',
            'No distinguishing marks at all',
          ],
          correctIndex: 0,
        },
        {
          id: 'q2',
          prompt: 'Where was the item most likely last seen or dropped?',
          options: [
            `${lostItem.location} (${lostItem.subLocation || 'Main Floor'})`,
            'Off-campus transit stop',
            'Maintenance basement storage',
          ],
          correctIndex: 0,
        },
      ],
      pickupDetails: {
        desk: `${foundItem.location} — Campus Security & Lost-Found Desk`,
        locker: `Smart Locker #L-${Math.floor(10 + Math.random() * 80)}`,
        coordinates: `37.427${Math.floor(Math.random() * 9)}° N, 122.169${Math.floor(Math.random() * 9)}° W`,
        handoffPin: `CT-${Math.floor(1000 + Math.random() * 9000)}`,
        hours: 'Available for pickup today until 10:00 PM',
      },
    };

    newLogs.push({
      id: `log-${Date.now()}-3`,
      agent: 'verification',
      time: nowTime,
      title: 'Dynamic Challenge Synthesized',
      detail: `Generated 2-question verification gate for "${foundItem.title}". Coordinates sealed until verification passes.`,
      metric: 'Gate armed',
    });
  } else {
    newLogs.push({
      id: `log-${Date.now()}-2`,
      agent: 'spatial',
      time: nowTime,
      title: `Beacon Broadcast at ${newItem.location}`,
      detail: `Registered active radar beacon at ${newItem.location}. Monitoring incoming ${oppositeType} reports in real time.`,
      metric: 'Watching zone',
    });
  }

  return { newLogs, createdMatch };
}
