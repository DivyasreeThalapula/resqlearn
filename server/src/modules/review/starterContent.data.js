const NDMA_SCHOOL_SAFETY = {
  title: "National School Safety Policy Guidelines",
  organization: "National Disaster Management Authority (NDMA), Government of India",
  url: "https://ndma.gov.in/",
  section: "School Disaster Management & Preparedness",
  year: 2016,
  notes: "Framework for structural/non-structural school safety, drills, and student preparedness.",
};

export const STARTER_HAZARDS = [
  {
    hazard: "earthquake",
    module: {
      starterKey: "starter:earthquake:module",
      title: "Earthquake Safety for Schools",
      description:
        "Learn how to prepare your classroom before an earthquake, protect yourself during shaking using Drop, Cover, and Hold On, and evacuate safely afterward.",
      category: "earthquake",
      difficulty: "beginner",
      estimatedDuration: 25,
      learningObjectives: [
        "Identify falling hazards in classrooms and corridors",
        "Perform Drop, Cover, and Hold On correctly during shaking",
        "Evacuate to the open assembly area without using lifts",
      ],
      sourceReferences: [
        NDMA_SCHOOL_SAFETY,
        {
          title: "National Disaster Management Guidelines: Management of Earthquakes",
          organization: "NDMA, Government of India",
          url: "https://ndma.gov.in/Natural-Hazards/Earthquakes",
          section: "Do's and Don'ts & School Preparedness",
          year: 2007,
        },
      ],
    },
    lessons: [
      {
        title: "Preparing Your Classroom Before Shaking Starts",
        description: "Spot non-structural hazards and know your assembly point.",
        contentType: "text",
        estimatedDuration: 10,
        content:
          "Earthquakes happen without warning, so classroom preparation matters most.\n\n" +
          "1. Keep aisles and doorways clear of school bags and loose benches so everyone can exit quickly.\n" +
          "2. Notice heavy items above eye level, such as unsecured bookshelves, wall clocks, or glass windows, and report loose fixtures to teachers.\n" +
          "3. Know your school's designated open assembly ground away from boundary walls, overhead electric wires, and tall trees.\n" +
          "4. Practice quarterly mock drills with your class so everyone responds calmly without pushing.",
      },
      {
        title: "During and After an Earthquake: Drop, Cover, and Hold On",
        description: "Protective actions indoors, outdoors, and during evacuation.",
        contentType: "text",
        estimatedDuration: 15,
        content:
          "When the ground starts shaking:\n\n" +
          "• Indoors: DROP onto your hands and knees, take COVER under a sturdy desk or table away from windows, and HOLD ON until the shaking stops. Protect your head and neck with your arms if no desk is nearby.\n" +
          "• Outdoors: Move to an open area away from buildings, trees, streetlights, and power lines, and crouch low.\n" +
          "• Never use elevators/lifts or run onto staircases while shaking is ongoing.\n\n" +
          "After shaking stops:\n" +
          "• Wait for your teacher's signal, walk calmly in single file along the marked evacuation route, and gather at the assembly ground for attendance.\n" +
          "• Expect aftershocks and stay out of damaged buildings until authorities declare them safe.",
      },
    ],
    quiz: {
      starterKey: "starter:earthquake:quiz",
      title: "Earthquake Safety Check",
      description: "Test your knowledge of classroom earthquake response and evacuation.",
      passingScore: 60,
      maxAttempts: 3,
      sourceReferences: [NDMA_SCHOOL_SAFETY],
    },
    questions: [
      {
        text: "You are sitting in a classroom when strong earthquake shaking begins. What should you do first?",
        options: [
          "Drop, take cover under a sturdy desk, and hold on until shaking stops",
          "Run immediately down the crowded staircase",
          "Stand right next to a glass window to watch outside",
          "Take the school lift to the ground floor",
        ],
        correctOptionIndex: 0,
        explanation: "NDMA guidance recommends Drop, Cover, and Hold On under a sturdy desk away from glass until shaking stops.",
        marks: 2,
      },
      {
        text: "Why should you avoid using lifts (elevators) during or right after an earthquake?",
        options: [
          "Lifts are slower than walking",
          "Power may fail or cables may jam, trapping people inside",
          "Lifts are reserved only for teachers",
          "Lifts increase the magnitude of the earthquake",
        ],
        correctOptionIndex: 1,
        explanation: "Earthquakes can cut power and damage lift shafts, risking entrapment.",
        marks: 2,
      },
      {
        text: "Where should students assemble after evacuating the school building?",
        options: [
          "Right next to the outer brick boundary wall",
          "Under large overhead electric cables",
          "In the designated open assembly ground away from buildings and wires",
          "Inside the school parking shed",
        ],
        correctOptionIndex: 2,
        explanation: "Open grounds away from walls, trees, and overhead wires protect students from falling debris and aftershocks.",
        marks: 2,
      },
      {
        text: "What should you do if an earthquake starts while you are outdoors on the playground?",
        options: [
          "Run back inside the classroom to get under a desk",
          "Stand next to the tallest tree for shade",
          "Move to an open area away from buildings, trees, and power lines, and crouch low",
          "Lean against the school boundary wall",
        ],
        correctOptionIndex: 2,
        explanation: "Outdoors, open spaces away from structures, trees, streetlights, and overhead wires are safest.",
        marks: 2,
      },
      {
        text: "Why should you stay out of damaged school buildings after the main shaking stops?",
        options: [
          "Aftershocks can cause weakened walls, ceilings, or glass to collapse",
          "Attendance can only be taken once per week",
          "Fresh air is only available outside for 24 hours",
          "Doors automatically lock for a full day",
        ],
        correctOptionIndex: 0,
        explanation: "Aftershocks frequently follow strong earthquakes and can bring down already weakened structures.",
        marks: 2,
      },
    ],
    simulation: {
      starterKey: "starter:earthquake:simulation",
      title: "Classroom Tremor Response",
      description: "Make real-time safety decisions during a sudden school-hour earthquake.",
      maxRuns: 3,
      sourceReferences: [NDMA_SCHOOL_SAFETY],
      startScene: "tremor-hits",
      scenes: [
        {
          key: "tremor-hits",
          type: "decision",
          title: "The Floor Begins to Shake",
          text: "During science class on the second floor, the desks rattle and books begin falling from a shelf near the window.",
          choices: [
            {
              text: "Drop under your desk, cover your head, and hold on",
              nextScene: "shaking-stops",
              feedback: "Correct. Getting under a sturdy desk shields you from falling objects and ceiling plaster.",
              safetyRating: "safe",
              points: 10,
            },
            {
              text: "Sprint toward the stairwell while the building is still shaking",
              nextScene: "stairwell-risk",
              feedback: "Running during shaking increases fall injuries and congestion near stairs and glass.",
              safetyRating: "unsafe",
              points: 0,
            },
          ],
        },
        {
          key: "stairwell-risk",
          type: "decision",
          title: "Crowded Landing",
          text: "The corridor sways as you reach the landing. A window pane cracks above you.",
          choices: [
            {
              text: "Crouch against an interior wall away from glass and cover your head until shaking stops",
              nextScene: "shaking-stops",
              feedback: "Good recovery. Protecting your head away from glass reduces injury until you can evacuate safely.",
              safetyRating: "partial",
              points: 5,
            },
            {
              text: "Press the lift button to get down faster",
              nextScene: "lift-trap",
              feedback: "Power fails mid-floor and you risk getting trapped in the lift shaft.",
              safetyRating: "unsafe",
              points: 0,
            },
          ],
        },
        {
          key: "shaking-stops",
          type: "decision",
          title: "Shaking Stops — Evacuation",
          text: "The shaking stops after 25 seconds. Your teacher instructs everyone to evacuate using the stairs.",
          choices: [
            {
              text: "Walk briskly in single file to the open assembly ground for headcount",
              nextScene: "safe-assembly",
              feedback: "Calm, orderly evacuation lets teachers verify everyone is accounted for.",
              safetyRating: "safe",
              points: 10,
            },
            {
              text: "Stop in the corridor to collect everyone's heavy bags first",
              nextScene: "delayed-exit",
              feedback: "Delaying for belongings puts the group at risk if an aftershock occurs.",
              safetyRating: "partial",
              points: 3,
            },
          ],
        },
        {
          key: "safe-assembly",
          type: "ending",
          title: "Safely at the Assembly Ground",
          text: "Your class reaches the open playground and completes attendance before a mild aftershock occurs.",
          outcome: "safe",
          debrief: "Drop, Cover, and Hold On during shaking, followed by calm stair evacuation to an open ground, is the safest sequence.",
        },
        {
          key: "delayed-exit",
          type: "ending",
          title: "Delayed Evacuation",
          text: "Everyone gets outside, though an aftershock shakes loose plaster in the corridor as the last students exit.",
          outcome: "partial",
          debrief: "Leave belongings behind during emergency evacuations—life safety always comes first.",
        },
        {
          key: "lift-trap",
          type: "ending",
          title: "Trapped in the Lift",
          text: "The power cuts out and the lift stalls between floors until rescue teams arrive.",
          outcome: "unsafe",
          debrief: "Never use lifts during or immediately after an earthquake. Always use stairs once shaking stops.",
        },
      ],
    },
  },
  {
    hazard: "flood",
    module: {
      starterKey: "starter:flood:module",
      title: "Flood Preparedness and Water Safety",
      description:
        "Understand flood alerts, electrical and waterborne hazards around schools, and why moving to higher ground beats crossing floodwater.",
      category: "flood",
      difficulty: "beginner",
      estimatedDuration: 20,
      learningObjectives: [
        "Recognize why walking or riding through moving floodwater is dangerous",
        "Identify electrical and drainage hazards during waterlogging",
        "Prepare an emergency go-bag and follow school evacuation orders",
      ],
      sourceReferences: [
        NDMA_SCHOOL_SAFETY,
        {
          title: "National Disaster Management Guidelines: Management of Floods",
          organization: "NDMA, Government of India",
          url: "https://ndma.gov.in/Natural-Hazards/Floods",
          section: "Community & School Flood Safety",
          year: 2008,
        },
      ],
    },
    lessons: [
      {
        title: "Hidden Dangers of Floodwater",
        description: "Depth, currents, open drains, and electrical hazards.",
        contentType: "text",
        estimatedDuration: 10,
        content:
          "During heavy monsoon rains or river flooding, waterlogged roads hide serious hazards:\n\n" +
          "1. Just 15 cm (6 inches) of fast-moving water can knock a student off their feet.\n" +
          "2. Floodwater often covers open manholes, broken pavements, and sharp debris.\n" +
          "3. Fallen power lines or submerged electric poles can energize standing water.\n" +
          "4. Floodwater can carry sewage and bacteria—never play in or drink it.",
      },
      {
        title: "Moving to Higher Ground and Safe Dismissal",
        description: "Actions at school and while commuting.",
        contentType: "text",
        estimatedDuration: 10,
        content:
          "When flood warnings are issued:\n\n" +
          "• Move books, records, and electrical equipment to upper floors if instructed by staff.\n" +
          "• Stay inside the school on higher floors until parents or local authorities confirm a safe route.\n" +
          "• Never attempt to wade across flooded culverts, causeways, or overflowing streams.\n" +
          "• Wash hands thoroughly with clean water and soap after any contact with rainwater.",
      },
    ],
    quiz: {
      starterKey: "starter:flood:quiz",
      title: "Flood Safety Assessment",
      description: "Check your ability to stay safe during heavy rain and urban or river flooding.",
      passingScore: 60,
      maxAttempts: 3,
      sourceReferences: [NDMA_SCHOOL_SAFETY],
    },
    questions: [
      {
        text: "On your way home from school, the street ahead is flooded with fast-moving muddy water. What should you do?",
        options: [
          "Hold hands with friends and wade across quickly",
          "Turn around, move to higher ground, and wait for safe guidance",
          "Ride a bicycle through the center of the road",
          "Walk close to electric poles to hold onto them",
        ],
        correctOptionIndex: 1,
        explanation: "NDMA flood safety advises never walking or driving through moving floodwater due to currents, open drains, and live wires.",
        marks: 2,
      },
      {
        text: "Why should you stay away from fallen wires and metal electric poles during waterlogging?",
        options: [
          "They block traffic",
          "Water conducts electricity and can cause fatal electric shock",
          "They attract lightning only in summer",
          "They make the water deeper",
        ],
        correctOptionIndex: 1,
        explanation: "Standing or flowing water near damaged electrical infrastructure can carry lethal current.",
        marks: 2,
      },
      {
        text: "Approximately how little fast-moving floodwater can knock a student off their feet?",
        options: [
          "About 15 cm (6 inches)",
          "Only water above chest height",
          "Only water over 2 meters deep",
          "Moving water cannot knock people down",
        ],
        correctOptionIndex: 0,
        explanation: "Even 15 cm (6 inches) of fast-flowing water exerts enough force to sweep a person off balance.",
        marks: 2,
      },
      {
        text: "What hidden road hazard does muddy floodwater commonly conceal in urban areas?",
        options: [
          "Open manholes, broken pavements, and sharp debris",
          "Smooth dry speed breakers",
          "Extra pedestrian crossings",
          "Safe shallow footpaths",
        ],
        correctOptionIndex: 0,
        explanation: "Murky floodwater hides uncovered drains, potholes, and sharp objects that cause severe injury.",
        marks: 2,
      },
      {
        text: "What should you do after any accidental contact with floodwater or rainwater on flooded streets?",
        options: [
          "Drink the rainwater if you are thirsty",
          "Wash hands thoroughly with clean water and soap",
          "Wipe hands on a wet uniform and eat lunch",
          "Ignore it until the next morning",
        ],
        correctOptionIndex: 1,
        explanation: "Floodwater often mixes with sewage and bacteria; washing with soap and clean water prevents waterborne illness.",
        marks: 2,
      },
    ],
    simulation: {
      starterKey: "starter:flood:simulation",
      title: "Monsoon Waterlogging at Dismissal",
      description: "Decide what to do when sudden heavy rain floods the school gate road.",
      maxRuns: 3,
      sourceReferences: [NDMA_SCHOOL_SAFETY],
      startScene: "gate-flood",
      scenes: [
        {
          key: "gate-flood",
          type: "decision",
          title: "Water Rising Outside the School Gate",
          text: "Heavy rain has flooded the road outside your school. Water is knee-deep near the drain and an electric pole hums nearby.",
          choices: [
            {
              text: "Return inside to the first-floor hall and inform a teacher",
              nextScene: "upper-floor",
              feedback: "Smart decision. Staying on higher ground inside school keeps you away from drains and live wires.",
              safetyRating: "safe",
              points: 10,
            },
            {
              text: "Wade through the flooded street to reach the bus stop",
              nextScene: "street-hazard",
              feedback: "Knee-deep floodwater hides open manholes and electrical hazards.",
              safetyRating: "unsafe",
              points: 0,
            },
          ],
        },
        {
          key: "street-hazard",
          type: "decision",
          title: "Strong Current Near the Drain",
          text: "The water pulls at your shoes and you notice a missing manhole cover just ahead.",
          choices: [
            {
              text: "Stop immediately and step back onto the raised school steps",
              nextScene: "upper-floor",
              feedback: "Turning back early prevented a serious fall.",
              safetyRating: "partial",
              points: 5,
            },
            {
              text: "Keep walking faster to cross before the water rises more",
              nextScene: "drain-fall",
              feedback: "Moving forward in murky, fast-flowing water risks sweeping you into an open drain.",
              safetyRating: "unsafe",
              points: 0,
            },
          ],
        },
        {
          key: "upper-floor",
          type: "ending",
          title: "Safe on the Upper Floor",
          text: "Teachers contact parents and coordinate safe pickup once water recedes and power lines are checked.",
          outcome: "safe",
          debrief: "Turn around, don't drown—always move to higher ground and wait for official clearance.",
        },
        {
          key: "drain-fall",
          type: "ending",
          title: "Swept Near Open Drain",
          text: "You slip near the hidden drain and need urgent help from bystanders.",
          outcome: "unsafe",
          debrief: "Never wade through floodwater where drains, currents, and electrical hazards cannot be seen.",
        },
      ],
    },
  },
  {
    hazard: "cyclone",
    module: {
      starterKey: "starter:cyclone:module",
      title: "Cyclone Readiness and Shelter Safety",
      description:
        "Learn how cyclone alerts work, how to secure classrooms and stay safe indoors, and why the calm 'eye' of a cyclone is not the end of the storm.",
      category: "cyclone",
      difficulty: "beginner",
      estimatedDuration: 20,
      learningObjectives: [
        "Follow IMD cyclone warnings and school closure advisories",
        "Stay away from windows and unfastened tin roofs during high winds",
        "Wait for official all-clear even if winds briefly become calm",
      ],
      sourceReferences: [
        NDMA_SCHOOL_SAFETY,
        {
          title: "National Disaster Management Guidelines: Management of Cyclones",
          organization: "NDMA, Government of India",
          url: "https://ndma.gov.in/Natural-Hazards/Cyclone",
          section: "Early Warning & Safe Shelters",
          year: 2008,
        },
      ],
    },
    lessons: [
      {
        title: "Before and During a Cyclone",
        description: "Securing rooms, staying indoors, and avoiding coastal surges.",
        contentType: "text",
        estimatedDuration: 10,
        content:
          "Cyclones bring destructive winds, heavy rain, and coastal storm surges:\n\n" +
          "1. Listen to official India Meteorological Department (IMD) bulletins and school notifications.\n" +
          "2. Close and latch doors and windows securely; move away from glass panes to an interior room.\n" +
          "3. Unplug non-essential electrical appliances and keep emergency torches and drinking water ready.\n" +
          "4. Never go outside during the calm 'eye' of the cyclone—violent winds return from the opposite direction.",
      },
      {
        title: "After the Cyclone Passes",
        description: "Checking for downed wires and contaminated water.",
        contentType: "text",
        estimatedDuration: 10,
        content:
          "Once authorities issue the official all-clear:\n\n" +
          "• Watch out for snapped electric cables, broken glass, and weakened trees or walls.\n" +
          "• Drink only boiled or safe bottled/chlorinated water.\n" +
          "• Stay out of flooded areas and report damaged school structures to teachers.",
      },
    ],
    quiz: {
      starterKey: "starter:cyclone:quiz",
      title: "Cyclone Safety Quiz",
      description: "Verify your understanding of cyclone shelter actions and post-storm hazards.",
      passingScore: 60,
      maxAttempts: 3,
      sourceReferences: [NDMA_SCHOOL_SAFETY],
    },
    questions: [
      {
        text: "During a severe cyclone, the wind suddenly stops and the sky looks calm for a few minutes. What does this mean?",
        options: [
          "The cyclone is completely over and it is safe to go out",
          "The eye of the cyclone may be passing; strong winds can resume suddenly",
          "It is safe to climb onto the roof to inspect damage",
          "Storm surge is no longer possible",
        ],
        correctOptionIndex: 1,
        explanation: "The eye of a cyclone is temporarily calm; the eyewall brings severe winds again from the opposite direction.",
        marks: 2,
      },
      {
        text: "Where is the safest place inside a sturdy school building during cyclonic winds?",
        options: [
          "Right beside large glass windows",
          "Under a loose tin shed in the courtyard",
          "In an interior room or corridor away from windows",
          "On the open terrace",
        ],
        correctOptionIndex: 2,
        explanation: "Interior rooms away from glass protect against flying debris and shattered windows.",
        marks: 2,
      },
      {
        text: "Which official agency issues cyclone warnings and weather bulletins in India?",
        options: [
          "India Meteorological Department (IMD)",
          "School Sports Federation",
          "National Highway Authority",
          "Local Market Association",
        ],
        correctOptionIndex: 0,
        explanation: "The IMD monitors tropical cyclones and issues official warnings and bulletins across India.",
        marks: 2,
      },
      {
        text: "Before a cyclone hits, what should be done with non-essential electrical appliances?",
        options: [
          "Leave them all switched on",
          "Unplug them to prevent short circuits and power surge damage",
          "Move them near open windows",
          "Cover them with wet cloths",
        ],
        correctOptionIndex: 1,
        explanation: "Unplugging non-essential appliances protects against electrical surges, sparks, and water damage.",
        marks: 2,
      },
      {
        text: "After authorities give the all-clear following a cyclone, which drinking water is safest?",
        options: [
          "Rainwater collected directly from rusted roofs",
          "Standing puddle water in the courtyard",
          "Boiled, bottled, or properly chlorinated water",
          "Any clear-looking floodwater",
        ],
        correctOptionIndex: 2,
        explanation: "Cyclones often contaminate water supplies; boiled, bottled, or chlorinated water prevents illness.",
        marks: 2,
      },
    ],
    simulation: {
      starterKey: "starter:cyclone:simulation",
      title: "Cyclone Eye-Wall Decision",
      description: "Respond safely when a cyclone hits while students are sheltering in a sturdy school hall.",
      maxRuns: 3,
      sourceReferences: [NDMA_SCHOOL_SAFETY],
      startScene: "wind-gusts",
      scenes: [
        {
          key: "wind-gusts",
          type: "decision",
          title: "Howling Winds Outside",
          text: "Strong gusts rattle the classroom windows and tree branches hit the glass.",
          choices: [
            {
              text: "Move with your class to the interior ground-floor corridor away from windows",
              nextScene: "calm-eye",
              feedback: "Good move. Staying away from glass reduces injury from flying debris.",
              safetyRating: "safe",
              points: 10,
            },
            {
              text: "Open a window to see how fast the wind is blowing",
              nextScene: "window-shatter",
              feedback: "Opening windows lets wind pressure and flying debris enter the room.",
              safetyRating: "unsafe",
              points: 0,
            },
          ],
        },
        {
          key: "window-shatter",
          type: "decision",
          title: "Debris Hits the Frame",
          text: "A branch cracks the glass. Wind rushes into the classroom.",
          choices: [
            {
              text: "Move immediately to the interior corridor and close the inner door",
              nextScene: "calm-eye",
              feedback: "Quickly relocating to an interior space limits further exposure.",
              safetyRating: "partial",
              points: 5,
            },
            {
              text: "Stay near the window to hold it shut",
              nextScene: "unsafe-shelter",
              feedback: "Holding damaged glass during cyclonic winds risks severe cuts.",
              safetyRating: "unsafe",
              points: 0,
            },
          ],
        },
        {
          key: "calm-eye",
          type: "decision",
          title: "Sudden Calm",
          text: "After an hour of roaring wind, everything suddenly goes quiet. Someone suggests going outside to check the playground.",
          choices: [
            {
              text: "Stay inside and wait for an official all-clear from authorities",
              nextScene: "safe-shelter",
              feedback: "Correct. You recognized the calm eye of the cyclone and stayed protected.",
              safetyRating: "safe",
              points: 10,
            },
            {
              text: "Walk out into the courtyard to look at fallen branches",
              nextScene: "unsafe-shelter",
              feedback: "Violent winds from the second half of the cyclone strike without warning.",
              safetyRating: "unsafe",
              points: 0,
            },
          ],
        },
        {
          key: "safe-shelter",
          type: "ending",
          title: "Protected Until All-Clear",
          text: "Minutes later, fierce winds return from the opposite direction, but your class is safely sheltered indoors.",
          outcome: "safe",
          debrief: "Stay in interior rooms away from glass and wait for official all-clear advisories before stepping outside.",
        },
        {
          key: "unsafe-shelter",
          type: "ending",
          title: "Exposed to Returning Winds",
          text: "Flying debris and sudden gusts force an emergency retreat.",
          outcome: "unsafe",
          debrief: "Never go outdoors during the calm eye of a cyclone or stand near damaged windows.",
        },
      ],
    },
  },
  {
    hazard: "fire",
    module: {
      starterKey: "starter:fire:module",
      title: "School Fire Prevention and Evacuation",
      description:
        "Learn fire prevention basics, how to raise the alarm, crawl low under smoke, and follow Stop, Drop, and Roll.",
      category: "fire",
      difficulty: "beginner",
      estimatedDuration: 25,
      learningObjectives: [
        "Raise the alarm and evacuate immediately without collecting belongings",
        "Stay low beneath smoke and test closed doors before opening",
        "Perform Stop, Drop, and Roll if clothing catches fire",
      ],
      sourceReferences: [
        NDMA_SCHOOL_SAFETY,
        {
          title: "National Building Code of India – Part 4: Fire and Life Safety",
          organization: "Bureau of Indian Standards (BIS)",
          url: "https://www.bis.gov.in/",
          section: "Educational Occupancies & Evacuation",
          year: 2016,
        },
      ],
    },
    lessons: [
      {
        title: "Raising the Alarm and Safe Escape",
        description: "Immediate steps when smoke or fire is spotted.",
        contentType: "text",
        estimatedDuration: 15,
        content:
          "Fire and smoke spread rapidly in enclosed corridors:\n\n" +
          "1. Alert a teacher or activate the nearest fire alarm immediately.\n" +
          "2. Evacuate at once using the nearest clear staircase—never use lifts.\n" +
          "3. If there is smoke, get down low and crawl where the air is clearer and cooler.\n" +
          "4. Before opening a closed door, feel it with the back of your hand. If it is hot, do not open it—use another exit.\n" +
          "5. Never go back inside a burning building for bags or books.",
      },
      {
        title: "Stop, Drop, and Roll",
        description: "What to do if clothes catch fire.",
        contentType: "text",
        estimatedDuration: 10,
        content:
          "If your clothes ever catch fire:\n\n" +
          "• STOP: Do not run—running feeds oxygen to the flames.\n" +
          "• DROP: Drop immediately to the ground.\n" +
          "• ROLL: Cover your face with your hands and roll over and over to smother the flames.",
      },
    ],
    quiz: {
      starterKey: "starter:fire:quiz",
      title: "Fire Safety Essentials",
      description: "Test your knowledge of smoke escape, door checks, and Stop, Drop, and Roll.",
      passingScore: 60,
      maxAttempts: 3,
      sourceReferences: [NDMA_SCHOOL_SAFETY],
    },
    questions: [
      {
        text: "You must pass through a smoky corridor to reach the emergency stairs. How should you move?",
        options: [
          "Stand tall and run as fast as possible",
          "Crawl low beneath the smoke where cleaner air remains",
          "Wait inside a storage cupboard",
          "Use the lift to skip the corridor",
        ],
        correctOptionIndex: 1,
        explanation: "Heat and toxic smoke rise; crawling low helps you breathe cleaner air and see exit signs.",
        marks: 2,
      },
      {
        text: "What should you do if a closed door feels hot to the back of your hand during a fire?",
        options: [
          "Throw it open quickly",
          "Do not open it; use an alternate exit route",
          "Pour drinking water on the handle and open it",
          "Stand directly in front of it",
        ],
        correctOptionIndex: 1,
        explanation: "A hot door indicates fire on the other side; opening it can draw flames and smoke into your space.",
        marks: 2,
      },
      {
        text: "What should you do immediately if your clothes catch fire?",
        options: [
          "Run outside as fast as you can",
          "Stop, drop to the ground, cover your face, and roll to smother the flames",
          "Wave your arms in the air",
          "Jump into the lift",
        ],
        correctOptionIndex: 1,
        explanation: "Running feeds oxygen to flames; Stop, Drop, and Roll smothers the fire safely.",
        marks: 2,
      },
      {
        text: "Why should you never go back inside a burning school building for your backpack or books?",
        options: [
          "Bags are too heavy to carry down stairs",
          "Smoke and fire spread rapidly, putting your life in immediate danger",
          "Teachers will buy new books the same afternoon",
          "The alarm only lasts 30 seconds",
        ],
        correctOptionIndex: 1,
        explanation: "Belongings can be replaced, whereas re-entering a fire exposes you to toxic smoke and collapse.",
        marks: 2,
      },
      {
        text: "Which exit method must you always avoid during a school fire evacuation?",
        options: [
          "Using the nearest clear staircase",
          "Following the teacher to the open assembly ground",
          "Using the elevator/lift",
          "Walking calmly in single file",
        ],
        correctOptionIndex: 2,
        explanation: "Lifts can fail, trap occupants, or open directly onto a floor filled with fire and smoke.",
        marks: 2,
      },
    ],
    simulation: {
      starterKey: "starter:fire:simulation",
      title: "Corridor Smoke Escape",
      description: "Navigate a school fire alarm with smoke in the hallway.",
      maxRuns: 3,
      sourceReferences: [NDMA_SCHOOL_SAFETY],
      startScene: "smoke-hall",
      scenes: [
        {
          key: "smoke-hall",
          type: "decision",
          title: "Smoke in the Corridor",
          text: "The fire alarm sounds and light smoke drifts near the ceiling outside the lab.",
          choices: [
            {
              text: "Crawl low toward the nearest emergency staircase",
              nextScene: "closed-door",
              feedback: "Staying low keeps you below the hottest smoke.",
              safetyRating: "safe",
              points: 10,
            },
            {
              text: "Run back into the classroom for your backpack",
              nextScene: "bag-delay",
              feedback: "Going back wastes critical seconds as smoke thickens.",
              safetyRating: "unsafe",
              points: 0,
            },
          ],
        },
        {
          key: "bag-delay",
          type: "decision",
          title: "Thickening Smoke",
          text: "Smoke is now much thicker in the doorway.",
          choices: [
            {
              text: "Leave the bag, drop low, and head to the stairwell",
              nextScene: "closed-door",
              feedback: "Abandoning belongings lets you still escape.",
              safetyRating: "partial",
              points: 4,
            },
            {
              text: "Use the lift at the end of the hall",
              nextScene: "unsafe-fire",
              feedback: "Lifts can open onto a fire floor or lose power.",
              safetyRating: "unsafe",
              points: 0,
            },
          ],
        },
        {
          key: "closed-door",
          type: "decision",
          title: "Checking the Stairwell Door",
          text: "You reach the stairwell door. What do you do before pushing it open?",
          choices: [
            {
              text: "Touch it lightly with the back of your hand; it's cool, so exit calmly to the assembly point",
              nextScene: "safe-fire",
              feedback: "Checking the door first prevents walking into flames.",
              safetyRating: "safe",
              points: 10,
            },
            {
              text: "Pull the door wide open without checking",
              nextScene: "partial-fire",
              feedback: "Always check a closed door for heat before opening it.",
              safetyRating: "partial",
              points: 4,
            },
          ],
        },
        {
          key: "safe-fire",
          type: "ending",
          title: "Safely Outside",
          text: "You exit down the clear stairwell and join your class at the assembly ground.",
          outcome: "safe",
          debrief: "Crawl low under smoke, check closed doors for heat, never use lifts, and leave belongings behind.",
        },
        {
          key: "partial-fire",
          type: "ending",
          title: "Out With Caution",
          text: "The stairwell was clear, though checking the door first is essential in real fires.",
          outcome: "partial",
          debrief: "Always test closed doors with the back of your hand before opening during a fire.",
        },
        {
          key: "unsafe-fire",
          type: "ending",
          title: "Trapped Near Smoke",
          text: "The lift stalls as smoke fills the lobby, requiring emergency rescue.",
          outcome: "unsafe",
          debrief: "Never use lifts during a fire and never delay evacuation to collect bags.",
        },
      ],
    },
  },
  {
    hazard: "heatwave",
    module: {
      starterKey: "starter:heatwave:module",
      title: "Heatwave Safety and Hydration",
      description:
        "Learn how to prevent heat exhaustion and heat stroke during extreme summer temperatures in Indian schools.",
      category: "heatwave",
      difficulty: "beginner",
      estimatedDuration: 20,
      learningObjectives: [
        "Recognize early signs of heat exhaustion versus heat stroke",
        "Stay hydrated with water and ORS and avoid peak afternoon sun",
        "Respond quickly if a classmate feels dizzy or overheated",
      ],
      sourceReferences: [
        NDMA_SCHOOL_SAFETY,
        {
          title: "National Guidelines for Preparation of Action Plan – Prevention and Management of Heat Wave",
          organization: "NDMA, Government of India",
          url: "https://ndma.gov.in/Natural-Hazards/Heat-Wave",
          section: "Do's and Don'ts for Schools & Children",
          year: 2019,
        },
      ],
    },
    lessons: [
      {
        title: "Preventing Heat Illness at School",
        description: "Hydration, clothing, and scheduling outdoor play.",
        contentType: "text",
        estimatedDuration: 10,
        content:
          "During summer heatwaves in India, temperatures can cross 42–45°C:\n\n" +
          "1. Drink water regularly—even when not thirsty—and carry a water bottle to school.\n" +
          "2. Use Oral Rehydration Solution (ORS), lemon water, or buttermilk to replace lost salts.\n" +
          "3. Wear light-colored, loose cotton clothes and cover your head with a cap or cloth outdoors.\n" +
          "4. Avoid strenuous outdoor sports between 12:00 PM and 3:00 PM when heat peaks.",
      },
      {
        title: "Recognizing and Responding to Heat Stress",
        description: "Helping a classmate with dizziness, cramps, or heat stroke.",
        contentType: "text",
        estimatedDuration: 10,
        content:
          "Know the warning signs:\n\n" +
          "• Heat exhaustion: Heavy sweating, weakness, dizziness, headache, or nausea.\n" +
          "• Heat stroke (medical emergency): Very high body temperature, confusion, hot/dry or flushed skin, or fainting.\n\n" +
          "First aid:\n" +
          "• Move the person immediately to a shaded or cool, ventilated room.\n" +
          "• Loosen tight clothing, apply cool wet cloths to the neck, armpits, and forehead, and alert a teacher/nurse immediately.\n" +
          "• Give small sips of water or ORS only if the person is fully alert and not vomiting.",
      },
    ],
    quiz: {
      starterKey: "starter:heatwave:quiz",
      title: "Heatwave Preparedness Quiz",
      description: "Check what you know about hydration, peak heat hours, and heat-illness first aid.",
      passingScore: 60,
      maxAttempts: 3,
      sourceReferences: [NDMA_SCHOOL_SAFETY],
    },
    questions: [
      {
        text: "A classmate feels dizzy and weak after standing in the afternoon sun. What should you do first?",
        options: [
          "Tell them to keep running until they sweat it out",
          "Move them to shade/a cool room, alert a teacher, and help cool them down",
          "Give them an ice-cold carbonated soda",
          "Leave them alone in the playground",
        ],
        correctOptionIndex: 1,
        explanation: "Moving to shade, cooling the body, and alerting staff immediately prevents progression to heat stroke.",
        marks: 2,
      },
      {
        text: "Which drink best helps replace both water and salts during a heatwave?",
        options: [
          "Oral Rehydration Solution (ORS) or plain water with lemon/salt",
          "Sugary caffeinated energy drinks",
          "Very salty fried snacks without water",
          "Skipping fluids until evening",
        ],
        correctOptionIndex: 0,
        explanation: "NDMA recommends water, ORS, and traditional rehydrating drinks like nimbu-pani or lassi over sugary/caffeinated beverages.",
        marks: 2,
      },
      {
        text: "During which hours should strenuous outdoor school sports generally be avoided during a heatwave?",
        options: [
          "6:00 AM to 8:00 AM",
          "12:00 PM to 3:00 PM",
          "5:30 PM to 7:00 PM",
          "8:00 PM to 9:00 PM",
        ],
        correctOptionIndex: 1,
        explanation: "Heat typically peaks between 12:00 PM and 3:00 PM, increasing the risk of heat exhaustion and heat stroke.",
        marks: 2,
      },
      {
        text: "What type of clothing is recommended when stepping outdoors during extreme summer heat?",
        options: [
          "Dark, tight synthetic clothing",
          "Light-colored, loose cotton clothing with a cap or head covering",
          "Heavy woolen layers to trap sweat",
          "Black waterproof raincoats",
        ],
        correctOptionIndex: 1,
        explanation: "Light-colored, loose cotton clothing reflects sunlight and allows sweat to evaporate, helping cool the body.",
        marks: 2,
      },
      {
        text: "When is it safe to give small sips of water or ORS to someone showing signs of heat stress?",
        options: [
          "Even if they have fainted and are unconscious",
          "Only if they are fully alert and not vomiting",
          "Only after forcing them to walk a kilometer",
          "Never give fluids during heat stress",
        ],
        correctOptionIndex: 1,
        explanation: "Giving fluids to an unconscious or vomiting person risks choking; wait until they are fully alert.",
        marks: 2,
      },
    ],
    simulation: {
      starterKey: "starter:heatwave:simulation",
      title: "Afternoon Playground Heat Alert",
      description: "Respond when a heatwave alert coincides with afternoon outdoor activities.",
      maxRuns: 3,
      sourceReferences: [NDMA_SCHOOL_SAFETY],
      startScene: "sunny-field",
      scenes: [
        {
          key: "sunny-field",
          type: "decision",
          title: "Mid-Afternoon Heat",
          text: "At 1:30 PM on a 43°C day, your friend looks flushed, complains of a headache, and says they feel dizzy on the field.",
          choices: [
            {
              text: "Walk them into the shaded classroom immediately and call the teacher",
              nextScene: "cool-down",
              feedback: "Getting out of direct sun quickly is the critical first step.",
              safetyRating: "safe",
              points: 10,
            },
            {
              text: "Tell them to sit on the sunny bleachers for five more minutes",
              nextScene: "worsening-heat",
              feedback: "Remaining in direct afternoon heat can rapidly worsen heat exhaustion.",
              safetyRating: "unsafe",
              points: 0,
            },
          ],
        },
        {
          key: "worsening-heat",
          type: "decision",
          title: "Symptoms Worsen",
          text: "Your friend becomes more unsteady and nauseous in the sun.",
          choices: [
            {
              text: "Help them into the cool medical room and notify the school nurse/teacher",
              nextScene: "cool-down",
              feedback: "Moving indoors and getting adult medical help prevents heat stroke.",
              safetyRating: "partial",
              points: 5,
            },
            {
              text: "Splash a little water on their face and continue the match",
              nextScene: "unsafe-heat",
              feedback: "Continuing exertion during heat exhaustion risks life-threatening heat stroke.",
              safetyRating: "unsafe",
              points: 0,
            },
          ],
        },
        {
          key: "cool-down",
          type: "ending",
          title: "Cooled and Recovering",
          text: "The teacher applies cool wet cloths, provides ORS sips once alert, and contacts parents.",
          outcome: "safe",
          debrief: "Avoid peak sun (12–3 PM), stay hydrated with water/ORS, and move anyone with heat symptoms to shade immediately.",
        },
        {
          key: "unsafe-heat",
          type: "ending",
          title: "Heat Stroke Emergency",
          text: "Your friend collapses on the field and requires urgent medical transport.",
          outcome: "unsafe",
          debrief: "Never ignore dizziness or headache in extreme heat—stop activity, move to shade, and get adult help.",
        },
      ],
    },
  },
];