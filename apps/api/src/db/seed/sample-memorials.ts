/**
 * Fictional memorials for local development and demos. Every person, family
 * and story here is invented; the seed marks them as samples and the website
 * shows a "sample memorial" banner on each. Never load them in production.
 */

type PlaceRef = [name: string, countryCode: string];

export interface SampleMemorial {
  fullName: string;
  nameTamil: string;
  gender: 'female' | 'male';
  birthDate: string;
  birthPlace: PlaceRef;
  deathDate: string;
  deathTime?: string;
  deathPlace: PlaceRef;
  restingPlace?: PlaceRef;
  restingPlaceNote?: string;
  ritesPlace?: PlaceRef;
  kulaDeivam?: string;
  calendar?: 'gregorian';
  bio: string;
  obituary?: string;
  events: { kind: 'lived' | 'studied' | 'worked' | 'married' | 'migrated' | 'other'; title: string; place: PlaceRef; year: number; story?: string }[];
  notices?: { kind: 'funeral' | 'remembrance' | 'thank_you'; title: string; body: string; eventAt?: string; venue?: string }[];
  messages: { authorName: string; relationship?: string; body: string; kind?: 'message' | 'flower' }[];
  lamps: number;
  causeOfDeath?: { category: 'heart_disease' | 'cancer' | 'natural_old_age'; visibility: 'private' | 'family' };
}

export const SAMPLE_MEMORIALS: SampleMemorial[] = [
  {
    fullName: 'Kanagaratnam Sivapalan',
    nameTamil: 'கனகரத்தினம் சிவபாலன்',
    gender: 'male',
    birthDate: '1938-04-12',
    birthPlace: ['Valvettithurai', 'LK'],
    deathDate: '2021-03-14',
    deathTime: '08:40',
    deathPlace: ['Toronto', 'CA'],
    restingPlace: ['Keerimalai', 'LK'],
    restingPlaceNote: 'His ashes were taken home to the sea at Keerimalai in 2022.',
    ritesPlace: ['Toronto', 'CA'],
    kulaDeivam: 'Murugan',
    bio:
      'Appa taught mathematics for thirty years, first in Point Pedro and then in Jaffna, and many of his students still call him Sir when they write to us.\n\n' +
      'In 1987 he and Amma left for Toronto with two suitcases and a box of books. He spent his Canadian winters writing letters home, growing chillies on the balcony and teaching his grandchildren to count in Tamil.\n\n' +
      'He loved the sea at Valvettithurai, cricket on the radio and a strong cup of plain tea.',
    obituary:
      'Kanagaratnam Sivapalan of Valvettithurai and Toronto passed away peacefully on 14 March 2021, with his family around him. Beloved husband of Saraswathy, loving father of Meena, Kannan and Vasuki, and grandfather of five.',
    events: [
      { kind: 'studied', title: 'Studied mathematics in Jaffna', place: ['Jaffna', 'LK'], year: 1956 },
      { kind: 'worked', title: 'Mathematics teacher in Point Pedro', place: ['Point Pedro', 'LK'], year: 1961 },
      { kind: 'married', title: 'Married Saraswathy', place: ['Valvettithurai', 'LK'], year: 1964 },
      { kind: 'migrated', title: 'Moved to Toronto with the family', place: ['Toronto', 'CA'], year: 1987, story: 'Two suitcases and a box of books.' },
    ],
    messages: [
      { authorName: 'Saraswathy and the children', relationship: 'Family', body: 'Every evening we still light the lamp at seven, the time you came home from school.' },
      { authorName: 'Tharshan K.', relationship: 'Former student', body: 'You made algebra feel like a story. I became an engineer because of you, Sir.' },
      { authorName: 'Malar', relationship: 'Niece', body: 'என்றும் உங்கள் நினைவுகளுடன்.' },
      { authorName: 'Ravi and Uma', relationship: 'Neighbours in Toronto', body: '', kind: 'flower' },
    ],
    lamps: 23,
  },
  {
    fullName: 'Thangamma Rasiah',
    nameTamil: 'தங்கம்மா இராசையா',
    gender: 'female',
    birthDate: '1931',
    birthPlace: ['Point Pedro', 'LK'],
    deathDate: '2019-09-25',
    deathTime: '14:30',
    deathPlace: ['Jaffna', 'LK'],
    ritesPlace: ['Jaffna', 'LK'],
    kulaDeivam: 'Amman',
    bio:
      'Aachi ran a busy house in Jaffna for sixty years. She married at nineteen, raised seven children through good years and very hard ones, and never let a visitor leave without eating.\n\n' +
      'Her murukku were famous in the lane, and so were her stories about Point Pedro in the 1940s. In her last years she spent every morning at the temple and every afternoon on the phone to grandchildren in London, Toronto and Paris.',
    events: [{ kind: 'married', title: 'Married Rasiah and moved to Jaffna', place: ['Jaffna', 'LK'], year: 1950 }],
    messages: [
      { authorName: 'Nila', relationship: 'Granddaughter, London', body: 'Aachi, I still make your murukku every Deepavali. They are never as good as yours.' },
      { authorName: 'Ravi', relationship: 'Grandson, Paris', body: 'ஆத்மா சாந்தியடைய பிரார்த்திக்கிறோம்.' },
      { authorName: 'The family in Toronto', body: '', kind: 'flower' },
    ],
    lamps: 41,
  },
  {
    fullName: 'Velupillai Arumugam',
    nameTamil: 'வேலுப்பிள்ளை ஆறுமுகம்',
    gender: 'male',
    birthDate: '1925',
    birthPlace: ['Karainagar', 'LK'],
    deathDate: '1998-07-02',
    deathPlace: ['Colombo', 'LK'],
    bio:
      'Thatha worked on the railways for thirty-four years and could name every station between Colombo Fort and Kankesanthurai.\n\n' +
      'He sent money home to Karainagar every month, came back for every temple festival, and retired to a small house in Wellawatte with a mango tree he was very proud of.',
    events: [{ kind: 'worked', title: 'Joined the railways in Colombo', place: ['Colombo', 'LK'], year: 1946 }],
    messages: [{ authorName: 'The Arumugam family', body: 'Twenty-eight years on and we still miss you, Thatha.' }],
    lamps: 9,
  },
  {
    fullName: 'Parameswari Nadarajah',
    nameTamil: 'பரமேஸ்வரி நடராஜா',
    gender: 'female',
    birthDate: '1945-11-03',
    birthPlace: ['Chavakachcheri', 'LK'],
    deathDate: '2023-01-18',
    deathTime: '06:15',
    deathPlace: ['Harrow', 'GB'],
    restingPlace: ['London', 'GB'],
    ritesPlace: ['London', 'GB'],
    bio:
      'Amma was a nurse for most of her life, in Jaffna and later in London, and she nursed everyone around her whether they asked or not.\n\n' +
      'She came to London in 1990 to be near her son, learned to drive at fifty, and never missed a Friday at the temple. She kept a garden of curry leaves and jasmine against every English winter.',
    events: [
      { kind: 'worked', title: 'Trained as a nurse in Jaffna', place: ['Jaffna', 'LK'], year: 1966 },
      { kind: 'migrated', title: 'Joined her son in London', place: ['London', 'GB'], year: 1990 },
      { kind: 'lived', title: 'Made a home in Harrow', place: ['Harrow', 'GB'], year: 1993 },
    ],
    messages: [
      { authorName: 'Kumaran', relationship: 'Son', body: 'Amma, the jasmine flowered again this summer.' },
      { authorName: 'Dr. Leela S.', relationship: 'Colleague from Jaffna', body: 'The kindest nurse on the ward, and the bravest.' },
    ],
    lamps: 17,
  },
  {
    fullName: 'Sinnathamby Kandasamy',
    nameTamil: 'சின்னத்தம்பி கந்தசாமி',
    gender: 'male',
    birthDate: '1950',
    birthPlace: ['Batticaloa', 'LK'],
    deathDate: '2020-05-02',
    deathPlace: ['Paris', 'FR'],
    bio:
      'Kandasamy Anna kept a small grocery in Paris for thirty years, and for many newly arrived families it was the first place that felt like home: rice, curry powder, news from Batticaloa and help with forms.\n\n' +
      'He died during the first lockdown of 2020, when few could gather, so this page is where his friends finally can.',
    events: [
      { kind: 'migrated', title: 'Moved to Paris', place: ['Paris', 'FR'], year: 1985 },
      { kind: 'worked', title: 'Opened his grocery near La Chapelle', place: ['Paris', 'FR'], year: 1989 },
    ],
    messages: [
      { authorName: 'The Rajan family', relationship: 'Customers and friends', body: 'Merci pour tout, Anna. Your shop was our first home in France.' },
      { authorName: 'Selvi', relationship: 'Daughter', body: 'We could not hold your hand at the end. We hold your memory every day.' },
    ],
    lamps: 31,
    causeOfDeath: { category: 'heart_disease', visibility: 'private' },
  },
  {
    fullName: 'Mahalakshmi Subramaniam',
    nameTamil: 'மகாலட்சுமி சுப்பிரமணியம்',
    gender: 'female',
    birthDate: '1940-08-21',
    birthPlace: ['Thanjavur', 'IN'],
    deathDate: '2022-11-05',
    deathTime: '19:20',
    deathPlace: ['Chennai', 'IN'],
    bio:
      'Paati sang Carnatic songs while she cooked and taught three generations of girls in the street to draw kolam.\n\n' +
      'She was born in Thanjavur, near the great temple, and kept its festival calendar in her head until the very end.',
    events: [
      { kind: 'married', title: 'Married in Thanjavur', place: ['Thanjavur', 'IN'], year: 1959 },
      { kind: 'lived', title: 'Moved to Chennai', place: ['Chennai', 'IN'], year: 1972 },
    ],
    messages: [{ authorName: 'Her granddaughters', body: 'We draw your kolam every Margazhi morning, Paati.' }],
    lamps: 12,
  },
  {
    fullName: 'Muthiah Ramasamy',
    nameTamil: 'முத்தையா இராமசாமி',
    gender: 'male',
    birthDate: '1935',
    birthPlace: ['Madurai', 'IN'],
    deathDate: '2015-02-11',
    deathPlace: ['Kuala Lumpur', 'MY'],
    bio:
      'Muthiah left Madurai at twenty-three for a job on a rubber estate in Malaya and never stopped planning to go back.\n\n' +
      'He became a clerk, then an estate manager, then the man everyone in Brickfields called for advice.',
    events: [{ kind: 'migrated', title: 'Sailed to Malaya', place: ['Kuala Lumpur', 'MY'], year: 1958 }],
    messages: [{ authorName: 'Devi', relationship: 'Daughter', body: 'Appa, we finally took your ashes to Madurai, as you always wanted.' }],
    lamps: 8,
  },
  {
    fullName: 'Selvanayagam Thurairajah',
    nameTamil: 'செல்வநாயகம் துரைராஜா',
    gender: 'male',
    birthDate: '1948-02-14',
    birthPlace: ['Tellippalai', 'LK'],
    deathDate: '2024-06-30',
    deathPlace: ['Zürich', 'CH'],
    ritesPlace: ['Zürich', 'CH'],
    bio:
      'Selvam cooked in Swiss hotel kitchens for thirty years and cooked for every Tamil wedding in Zürich for free.\n\n' +
      'He learned German from his colleagues and Swiss German from his grandchildren, and never quite forgave the Swiss for their winters.',
    events: [
      { kind: 'migrated', title: 'Arrived in Switzerland', place: ['Zürich', 'CH'], year: 1983 },
      { kind: 'worked', title: 'Head cook in a hotel kitchen', place: ['Zürich', 'CH'], year: 1991 },
    ],
    messages: [{ authorName: 'Anandi', relationship: 'Granddaughter', body: 'Thatha, nobody makes kothu like you did.' }],
    lamps: 15,
  },
  {
    fullName: 'Yogeswaran Ponnudurai',
    nameTamil: 'யோகேஸ்வரன் பொன்னுத்துரை',
    gender: 'male',
    birthDate: '1960-09-09',
    birthPlace: ['Kopay', 'LK'],
    deathDate: '2018-12-04',
    deathPlace: ['Oslo', 'NO'],
    bio:
      'Yogan came to Norway in 1986 and worked nights at a fish plant while he studied.\n\n' +
      'He became a bus driver in Oslo, coached the Tamil school football team for twenty years, and could get a smile out of anyone.',
    events: [{ kind: 'migrated', title: 'Came to Norway', place: ['Oslo', 'NO'], year: 1986 }],
    messages: [{ authorName: 'The under-12s, 2009', relationship: 'His football team', body: 'Still the best coach we ever had.' }],
    lamps: 22,
  },
  {
    fullName: 'Kamala Sundaralingam',
    nameTamil: 'கமலா சுந்தரலிங்கம்',
    gender: 'female',
    birthDate: '1952-05-27',
    birthPlace: ['Trincomalee', 'LK'],
    deathDate: '2021-10-10',
    deathPlace: ['Sydney', 'AU'],
    bio:
      'Kamala taught Bharatanatyam in Trincomalee and then in Sydney, where more than two hundred students had their arangetram under her.\n\n' +
      'She believed every child could dance, and she proved it.',
    events: [
      { kind: 'worked', title: 'Opened her dance school in Trincomalee', place: ['Trincomalee', 'LK'], year: 1976 },
      { kind: 'migrated', title: 'Moved to Sydney', place: ['Sydney', 'AU'], year: 1995 },
    ],
    messages: [
      { authorName: 'Priya', relationship: 'Student', body: 'You taught me that the stage is a temple. Thank you, Teacher.' },
      { authorName: 'Her students, 1996 to 2021', body: '', kind: 'flower' },
    ],
    lamps: 36,
  },
  {
    fullName: 'Annammah Joseph',
    nameTamil: 'அன்னம்மா யோசேப்பு',
    gender: 'female',
    birthDate: '1939',
    birthPlace: ['Mannar', 'LK'],
    deathDate: '2017-08-15',
    deathPlace: ['Mannar', 'LK'],
    calendar: 'gregorian',
    bio:
      'Annammah taught in Mannar for forty years. She walked to Madhu for the August feast every year she could, and in her last year her grandsons carried her there.\n\n' +
      'She died on the feast day itself.',
    events: [{ kind: 'worked', title: 'Teacher in Mannar', place: ['Mannar', 'LK'], year: 1960 }],
    messages: [{ authorName: 'Her grandsons', body: 'We walk to Madhu for you every August, Ammamma.' }],
    lamps: 14,
  },
  {
    fullName: 'Murugesu Kathirgamanathan',
    nameTamil: 'முருகேசு கதிர்காமநாதன்',
    gender: 'male',
    birthDate: '1944',
    birthPlace: ['Nallur', 'LK'],
    deathDate: '2016-01-22',
    deathPlace: ['Montréal', 'CA'],
    bio:
      'Kathir Appa was a Tamil scholar and a fine reader of the Thirukkural.\n\n' +
      'In Montréal he started a Saturday Tamil class in his basement, and it grew into a school.',
    events: [{ kind: 'migrated', title: 'Moved to Montréal', place: ['Montréal', 'CA'], year: 1990 }],
    messages: [{ authorName: 'His Saturday students', body: 'கற்றது கைமண் அளவு. Thank you for teaching us.' }],
    lamps: 19,
  },
  {
    fullName: 'Saraswathy Krishnan',
    nameTamil: 'சரஸ்வதி கிருஷ்ணன்',
    gender: 'female',
    birthDate: '1958',
    birthPlace: ['Singapore', 'SG'],
    deathDate: '2020-03-28',
    deathPlace: ['Singapore', 'SG'],
    bio: 'Saras ran the flower stall outside the temple for thirty years, making garlands for weddings, funerals and every festival in between.',
    events: [],
    messages: [{ authorName: 'Kavitha', relationship: 'Daughter', body: 'Amma, the jasmine garland at my wedding was the last one you made.' }],
    lamps: 11,
  },
  {
    fullName: 'Ganesh Venkatesan',
    nameTamil: 'கணேஷ் வெங்கடேசன்',
    gender: 'male',
    birthDate: '1962',
    birthPlace: ['Coimbatore', 'IN'],
    deathDate: '2023-07-19',
    deathPlace: ['Edison', 'US'],
    restingPlace: ['Rameswaram', 'IN'],
    restingPlaceNote: 'His ashes were immersed at Rameswaram in August 2023.',
    ritesPlace: ['Edison', 'US'],
    bio:
      'Ganesh wrote software for banks by day and Tamil crossword puzzles by night.\n\n' +
      'He moved to New Jersey in 1995, started a youth programme at the community temple, and ran his first marathon at fifty-five.',
    events: [
      { kind: 'studied', title: 'Studied engineering in Bengaluru', place: ['Bengaluru', 'IN'], year: 1980 },
      { kind: 'migrated', title: 'Moved to New Jersey', place: ['Edison', 'US'], year: 1995 },
    ],
    messages: [{ authorName: 'Arjun', relationship: 'Son', body: 'Appa, I finished the marathon this year. Your time is still better.' }],
    lamps: 27,
  },
  {
    fullName: 'Rajeswari Muthukumar',
    nameTamil: 'ராஜேஸ்வரி முத்துக்குமார்',
    gender: 'female',
    birthDate: '1936',
    birthPlace: ['Nagercoil', 'IN'],
    deathDate: '2012-04-01',
    deathPlace: ['Nagercoil', 'IN'],
    bio: 'Rajeswari Amma ran a tailoring shop in Nagercoil and sewed the school uniforms of half the town.',
    events: [],
    messages: [{ authorName: 'Her grandchildren', body: 'We still have the quilts you sewed for each of us.' }],
    lamps: 6,
  },
  {
    fullName: 'Thirunavukkarasu Shanmugam',
    nameTamil: 'திருநாவுக்கரசு சண்முகம்',
    gender: 'male',
    birthDate: '1942',
    birthPlace: ['Jaffna', 'LK'],
    deathDate: '2019-02-08',
    deathPlace: ['Essen', 'DE'],
    bio: 'Arasu worked at a steel works in the Ruhr for twenty-five years, and at weekends he was the voice of the local Tamil radio hour.',
    events: [{ kind: 'migrated', title: 'Came to Germany', place: ['Essen', 'DE'], year: 1984 }],
    messages: [{ authorName: 'Listeners of the Sunday programme', body: 'Sundays are quiet without your voice, Arasu Anna.' }],
    lamps: 13,
  },
  {
    fullName: 'Logeswary Thavarajah',
    nameTamil: 'லோகேஸ்வரி தவராஜா',
    gender: 'female',
    birthDate: '1970',
    birthPlace: ['Kilinochchi', 'LK'],
    deathDate: '2024-12-03',
    deathPlace: ['Markham', 'CA'],
    ritesPlace: ['Markham', 'CA'],
    bio:
      'Loges was the heart of her family and of her street in Markham: the first to bring food when someone was ill, and the last to leave a party.\n\n' +
      'She ran a home daycare for twenty years, and the children she cared for came to say goodbye.',
    obituary:
      'Logeswary Thavarajah of Kilinochchi and Markham passed away on 3 December 2024. Beloved wife of Thavarajah, loving mother of Abi and Sanjay, and sister to many.',
    events: [{ kind: 'migrated', title: 'Moved to Canada', place: ['Markham', 'CA'], year: 2000 }],
    notices: [
      {
        kind: 'funeral',
        title: 'Viewing and funeral rites',
        body: 'Family and friends are welcome at the viewing and funeral rites. The cremation will follow for the family.',
        eventAt: '2024-12-07T10:00:00-05:00',
        venue: 'The family home, Markham',
      },
    ],
    messages: [
      { authorName: 'Abi', relationship: 'Daughter', body: 'Amma, your kitchen is still the warmest room in the house.' },
      { authorName: 'The Patel family', relationship: 'Neighbours', body: 'She looked after our boys for five years. We miss her every day.' },
    ],
    lamps: 44,
  },
  {
    fullName: 'Ponnambalam Arulampalam',
    nameTamil: 'பொன்னம்பலம் அருளம்பலம்',
    gender: 'male',
    birthDate: '1941-06-02',
    birthPlace: ['Point Pedro', 'LK'],
    deathDate: '2026-09-30',
    deathTime: '21:45',
    deathPlace: ['London', 'GB'],
    ritesPlace: ['London', 'GB'],
    bio:
      'Arul came to London in 1979 to study accountancy and stayed for forty-seven years.\n\n' +
      'He kept the books for half the Tamil shops in Tooting, for free if they were struggling, and he never missed an Arsenal match on the radio.',
    obituary:
      'Ponnambalam Arulampalam of Point Pedro and London passed away on 30 September 2026. Beloved husband of the late Rajeswary, loving father of Niranjan and Kalai, and grandfather of four.',
    events: [
      { kind: 'migrated', title: 'Came to London to study accountancy', place: ['London', 'GB'], year: 1979 },
      { kind: 'worked', title: 'Opened his accountancy office in Tooting', place: ['Tooting', 'GB'], year: 1988 },
    ],
    notices: [
      {
        kind: 'funeral',
        title: 'Funeral',
        body: 'The funeral took place on Sunday 4 October. Thank you to everyone who came, called and cooked.',
        eventAt: '2026-10-04T11:00:00+01:00',
        venue: 'South London',
      },
      {
        kind: 'remembrance',
        title: 'Anthiyeddi: thirty-first day remembrance',
        body: 'The family will hold the thirty-first day rites and a lunch in his memory. All are welcome.',
        eventAt: '2026-10-30T10:00:00+00:00',
        venue: 'The family home, Tooting',
      },
    ],
    messages: [
      { authorName: 'Siva', relationship: 'Shopkeeper, Tooting', body: 'He did my accounts for twenty years and never sent a bill in a bad month.' },
      { authorName: 'Kalai', relationship: 'Daughter', body: 'Appa, the radio is on for the match. We kept your chair.' },
      { authorName: 'Point Pedro friends in London', body: 'ஆழ்ந்த இரங்கல்கள்.' },
    ],
    lamps: 58,
  },
];

/** First names for the lamps lit by visitors. */
export const LAMP_NAMES = [
  'Arun', 'Bavani', 'Dinesh', 'Geetha', 'Jeyanthi', 'Kajan', 'Lavanya', 'Mathi', 'Nirmala', 'Prakash',
  'Rathi', 'Sutha', 'Thanu', 'Usha', 'Vimal', 'Yalini', 'Anbu', 'Kumar', 'Shanthi', 'Sinthu',
];
