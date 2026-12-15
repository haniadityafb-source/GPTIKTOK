import type { TrackWaypoint } from '../game/circuits';

export type CircuitId =
  | 'mugello'
  | 'mandalika'
  | 'sepang'
  | 'misano'
  | 'phillip_island'
  | 'motegi'
  | 'red_bull_ring'
  | 'lusail'
  | 'goiania'
  | 'balaton_park';

export type TerrainStyleId = 'tuscany' | 'coastal' | 'tropical' | 'alpine' | 'desert_night';

export type CircuitLandmarkId =
  | 'mugello_scarperia_helmet'
  | 'mugello_solar_grandstand'
  | 'sepang_palm_leaf_roof'
  | 'sepang_welcome_tower'
  | 'mandalika_bukit_seger'
  | 'mandalika_lombok_lagoon'
  | 'misano_simoncelli_wall'
  | 'misano_adriatic_coast'
  | 'phillip_island_bass_cliffs'
  | 'phillip_island_grass_berms'
  | 'motegi_collection_hall'
  | 'motegi_superspeedway_oval'
  | 'rbr_bull_sculpture'
  | 'rbr_voestalpine_wing'
  | 'lusail_floodlight_towers'
  | 'lusail_paddock_complex'
  | 'goiania_cerrado_stands'
  | 'goiania_paddock_tower'
  | 'balaton_lake_stands'
  | 'balaton_paddock_wing';

export interface CircuitCorner {
  number: number;
  name: string;
  t: number; // normalized track progress [0, 1)
  direction: 'L' | 'R';
}

export interface CircuitElevationNode {
  t: number; // normalized track progress [0, 1]
  elevM: number; // visual scaled track elevation in meters
}

export interface CircuitReferenceRecord {
  id: CircuitId;
  name: string;
  gpHashtag: string;
  countryCode: string;
  countryLabel: string;
  flagEmoji: string;
  weatherTempC: number;
  lightingMode: 'daylight' | 'night';
  trackWidth: number;
  officialLengthKm: number;
  turnsCount: number;
  direction: 'clockwise' | 'counter-clockwise';
  gpsCoordsLabel: string;
  terrainStyle: TerrainStyleId;
  kerbPalette: [string, string, string];
  sponsorNames: string[];
  paddockSideHint?: 1 | -1;
  pitLane: {
    entryT: number;
    exitT: number;
    lengthM: number;
  };
  sectorSplits: [number, number]; // [S1->S2 boundary t, S2->S3 boundary t]
  elevationProfile: CircuitElevationNode[];
  landmarks: CircuitLandmarkId[];
  corners: CircuitCorner[];
  waypoints: TrackWaypoint[];
}

export const CIRCUIT_REFERENCE_DB: Record<CircuitId, CircuitReferenceRecord> = {
  mugello: {
    id: 'mugello',
    name: 'Mugello Circuit',
    gpHashtag: '#ItalianGP',
    countryCode: 'IT',
    countryLabel: 'ITALY',
    flagEmoji: '🇮🇹',
    weatherTempC: 35,
    lightingMode: 'daylight',
    trackWidth: 14.5,
    officialLengthKm: 5.245,
    turnsCount: 15,
    direction: 'clockwise',
    gpsCoordsLabel: '43.9975° N, 11.3719° E',
    terrainStyle: 'tuscany',
    kerbPalette: ['#dc2626', '#f8fafc', '#16a34a'],
    sponsorNames: ['brembo', 'PIRELLI', 'DHL', 'MICHELIN', 'OAKLEY', 'MOTOGP'],
    pitLane: { entryT: 0.905, exitT: 1.045, lengthM: 420 },
    sectorSplits: [0.28, 0.62],
    elevationProfile: [
      { t: 0.0, elevM: 0.0 },
      { t: 0.10, elevM: 4.8 }, // San Donato crest
      { t: 0.20, elevM: 6.4 }, // Luco - Poggio Secco
      { t: 0.34, elevM: 2.2 }, // Materassi - Borgo S. Lorenzo dip
      { t: 0.45, elevM: 0.6 }, // Casanova - Savelli valley bottom
      { t: 0.57, elevM: 8.6 }, // Steep uphill through Arrabbiata 1 & 2
      { t: 0.72, elevM: 5.4 }, // Scarperia - Palagio
      { t: 0.86, elevM: 3.0 }, // Biondetti chicane
      { t: 0.93, elevM: 0.5 }, // Bucine entry
      { t: 1.0, elevM: 0.0 },
    ],
    landmarks: ['mugello_scarperia_helmet', 'mugello_solar_grandstand'],
    corners: [
      { number: 1, name: 'San Donato', t: 0.138, direction: 'R' },
      { number: 2, name: 'Luco', t: 0.186, direction: 'L' },
      { number: 3, name: 'Poggio Secco', t: 0.207, direction: 'R' },
      { number: 4, name: 'Materassi', t: 0.288, direction: 'L' },
      { number: 5, name: 'Borgo San Lorenzo', t: 0.308, direction: 'R' },
      { number: 6, name: 'Casanova', t: 0.374, direction: 'R' },
      { number: 7, name: 'Savelli', t: 0.402, direction: 'L' },
      { number: 8, name: 'Arrabbiata 1', t: 0.463, direction: 'R' },
      { number: 9, name: 'Arrabbiata 2', t: 0.512, direction: 'R' },
      { number: 10, name: 'Scarperia', t: 0.581, direction: 'R' },
      { number: 11, name: 'Palagio', t: 0.605, direction: 'L' },
      { number: 12, name: 'Correntaio', t: 0.692, direction: 'R' },
      { number: 13, name: 'Biondetti 1', t: 0.743, direction: 'L' },
      { number: 14, name: 'Biondetti 2', t: 0.762, direction: 'R' },
      { number: 15, name: 'Bucine', t: 0.862, direction: 'L' },
    ],
    waypoints: [
      {x:18.8,z:-67.3},{x:28.1,z:-87.8},{x:37.3,z:-108.3},{x:45.8,z:-125.9},{x:54.3,z:-143.4},{x:71.6,z:-172.9},{x:89,z:-202.3},{x:102.9,z:-226.5},
      {x:116.8,z:-250.7},{x:128.9,z:-277.9},{x:140.9,z:-305.1},{x:151.9,z:-333.1},{x:162.9,z:-361.2},{x:173.9,z:-389.3},{x:179,z:-397.7},{x:184.2,z:-402.5},
      {x:189.9,z:-406.5},{x:201.2,z:-408.3},{x:210.7,z:-406.6},{x:218.4,z:-401.9},{x:224.1,z:-395},{x:228.2,z:-387},{x:228.6,z:-370.8},{x:226.1,z:-353.7},
      {x:221.7,z:-330},{x:217.4,z:-306.3},{x:217,z:-300.3},{x:218.4,z:-295},{x:221.5,z:-288.8},{x:226.5,z:-283.8},{x:239.7,z:-275.9},{x:261.6,z:-261.6},
      {x:266.5,z:-254.8},{x:269.2,z:-246.4},{x:270.1,z:-239.2},{x:269.8,z:-231.7},{x:267,z:-223.3},{x:261.8,z:-214.3},{x:242.5,z:-185.1},{x:223.3,z:-155.9},
      {x:204.1,z:-126.7},{x:184.9,z:-97.6},{x:165.6,z:-68.4},{x:163.7,z:-62.7},{x:163,z:-57.5},{x:163.2,z:-52.9},{x:164.2,z:-48.3},{x:167.2,z:-40.5},
      {x:177.2,z:-19.3},{x:179.2,z:-12.2},{x:179.2,z:-6.1},{x:178.1,z:0.3},{x:175.9,z:6.2},{x:173.3,z:10.9},{x:166,z:20.9},{x:147.7,z:43.2},
      {x:129.4,z:65.4},{x:111.2,z:87.7},{x:92.9,z:109.9},{x:74.6,z:132.2},{x:70.5,z:135.8},{x:65.2,z:139.5},{x:59.8,z:141.8},{x:55.3,z:143.1},
      {x:50.1,z:143.3},{x:25.8,z:143.2},{x:1.4,z:143},{x:-4.8,z:144.1},{x:-15.6,z:148.1},{x:-23.7,z:153.3},{x:-29.9,z:158.8},{x:-35.1,z:165.9},
      {x:-40.1,z:174.4},{x:-43.5,z:182.9},{x:-54.5,z:214.1},{x:-65.5,z:245.4},{x:-68.7,z:254.6},{x:-72.7,z:263.7},{x:-79,z:273.2},{x:-84.6,z:279.9},
      {x:-92.8,z:286.4},{x:-100.4,z:291.2},{x:-111,z:294.5},{x:-121,z:295.8},{x:-131.3,z:295.4},{x:-145.2,z:292.3},{x:-151.7,z:290.7},{x:-158.9,z:288},
      {x:-180.2,z:276.8},{x:-201.6,z:265.6},{x:-208.9,z:261},{x:-216.6,z:253},{x:-221.4,z:245.6},{x:-225.6,z:236.5},{x:-227.6,z:225.3},{x:-227.6,z:217.2},
      {x:-226,z:201.6},{x:-219.4,z:167.6},{x:-212.9,z:133.6},{x:-206.3,z:99.7},{x:-199.8,z:65.7},{x:-198.1,z:60.6},{x:-194.2,z:53.8},{x:-188.4,z:49.4},
      {x:-182.7,z:46.3},{x:-173.2,z:44.9},{x:-141.1,z:44.6},{x:-134.8,z:43.4},{x:-129,z:40.8},{x:-123.4,z:36.6},{x:-116.5,z:28.4},{x:-112.6,z:18.3},
      {x:-103.5,z:-13.7},{x:-94.4,z:-45.6},{x:-85.2,z:-77.6},{x:-76.1,z:-109.5},{x:-66.9,z:-141.5},{x:-64.2,z:-149.1},{x:-58.7,z:-157.5},{x:-52.2,z:-163.8},
      {x:-45.6,z:-167.6},{x:-37.7,z:-169.7},{x:-29.8,z:-169.6},{x:-20.4,z:-167.3},{x:-11.2,z:-161.5},{x:-4.9,z:-154.1},{x:-1.9,z:-146.4},{x:-0.2,z:-135.9},
      {x:-1.5,z:-126.4},{x:-6,z:-114.7},{x:-19.1,z:-94.8},{x:-33.4,z:-77.1},{x:-47.8,z:-59.4},{x:-50.1,z:-54.2},{x:-51.9,z:-48.3},{x:-52.6,z:-40.8},
      {x:-52.6,z:-6.6},{x:-54,z:-1},{x:-60.1,z:9.1},{x:-81,z:37.2},{x:-101.9,z:65.2},{x:-122.7,z:93.3},{x:-143.6,z:121.4},{x:-164.5,z:149.4},
      {x:-185.4,z:177.5},{x:-188,z:183.6},{x:-191.4,z:191.7},{x:-192.5,z:198.1},{x:-192.3,z:210.9},{x:-190.1,z:218.2},{x:-184.5,z:228},{x:-177.3,z:234.7},
      {x:-165.9,z:240.7},{x:-157.4,z:241.8},{x:-144.7,z:240.6},{x:-133.5,z:236.4},{x:-123.3,z:229.3},{x:-112.9,z:218.9},{x:-102.3,z:202.6},{x:-89.8,z:175},
      {x:-77.3,z:147.4},{x:-64.8,z:119.8},{x:-50.8,z:88.6},{x:-36.9,z:57.4},{x:-23,z:26.2},{x:-9.1,z:-4.9},{x:4.9,z:-36.1},
    ],
  },
  mandalika: {
    id: 'mandalika',
    name: 'Mandalika Circuit',
    gpHashtag: '#IndonesianGP',
    countryCode: 'ID',
    countryLabel: 'INDONESIA',
    flagEmoji: '🇮🇩',
    weatherTempC: 33,
    lightingMode: 'daylight',
    trackWidth: 14.8,
    officialLengthKm: 4.301,
    turnsCount: 17,
    direction: 'clockwise',
    gpsCoordsLabel: '8.8953° S, 116.3058° E',
    terrainStyle: 'coastal',
    kerbPalette: ['#dc2626', '#f8fafc', '#dc2626'],
    sponsorNames: ['PERTAMINA', 'PIRELLI', 'brembo', 'DHL', 'MICHELIN', 'MOTOGP'],
    pitLane: { entryT: 0.905, exitT: 1.045, lengthM: 410 },
    sectorSplits: [0.27, 0.61],
    elevationProfile: [
      { t: 0.0, elevM: 0.0 },
      { t: 0.16, elevM: 1.6 },
      { t: 0.35, elevM: 2.8 }, // Gentle rise toward Bukit Seger coastal ridge
      { t: 0.56, elevM: 1.4 },
      { t: 0.78, elevM: 2.2 },
      { t: 0.93, elevM: 0.4 },
      { t: 1.0, elevM: 0.0 },
    ],
    landmarks: ['mandalika_bukit_seger', 'mandalika_lombok_lagoon'],
    corners: [
      { number: 1, name: 'T1 Braking', t: 0.082, direction: 'R' },
      { number: 2, name: 'T2 Right', t: 0.141, direction: 'R' },
      { number: 3, name: 'T3 Left', t: 0.157, direction: 'L' },
      { number: 5, name: 'T5 Sweep', t: 0.226, direction: 'R' },
      { number: 7, name: 'T7 Curve', t: 0.330, direction: 'R' },
      { number: 10, name: 'Bukit Seger', t: 0.491, direction: 'R' },
      { number: 11, name: 'T11 Right', t: 0.559, direction: 'R' },
      { number: 12, name: 'T12 Fast', t: 0.688, direction: 'L' },
      { number: 14, name: 'T14 Chicane', t: 0.798, direction: 'R' },
      { number: 16, name: 'T16 Hairpin', t: 0.846, direction: 'R' },
      { number: 17, name: 'Final Corner', t: 0.893, direction: 'L' },
    ],
    waypoints: [
      {x:39.8,z:-245.7},{x:72.2,z:-254.8},{x:104.5,z:-264},{x:136.8,z:-273.1},{x:169.1,z:-282.2},{x:201.4,z:-291.4},{x:211.4,z:-290.3},{x:220.3,z:-286.8},
      {x:227.5,z:-280.2},{x:231.8,z:-273.6},{x:233.8,z:-265},{x:234.5,z:-240.8},{x:235.3,z:-216.6},{x:236.2,z:-185.7},{x:237.2,z:-154.8},{x:235.1,z:-146.9},
      {x:229.7,z:-139.6},{x:221.9,z:-134.8},{x:213.4,z:-134.1},{x:202.6,z:-133.9},{x:195.4,z:-133.4},{x:189.3,z:-129.6},{x:185.2,z:-124.4},{x:175.9,z:-105},
      {x:175.5,z:-97},{x:178.6,z:-88.3},{x:188,z:-75.4},{x:202.6,z:-58.8},{x:214.6,z:-48.2},{x:235.3,z:-31.7},{x:256.1,z:-15.3},{x:260.8,z:-8.9},
      {x:263.3,z:-0.2},{x:264.2,z:27.6},{x:265.1,z:55.4},{x:265.5,z:78.5},{x:265.9,z:101.6},{x:265.3,z:111.6},{x:262,z:119.8},{x:257.1,z:126.7},
      {x:235.6,z:151.3},{x:214.2,z:176},{x:192.7,z:200.7},{x:184.5,z:208.5},{x:175.9,z:212.5},{x:165.6,z:214.4},{x:146.2,z:214.1},{x:133.5,z:215},
      {x:120.9,z:217.6},{x:108.8,z:222},{x:96.2,z:229.8},{x:84.2,z:239},{x:75.4,z:250.2},{x:61.2,z:269.4},{x:52.6,z:279.8},{x:46.5,z:284.9},
      {x:42.4,z:288.4},{x:26.8,z:298.8},{x:1.3,z:312.6},{x:-24.1,z:326.4},{x:-49.6,z:340.2},{x:-75.1,z:354},{x:-100.5,z:367.8},{x:-131.1,z:384.4},
      {x:-140.7,z:386.6},{x:-149,z:384.5},{x:-155.9,z:379.8},{x:-161.2,z:371.5},{x:-161.9,z:361.9},{x:-160.3,z:329.8},{x:-158.6,z:297.8},{x:-156.9,z:265.7},
      {x:-155.2,z:233.7},{x:-152.6,z:224.2},{x:-145.9,z:216.6},{x:-135.1,z:211.3},{x:-107.4,z:200.7},{x:-79.7,z:190.2},{x:-66.3,z:184.6},{x:-55.2,z:175.5},
      {x:-48.1,z:165.5},{x:-43.8,z:153},{x:-42.8,z:140.9},{x:-45.9,z:107},{x:-49.1,z:73.1},{x:-52.3,z:39.2},{x:-55.5,z:5.4},{x:-58.9,z:-5.2},
      {x:-64.5,z:-13},{x:-73.9,z:-20.2},{x:-84.5,z:-23},{x:-105.8,z:-24.2},{x:-120.1,z:-26.1},{x:-133.1,z:-30},{x:-138.5,z:-32.4},{x:-146.5,z:-35.9},
      {x:-160.9,z:-45.2},{x:-171.3,z:-54.6},{x:-180.2,z:-65.8},{x:-195.9,z:-88.8},{x:-211.6,z:-111.8},{x:-227.3,z:-134.8},{x:-242.9,z:-157.7},{x:-253.6,z:-177.1},
      {x:-258.9,z:-193.6},{x:-260.9,z:-209.8},{x:-260.1,z:-226.4},{x:-257.2,z:-241.5},{x:-253.7,z:-253.5},{x:-247.5,z:-266.6},{x:-236.5,z:-282.6},{x:-229.9,z:-287.1},
      {x:-222.5,z:-287.3},{x:-215.7,z:-284.5},{x:-209.8,z:-277.6},{x:-207.4,z:-269.1},{x:-207.3,z:-257.2},{x:-211,z:-229.8},{x:-214.7,z:-202.5},{x:-214.6,z:-193.3},
      {x:-210,z:-184.9},{x:-202.6,z:-180.9},{x:-194.8,z:-180.4},{x:-181.6,z:-183.1},{x:-151.8,z:-191.5},{x:-122.1,z:-200},{x:-92.4,z:-208.4},{x:-59.3,z:-217.7},
      {x:-26.3,z:-227},{x:6.8,z:-236.4},
    ],
  },
  sepang: {
    id: 'sepang',
    name: 'Sepang Circuit',
    gpHashtag: '#MalaysianGP',
    countryCode: 'MY',
    countryLabel: 'MALAYSIA',
    flagEmoji: '🇲🇾',
    weatherTempC: 34,
    lightingMode: 'daylight',
    trackWidth: 15.2,
    officialLengthKm: 5.543,
    turnsCount: 15,
    direction: 'clockwise',
    gpsCoordsLabel: '2.7606° N, 101.7375° E',
    terrainStyle: 'tropical',
    kerbPalette: ['#dc2626', '#facc15', '#f8fafc'],
    sponsorNames: ['PETRONAS', 'brembo', 'MICHELIN', 'PIRELLI', 'DHL', 'MOTOGP'],
    pitLane: { entryT: 0.905, exitT: 1.045, lengthM: 440 },
    sectorSplits: [0.30, 0.64],
    elevationProfile: [
      { t: 0.0, elevM: 0.0 },
      { t: 0.14, elevM: 3.1 },
      { t: 0.30, elevM: 1.8 },
      { t: 0.48, elevM: 3.9 }, // Uphill into T7-T8
      { t: 0.64, elevM: 1.5 }, // Hairpin T9
      { t: 0.85, elevM: 2.2 }, // Back straight
      { t: 0.94, elevM: 0.4 },
      { t: 1.0, elevM: 0.0 },
    ],
    landmarks: ['sepang_palm_leaf_roof', 'sepang_welcome_tower'],
    corners: [
      { number: 1, name: 'Pangkor Laut', t: 0.068, direction: 'R' },
      { number: 2, name: 'E Stay', t: 0.089, direction: 'L' },
      { number: 4, name: 'Langkawi', t: 0.234, direction: 'R' },
      { number: 6, name: 'T6 Fast', t: 0.351, direction: 'R' },
      { number: 7, name: 'Klana Jaya', t: 0.412, direction: 'R' },
      { number: 9, name: 'Sunway Hairpin', t: 0.521, direction: 'L' },
      { number: 11, name: 'T11 Right', t: 0.585, direction: 'R' },
      { number: 12, name: 'T12 Left', t: 0.644, direction: 'L' },
      { number: 14, name: 'Berjaya', t: 0.710, direction: 'R' },
      { number: 15, name: 'Final Hairpin', t: 0.878, direction: 'L' },
    ],
    waypoints: [
      {x:-80.3,z:13.2},{x:-112.7,z:15.8},{x:-145.2,z:18.5},{x:-177.6,z:21.2},{x:-210.1,z:23.8},{x:-242.5,z:26.5},{x:-249.9,z:25.9},{x:-256.7,z:22.5},
      {x:-261.3,z:17.7},{x:-263.8,z:11.1},{x:-264.1,z:3.6},{x:-261.4,z:-4.2},{x:-255.1,z:-10.1},{x:-246.6,z:-12.8},{x:-236.6,z:-10.8},{x:-218.1,z:-4.2},
      {x:-211.9,z:-5.2},{x:-206.7,z:-10.4},{x:-205,z:-16.7},{x:-206.7,z:-24.9},{x:-212.2,z:-33.3},{x:-224.8,z:-48.8},{x:-230.2,z:-58.2},{x:-233.7,z:-69.4},
      {x:-235.3,z:-80.6},{x:-235.3,z:-93.3},{x:-232.3,z:-124.6},{x:-227.4,z:-139.3},{x:-219.6,z:-154.3},{x:-211.8,z:-164},{x:-199.8,z:-174.9},{x:-187.1,z:-183.1},
      {x:-173.9,z:-188},{x:-149.2,z:-196.1},{x:-124.4,z:-204.1},{x:-99.7,z:-212.2},{x:-71.9,z:-223.1},{x:-44.1,z:-234},{x:-25.5,z:-242.1},{x:-6.9,z:-250.1},
      {x:17.1,z:-261},{x:25.4,z:-264.3},{x:31.6,z:-264.1},{x:36.9,z:-260.7},{x:38.9,z:-254},{x:44,z:-225.2},{x:49.2,z:-196.5},{x:55.5,z:-166.8},
      {x:60,z:-148.8},{x:64.4,z:-130.9},{x:70.9,z:-117},{x:78.2,z:-107.1},{x:90.7,z:-97.1},{x:103,z:-90.5},{x:115.4,z:-87.5},{x:127.4,z:-86.9},
      {x:141.2,z:-89},{x:155.3,z:-94.5},{x:165.2,z:-101.6},{x:184.7,z:-122.5},{x:194.3,z:-128.2},{x:209.3,z:-133.4},{x:222.1,z:-133.8},{x:234.7,z:-132.1},
      {x:244.9,z:-127.9},{x:254.1,z:-120.7},{x:275.9,z:-95.8},{x:297.7,z:-71},{x:319.5,z:-46.2},{x:341.3,z:-21.4},{x:363.1,z:3.4},{x:363.7,z:9.5},
      {x:361.2,z:16.4},{x:351.9,z:37.2},{x:342.6,z:58},{x:337,z:61.9},{x:330.4,z:63.5},{x:297.2,z:65.4},{x:264.1,z:67.3},{x:230.9,z:69.2},
      {x:199.7,z:72.9},{x:168.5,z:76.5},{x:137.4,z:80.1},{x:111.7,z:84.3},{x:86.1,z:88.5},{x:81.2,z:92.5},{x:79.7,z:99},{x:84,z:106.4},
      {x:102.3,z:116.4},{x:120.5,z:126.5},{x:128.5,z:134.6},{x:134.1,z:146.5},{x:136.9,z:158.8},{x:136.5,z:176.5},{x:134.1,z:191.3},{x:130.8,z:205.7},
      {x:122.1,z:224.2},{x:109.1,z:243.1},{x:101.9,z:247.6},{x:95,z:248.8},{x:87.3,z:247.3},{x:81.1,z:243.3},{x:58.3,z:224.5},{x:35.4,z:205.7},
      {x:12.6,z:187},{x:-10.3,z:168.2},{x:-33.1,z:149.4},{x:-41.1,z:146.5},{x:-51.4,z:145.9},{x:-62.6,z:148.7},{x:-83.5,z:159.3},{x:-104.3,z:170},
      {x:-115.4,z:173.5},{x:-128.6,z:175.3},{x:-140.2,z:175.1},{x:-161.8,z:171.2},{x:-176.6,z:165.2},{x:-186.1,z:157.6},{x:-198.9,z:140.8},{x:-203.4,z:128.2},
      {x:-204.1,z:120.5},{x:-198.7,z:111.9},{x:-187.3,z:107.1},{x:-154.9,z:101.2},{x:-122.5,z:95.3},{x:-90.2,z:89.3},{x:-57.8,z:83.4},{x:-25.5,z:77.5},
      {x:6.9,z:71.5},{x:39.3,z:65.6},{x:71.6,z:59.6},{x:104,z:53.7},{x:136.3,z:47.8},{x:168.7,z:41.8},{x:201.1,z:35.9},{x:233.4,z:30},
      {x:265.8,z:24},{x:272.3,z:18.3},{x:277,z:7.4},{x:274.6,z:-1.7},{x:266.4,z:-10.2},{x:252.9,z:-12.3},{x:219.5,z:-9.8},{x:186.2,z:-7.2},
      {x:152.9,z:-4.7},{x:119.6,z:-2.1},{x:86.3,z:0.4},{x:53,z:3},{x:19.6,z:5.5},{x:-13.7,z:8.1},{x:-47,z:10.6},
    ],
  },
  misano: {
    id: 'misano',
    name: 'Misano World Circuit',
    gpHashtag: '#SanMarinoGP',
    countryCode: 'SM',
    countryLabel: 'SAN MARINO',
    flagEmoji: '🇸🇲',
    weatherTempC: 29,
    lightingMode: 'daylight',
    trackWidth: 14.4,
    officialLengthKm: 4.226,
    turnsCount: 16,
    direction: 'clockwise',
    gpsCoordsLabel: '43.9617° N, 12.6836° E',
    terrainStyle: 'coastal',
    kerbPalette: ['#0284c7', '#f8fafc', '#facc15'],
    sponsorNames: ['LENOVO', 'MICHELIN', 'PIRELLI', 'brembo', 'DHL', 'MOTOGP'],
    pitLane: { entryT: 0.905, exitT: 1.042, lengthM: 390 },
    sectorSplits: [0.31, 0.65],
    elevationProfile: [
      { t: 0.0, elevM: 0.0 },
      { t: 0.25, elevM: 1.1 },
      { t: 0.52, elevM: 1.5 },
      { t: 0.78, elevM: 0.8 },
      { t: 1.0, elevM: 0.0 },
    ],
    landmarks: ['misano_simoncelli_wall', 'misano_adriatic_coast'],
    corners: [
      { number: 1, name: 'Variante del Parco', t: 0.067, direction: 'R' },
      { number: 2, name: 'Parco Left', t: 0.097, direction: 'L' },
      { number: 3, name: 'Parco Exit', t: 0.126, direction: 'R' },
      { number: 4, name: 'Rio', t: 0.202, direction: 'R' },
      { number: 5, name: 'Rio Left', t: 0.249, direction: 'L' },
      { number: 8, name: 'Quercia', t: 0.412, direction: 'L' },
      { number: 10, name: 'Tramonto', t: 0.528, direction: 'R' },
      { number: 11, name: 'Curvone', t: 0.673, direction: 'R' },
      { number: 12, name: 'T12 Right', t: 0.779, direction: 'R' },
      { number: 14, name: 'Carro', t: 0.826, direction: 'R' },
      { number: 15, name: 'T15 Left', t: 0.866, direction: 'L' },
      { number: 16, name: 'Misano', t: 0.933, direction: 'L' },
    ],
    waypoints: [
      {x:40.5,z:0.6},{x:30.9,z:21},{x:21.2,z:41.4},{x:11.5,z:61.7},{x:1.7,z:82.1},{x:-8.2,z:102.3},{x:-18.4,z:122.4},{x:-30,z:141.6},
      {x:-51.1,z:148},{x:-73.7,z:147.3},{x:-95.5,z:149.8},{x:-105.1,z:169.8},{x:-109.2,z:191.9},{x:-113.6,z:214.1},{x:-128.2,z:230.3},{x:-148.9,z:239.2},
      {x:-171,z:242.5},{x:-193.5,z:241},{x:-216,z:239.2},{x:-238.5,z:236.9},{x:-260.8,z:234},{x:-281,z:226.9},{x:-273.6,z:207.1},{x:-258,z:190.9},
      {x:-236.8,z:194.3},{x:-215.8,z:202.5},{x:-194,z:205.6},{x:-177.4,z:190.4},{x:-161.3,z:174.7},{x:-145.2,z:158.8},{x:-129.3,z:142.9},{x:-113.5,z:126.8},
      {x:-97.9,z:110.5},{x:-82.6,z:93.9},{x:-67.7,z:77},{x:-53.4,z:59.5},{x:-39.8,z:41.6},{x:-26.6,z:23.2},{x:-14,z:4.6},{x:-1.6,z:-14.3},
      {x:10.5,z:-33.3},{x:22.5,z:-52.4},{x:31.5,z:-72.8},{x:21.2,z:-91.4},{x:-0.8,z:-93},{x:-22.4,z:-86.7},{x:-42.9,z:-77.2},{x:-63,z:-67.1},
      {x:-82.9,z:-56.4},{x:-102.6,z:-45.4},{x:-122.3,z:-34.4},{x:-142,z:-23.5},{x:-162.1,z:-13.3},{x:-184.5,z:-11.8},{x:-206.6,z:-15.6},{x:-216.4,z:-34.1},
      {x:-204.3,z:-52.6},{x:-184.4,z:-62.9},{x:-163.6,z:-71.5},{x:-142.7,z:-80.1},{x:-121.9,z:-88.7},{x:-101,z:-97.2},{x:-80.1,z:-105.7},{x:-59.2,z:-114.2},
      {x:-38.3,z:-122.6},{x:-17.3,z:-130.9},{x:3.7,z:-139.2},{x:24.7,z:-147.5},{x:45.7,z:-155.6},{x:66.7,z:-163.7},{x:87.9,z:-171.5},{x:110.3,z:-170.8},
      {x:132.5,z:-167},{x:154.7,z:-163},{x:176.9,z:-158.8},{x:199,z:-154.2},{x:221,z:-149.4},{x:242.6,z:-143.3},{x:261.5,z:-131.2},{x:278.7,z:-116.5},
      {x:295.3,z:-101.3},{x:309.9,z:-84.1},{x:310.2,z:-62},{x:304.8,z:-40.1},{x:298.5,z:-18.5},{x:290.6,z:2.5},{x:270,z:2.1},{x:264.6,z:-19.5},
      {x:261.2,z:-41.8},{x:258,z:-64.2},{x:254.7,z:-86.5},{x:240.3,z:-103.1},{x:219.3,z:-111.2},{x:198.1,z:-118.8},{x:176.7,z:-125.9},{x:155.1,z:-132.4},
      {x:133.3,z:-138.3},{x:111.2,z:-139.1},{x:97.9,z:-121.9},{x:88.2,z:-101.6},{x:78.6,z:-81.2},{x:69.1,z:-60.7},{x:59.7,z:-40.2},{x:50.1,z:-19.8},
    ],
  },
  phillip_island: {
    id: 'phillip_island',
    name: 'Phillip Island Circuit',
    gpHashtag: '#AustralianGP',
    countryCode: 'AU',
    countryLabel: 'AUSTRALIA',
    flagEmoji: '🇦🇺',
    weatherTempC: 21,
    lightingMode: 'daylight',
    trackWidth: 14.8,
    officialLengthKm: 4.448,
    turnsCount: 12,
    direction: 'counter-clockwise',
    gpsCoordsLabel: '38.5022° S, 145.2336° E',
    terrainStyle: 'coastal',
    kerbPalette: ['#2563eb', '#f8fafc', '#dc2626'],
    sponsorNames: ['MICHELIN', 'PIRELLI', 'brembo', 'DHL', 'OAKLEY', 'MOTOGP'],
    paddockSideHint: -1,
    pitLane: { entryT: 0.905, exitT: 1.042, lengthM: 405 },
    sectorSplits: [0.29, 0.63],
    elevationProfile: [
      { t: 0.0, elevM: 0.0 },
      { t: 0.13, elevM: 2.2 }, // Doohan Corner
      { t: 0.22, elevM: 0.4 }, // Southern Loop coastal sweep
      { t: 0.42, elevM: 3.1 }, // Miller Hairpin
      { t: 0.49, elevM: 2.8 }, // Siberia Bass Strait cliff edge
      { t: 0.69, elevM: 7.4 }, // Lukey Heights steep climb & blind crest!
      { t: 0.75, elevM: 1.2 }, // Steep drop into MG hairpin
      { t: 0.88, elevM: 0.4 }, // Final corner onto Gardner Straight
      { t: 1.0, elevM: 0.0 },
    ],
    landmarks: ['phillip_island_bass_cliffs', 'phillip_island_grass_berms'],
    corners: [
      { number: 1, name: 'Doohan Corner', t: 0.125, direction: 'R' },
      { number: 2, name: 'Southern Loop', t: 0.219, direction: 'L' },
      { number: 3, name: 'Stoner Corner', t: 0.334, direction: 'L' },
      { number: 4, name: 'Miller Corner', t: 0.418, direction: 'R' },
      { number: 5, name: 'T5 Right', t: 0.458, direction: 'R' },
      { number: 6, name: 'Siberia', t: 0.489, direction: 'L' },
      { number: 8, name: 'Hayshed', t: 0.604, direction: 'R' },
      { number: 9, name: 'Lukey Heights', t: 0.688, direction: 'L' },
      { number: 10, name: 'MG Corner', t: 0.749, direction: 'R' },
      { number: 11, name: 'T11 Left', t: 0.791, direction: 'L' },
      { number: 12, name: 'Final Corner', t: 0.875, direction: 'L' },
    ],
    waypoints: [
      {x:-89.7,z:83.4},{x:-64,z:83.8},{x:-38.2,z:84.1},{x:-12.5,z:84.4},{x:13.2,z:84.7},{x:38.9,z:85},{x:64.6,z:85.3},{x:90.3,z:85.6},
      {x:116,z:85.9},{x:141.7,z:86.3},{x:167.4,z:87.8},{x:192,z:94.9},{x:213.6,z:108.7},{x:230.1,z:128.3},{x:241.7,z:151.2},{x:249.7,z:175.6},
      {x:255.1,z:200.8},{x:258.3,z:226.3},{x:266.5,z:250.5},{x:283,z:270},{x:306.1,z:280.8},{x:331.3,z:278.3},{x:351.2,z:262.5},{x:361.8,z:239.3},
      {x:363.4,z:213.8},{x:353.7,z:190.1},{x:341.1,z:167.7},{x:328.4,z:145.4},{x:315.4,z:123.2},{x:302.3,z:101.1},{x:288.9,z:79.1},{x:275.4,z:57.2},
      {x:260.4,z:36.4},{x:240.5,z:20.3},{x:217.6,z:8.6},{x:193.6,z:-0.6},{x:168.3,z:-4.9},{x:142.8,z:-8.6},{x:117.3,z:-12},{x:91.8,z:-15.4},
      {x:67.2,z:-21.2},{x:67.5,z:-44.5},{x:91.5,z:-53.4},{x:116.7,z:-58.9},{x:142.2,z:-61.6},{x:167.9,z:-62},{x:192.3,z:-67.8},{x:205.3,z:-88.9},
      {x:198.1,z:-113.1},{x:177.3,z:-127.5},{x:153.3,z:-136.8},{x:129.2,z:-145.9},{x:104.4,z:-152.7},{x:78.9,z:-155},{x:53.2,z:-153.3},{x:27.7,z:-150.2},
      {x:2.1,z:-147.8},{x:-23.6,z:-148.8},{x:-47.9,z:-156.6},{x:-68.6,z:-171.8},{x:-87.8,z:-188.9},{x:-106.6,z:-206.4},{x:-126,z:-223.4},{x:-147.3,z:-237.6},
      {x:-171.8,z:-245.1},{x:-197.4,z:-244.5},{x:-220.9,z:-234.6},{x:-238.8,z:-216.3},{x:-249.6,z:-193.1},{x:-256.1,z:-168.3},{x:-257.9,z:-142.6},{x:-260.2,z:-117},
      {x:-278.4,z:-105.3},{x:-297.2,z:-122.5},{x:-315.6,z:-140.4},{x:-340.4,z:-145.4},{x:-365,z:-139.1},{x:-382.2,z:-120.4},{x:-393.4,z:-97.3},{x:-402.3,z:-73.1},
      {x:-409.1,z:-48.3},{x:-413.5,z:-23},{x:-412.2,z:2.6},{x:-404.2,z:26.9},{x:-390,z:48.3},{x:-369.8,z:63.9},{x:-346.2,z:74},{x:-321.1,z:78.8},
      {x:-295.4,z:79.5},{x:-269.6,z:80.1},{x:-243.9,z:80.6},{x:-218.2,z:81.2},{x:-192.5,z:81.7},{x:-166.8,z:82.2},{x:-141.1,z:82.6},{x:-115.4,z:83},
    ],
  },
  motegi: {
    id: 'motegi',
    name: 'Mobility Resort Motegi',
    gpHashtag: '#JapaneseGP',
    countryCode: 'JP',
    countryLabel: 'JAPAN',
    flagEmoji: '🇯🇵',
    weatherTempC: 24,
    lightingMode: 'daylight',
    trackWidth: 14.6,
    officialLengthKm: 4.801,
    turnsCount: 14,
    direction: 'clockwise',
    gpsCoordsLabel: '36.5333° N, 140.2275° E',
    terrainStyle: 'tuscany',
    kerbPalette: ['#dc2626', '#f8fafc', '#dc2626'],
    sponsorNames: ['HONDA', 'brembo', 'MICHELIN', 'PIRELLI', 'DHL', 'MOTOGP'],
    pitLane: { entryT: 0.905, exitT: 1.045, lengthM: 430 },
    sectorSplits: [0.29, 0.62],
    elevationProfile: [
      { t: 0.0, elevM: 0.0 },
      { t: 0.16, elevM: 2.8 },
      { t: 0.36, elevM: 6.8 }, // Uphill toward Hairpin T10
      { t: 0.60, elevM: 7.2 }, // Crest before Downhill Back Straight
      { t: 0.78, elevM: 1.4 }, // Heavy downhill braking into T11 90-degree corner
      { t: 0.91, elevM: 0.8 }, // Victory Corner
      { t: 1.0, elevM: 0.0 },
    ],
    landmarks: ['motegi_collection_hall', 'motegi_superspeedway_oval'],
    corners: [
      { number: 1, name: 'T1 Right', t: 0.080, direction: 'R' },
      { number: 3, name: 'S-Curves', t: 0.213, direction: 'L' },
      { number: 5, name: 'T5 Right', t: 0.366, direction: 'R' },
      { number: 7, name: 'T7 Curve', t: 0.428, direction: 'R' },
      { number: 8, name: 'T8 Left', t: 0.501, direction: 'L' },
      { number: 9, name: 'V-Corner', t: 0.528, direction: 'R' },
      { number: 10, name: 'Hairpin', t: 0.680, direction: 'R' },
      { number: 11, name: '90° Corner', t: 0.857, direction: 'R' },
      { number: 13, name: 'T13 Left', t: 0.923, direction: 'L' },
      { number: 14, name: 'Victory Corner', t: 0.942, direction: 'R' },
    ],
    waypoints: [
      {x:-244,z:36.2},{x:-263.4,z:10.1},{x:-282.7,z:-15.9},{x:-302.1,z:-41.9},{x:-321.5,z:-68},{x:-340.8,z:-94},{x:-360,z:-120.2},{x:-358.7,z:-151.1},
      {x:-332.6,z:-169.4},{x:-303.8,z:-160.1},{x:-281.9,z:-136.2},{x:-259.9,z:-112.4},{x:-237.9,z:-88.5},{x:-215.9,z:-64.6},{x:-193.9,z:-40.8},{x:-171.9,z:-16.9},
      {x:-149.9,z:7},{x:-127.9,z:30.8},{x:-106,z:54.7},{x:-84.2,z:78.7},{x:-56.9,z:73.4},{x:-38.5,z:46.7},{x:-35.4,z:15.2},{x:-55.3,z:-9.4},
      {x:-79.8,z:-30.7},{x:-104.2,z:-52},{x:-128.7,z:-73.4},{x:-153.1,z:-94.7},{x:-177.6,z:-116},{x:-202.1,z:-137.3},{x:-226.5,z:-158.6},{x:-251,z:-180},
      {x:-275.4,z:-201.3},{x:-280.3,z:-228.8},{x:-249.7,z:-238.5},{x:-218.2,z:-246.3},{x:-186.7,z:-254.1},{x:-155,z:-261},{x:-122.9,z:-257.7},{x:-95.2,z:-241.8},
      {x:-74.6,z:-216.7},{x:-54,z:-191.6},{x:-33.4,z:-166.6},{x:-12.8,z:-141.5},{x:8.6,z:-117.2},{x:39.3,z:-109.5},{x:67.6,z:-124.4},{x:99,z:-128.3},
      {x:124.3,z:-109.3},{x:130.9,z:-77.9},{x:134.6,z:-45.6},{x:138.3,z:-13.4},{x:142,z:18.8},{x:159.2,z:42.7},{x:185.3,z:26.6},{x:207.2,z:2.6},
      {x:229.1,z:-21.3},{x:251,z:-45.3},{x:272.8,z:-69.2},{x:294.7,z:-93.2},{x:316.6,z:-117.1},{x:341.3,z:-136.7},{x:360,z:-115.6},{x:341.3,z:-89.4},
      {x:320.7,z:-64.3},{x:300.2,z:-39.2},{x:279.6,z:-14.2},{x:259,z:10.9},{x:238.4,z:36},{x:217.8,z:61.1},{x:197.2,z:86.2},{x:176.6,z:111.3},
      {x:156.1,z:136.3},{x:135.5,z:161.4},{x:114.9,z:186.5},{x:94.3,z:211.6},{x:73.7,z:236.7},{x:52.4,z:261},{x:26.4,z:247.9},{x:6.4,z:222.4},
      {x:-13.5,z:196.8},{x:-33.5,z:171.2},{x:-61.9,z:160.1},{x:-93.8,z:154.7},{x:-119.4,z:171.6},{x:-145.6,z:168.5},{x:-165,z:142.5},{x:-184.3,z:116.4},
      {x:-203.7,z:90.4},{x:-223,z:64.4},
    ],
  },
  red_bull_ring: {
    id: 'red_bull_ring',
    name: 'Red Bull Ring',
    gpHashtag: '#AustrianGP',
    countryCode: 'AT',
    countryLabel: 'AUSTRIA',
    flagEmoji: '🇦🇹',
    weatherTempC: 23,
    lightingMode: 'daylight',
    trackWidth: 14.5,
    officialLengthKm: 4.348,
    turnsCount: 10,
    direction: 'clockwise',
    gpsCoordsLabel: '47.2197° N, 14.7647° E',
    terrainStyle: 'alpine',
    kerbPalette: ['#dc2626', '#f8fafc', '#dc2626'],
    sponsorNames: ['Red Bull', 'KTM', 'MICHELIN', 'brembo', 'DHL', 'MOTOGP'],
    paddockSideHint: 1,
    pitLane: { entryT: 0.905, exitT: 1.042, lengthM: 385 },
    sectorSplits: [0.31, 0.64],
    elevationProfile: [
      { t: 0.0, elevM: 0.0 },
      { t: 0.08, elevM: 3.4 }, // Steep uphill T1 Niki Lauda Kurve
      { t: 0.21, elevM: 7.4 }, // Uphill through T2a/T2b Munzer Chicane
      { t: 0.31, elevM: 11.4 }, // Summit at T3 Schlossgold (+65m real elevation gain!)
      { t: 0.49, elevM: 5.8 }, // Downhill braking into T4 Rauch
      { t: 0.66, elevM: 3.2 }, // Infield T6-T7
      { t: 0.85, elevM: 1.8 }, // T8 -> T9 Jochen Rindt
      { t: 0.92, elevM: 0.4 }, // T10 Red Bull Mobile
      { t: 1.0, elevM: 0.0 },
    ],
    landmarks: ['rbr_bull_sculpture', 'rbr_voestalpine_wing'],
    corners: [
      { number: 1, name: 'Niki Lauda Kurve', t: 0.084, direction: 'R' },
      { number: 2, name: 'Münzer Chicane In', t: 0.208, direction: 'R' },
      { number: 3, name: 'Münzer Chicane Out', t: 0.219, direction: 'L' },
      { number: 4, name: 'Schlossgold', t: 0.310, direction: 'R' },
      { number: 5, name: 'Rauch', t: 0.489, direction: 'R' },
      { number: 6, name: 'Würth', t: 0.624, direction: 'L' },
      { number: 7, name: 'Graz', t: 0.687, direction: 'L' },
      { number: 8, name: 'T8 Sweeper', t: 0.729, direction: 'R' },
      { number: 9, name: 'Jochen Rindt', t: 0.864, direction: 'R' },
      { number: 10, name: 'Red Bull Mobile', t: 0.906, direction: 'R' },
    ],
    // Authentic clockwise Spielberg MotoGP 2022-2026 layout (Red_Bull_Ring_moto_2022.svg)
    waypoints: [
      {x:155.6,z:192.1},{x:131.2,z:198.3},{x:106.8,z:204.5},{x:82.4,z:210.5},{x:58,z:216.6},{x:33.7,z:222.6},{x:9.3,z:228.7},{x:-15.1,z:234.7},
      {x:-39.6,z:240.5},{x:-55.4,z:224.1},{x:-69.1,z:203},{x:-84,z:182.8},{x:-99.2,z:162.7},{x:-113.7,z:142.2},{x:-126.8,z:120.9},{x:-138.1,z:98.4},
      {x:-149.4,z:75.9},{x:-160.8,z:53.6},{x:-174.1,z:32.2},{x:-189.9,z:12.7},{x:-199.9,z:-8},{x:-189.1,z:-30.6},{x:-203.9,z:-49.6},{x:-221.6,z:-67.5},
      {x:-238.9,z:-85.7},{x:-255.8,z:-104.3},{x:-272.3,z:-123.2},{x:-288.8,z:-142.2},{x:-305.3,z:-161.1},{x:-321.8,z:-180.1},{x:-316.7,z:-198.4},{x:-291.6,z:-199.4},
      {x:-266.5,z:-200},{x:-241.3,z:-200.6},{x:-216.4,z:-199.3},{x:-191.7,z:-194.6},{x:-167,z:-189.9},{x:-142.3,z:-185.3},{x:-117.5,z:-180.8},{x:-92.8,z:-176.3},
      {x:-68.1,z:-172},{x:-43,z:-169.5},{x:-18,z:-166.9},{x:7,z:-164.4},{x:32,z:-162.3},{x:57.1,z:-160.4},{x:82.1,z:-158.5},{x:107,z:-155.4},
      {x:117.1,z:-135},{x:104.3,z:-113.6},{x:86.7,z:-95.7},{x:65.8,z:-81.8},{x:42.2,z:-73.2},{x:17.3,z:-70.2},{x:-7.7,z:-72.2},{x:-32.6,z:-75.9},
      {x:-57,z:-81.5},{x:-81.7,z:-86.1},{x:-106.7,z:-84.9},{x:-127.6,z:-71.5},{x:-138.6,z:-49.3},{x:-135.1,z:-24.8},{x:-123.4,z:-2.5},{x:-111.5,z:19.6},
      {x:-99.6,z:41.7},{x:-85.4,z:62.1},{x:-62.5,z:71.6},{x:-38.2,z:66.8},{x:-19.6,z:50.1},{x:-2.2,z:32},{x:16.6,z:15.7},{x:39.9,z:6.5},
      {x:64.8,z:3.9},{x:90,z:4},{x:115.1,z:4},{x:140.3,z:4.1},{x:165.4,z:4.1},{x:190.5,z:4.2},{x:215.7,z:4.3},{x:240.8,z:4.3},
      {x:265.9,z:4.4},{x:291.1,z:4.4},{x:316.2,z:5},{x:336.5,z:18.4},{x:344,z:42.3},{x:350.4,z:66.6},{x:356.9,z:90.9},{x:362.4,z:115.4},
      {x:347.1,z:133.4},{x:324.5,z:144.3},{x:301.8,z:155.1},{x:277.4,z:161.3},{x:253,z:167.5},{x:228.7,z:173.6},{x:204.3,z:179.8},{x:179.9,z:186},
    ],
  },
  lusail: {
    id: 'lusail',
    name: 'Lusail International Circuit',
    gpHashtag: '#QatarGP',
    countryCode: 'QA',
    countryLabel: 'QATAR',
    flagEmoji: '🇶🇦',
    weatherTempC: 24,
    lightingMode: 'night',
    trackWidth: 14.8,
    officialLengthKm: 5.38,
    turnsCount: 16,
    direction: 'clockwise',
    gpsCoordsLabel: '25.4900° N, 51.4542° E',
    terrainStyle: 'desert_night',
    kerbPalette: ['#7f1d1d', '#f8fafc', '#7f1d1d'],
    sponsorNames: ['QATAR', 'MICHELIN', 'PIRELLI', 'brembo', 'DHL', 'MOTOGP'],
    paddockSideHint: 1,
    pitLane: { entryT: 0.905, exitT: 1.045, lengthM: 460 },
    sectorSplits: [0.30, 0.65],
    elevationProfile: [
      { t: 0.0, elevM: 0.0 },
      { t: 0.35, elevM: 0.5 },
      { t: 0.70, elevM: 0.4 },
      { t: 1.0, elevM: 0.0 },
    ],
    landmarks: ['lusail_floodlight_towers', 'lusail_paddock_complex'],
    corners: [
      { number: 1, name: 'T1 Braking', t: 0.151, direction: 'R' },
      { number: 2, name: 'T2 Left', t: 0.205, direction: 'L' },
      { number: 3, name: 'T3 Right', t: 0.250, direction: 'R' },
      { number: 4, name: 'T4 Right', t: 0.322, direction: 'R' },
      { number: 5, name: 'T5 Double Right', t: 0.350, direction: 'R' },
      { number: 6, name: 'T6 Hairpin', t: 0.410, direction: 'L' },
      { number: 7, name: 'T7 Sweeper', t: 0.482, direction: 'R' },
      { number: 8, name: 'T8 Left', t: 0.525, direction: 'L' },
      { number: 9, name: 'T9 Right', t: 0.545, direction: 'R' },
      { number: 10, name: 'T10 Hairpin', t: 0.589, direction: 'L' },
      { number: 12, name: 'T12 Triple Apex 1', t: 0.705, direction: 'R' },
      { number: 13, name: 'T13 Triple Apex 2', t: 0.740, direction: 'R' },
      { number: 14, name: 'T14 Triple Apex 3', t: 0.776, direction: 'R' },
      { number: 15, name: 'T15 Left', t: 0.839, direction: 'L' },
      { number: 16, name: 'T16 Final', t: 0.920, direction: 'R' },
    ],
    // Exact Lusail International Circuit 2023-2026 silhouette (1.068 km horizontal bottom main straight R->L)
    waypoints: [
      {x:138.8,z:245.6},{x:112.1,z:245.9},{x:85.5,z:246.1},{x:58.8,z:246.3},{x:32.2,z:246.5},{x:5.5,z:246.6},{x:-21.2,z:246.7},{x:-47.8,z:246.6},
      {x:-74.5,z:246.4},{x:-101.1,z:246.2},{x:-127.8,z:245.9},{x:-154.5,z:245.5},{x:-181.1,z:245.2},{x:-207.8,z:244.9},{x:-234.4,z:244.7},{x:-261,z:243.3},
      {x:-282.8,z:229},{x:-289.4,z:203.8},{x:-276.5,z:181.4},{x:-253,z:168.8},{x:-229.4,z:156.4},{x:-206,z:143.7},{x:-183.9,z:129},{x:-176.1,z:104.3},
      {x:-188.4,z:81.5},{x:-211.8,z:68.7},{x:-235.3,z:56.2},{x:-258.6,z:43.3},{x:-278.7,z:26.3},{x:-288.7,z:1.6},{x:-297.5,z:-23.6},{x:-306.1,z:-48.8},
      {x:-314.5,z:-74.1},{x:-322.9,z:-99.4},{x:-331.3,z:-124.7},{x:-339.7,z:-150},{x:-341.2,z:-176},{x:-323,z:-194.5},{x:-297.9,z:-203.4},{x:-272.4,z:-210.8},
      {x:-248.5,z:-200.4},{x:-235.3,z:-177.6},{x:-226.5,z:-152.4},{x:-218.3,z:-127},{x:-210.4,z:-101.6},{x:-200.7,z:-76.9},{x:-177.8,z:-69.1},{x:-167.6,z:-91.9},
      {x:-163.7,z:-118.3},{x:-159.9,z:-144.7},{x:-156.2,z:-171.1},{x:-152.6,z:-197.5},{x:-149.1,z:-223.9},{x:-143.4,z:-249.7},{x:-122.3,z:-265},{x:-96.8,z:-259.9},
      {x:-81.8,z:-238.5},{x:-76.4,z:-212.4},{x:-65.9,z:-188},{x:-50.9,z:-166},{x:-30.8,z:-148.5},{x:-13.2,z:-128.7},{x:-11.5,z:-103.1},{x:-19.4,z:-77.7},
      {x:-26.8,z:-52},{x:-33,z:-26.1},{x:-23.1,z:-2.7},{x:2.9,z:0.5},{x:28.4,z:-7.2},{x:52.7,z:-18},{x:74.9,z:-32.7},{x:94.4,z:-50.8},
      {x:111.8,z:-71},{x:125.2,z:-94},{x:135.9,z:-118.4},{x:146,z:-143.1},{x:155.7,z:-168},{x:165.4,z:-192.8},{x:176.8,z:-216.9},{x:196.4,z:-234.2},
      {x:222.2,z:-239.4},{x:248.8,z:-239.5},{x:275.5,z:-239.3},{x:299.7,z:-230.2},{x:313.4,z:-207.4},{x:326.4,z:-184.1},{x:339.7,z:-161},{x:348.2,z:-136.3},
      {x:336.5,z:-113.2},{x:319.3,z:-92.9},{x:302.1,z:-72.5},{x:284.9,z:-52.1},{x:267.4,z:-32},{x:250.4,z:-11.5},{x:244.7,z:14},{x:257.6,z:37.1},
      {x:271.9,z:59.6},{x:286.1,z:82.2},{x:300.4,z:104.7},{x:314.8,z:127.1},{x:329.5,z:149.4},{x:344.6,z:171.4},{x:360.1,z:193},{x:366,z:218.2},
      {x:351.3,z:239.5},{x:325.4,z:243.8},{x:298.7,z:244},{x:272.1,z:244.2},{x:245.4,z:244.5},{x:218.8,z:244.8},{x:192.1,z:245},{x:165.4,z:245.3},
    ],
  },
  goiania: {
    id: 'goiania',
    name: 'Autódromo Ayrton Senna (Goiânia)',
    gpHashtag: '#BrazilianGP',
    countryCode: 'BR',
    countryLabel: 'BRAZIL',
    flagEmoji: '🇧🇷',
    weatherTempC: 31,
    lightingMode: 'daylight',
    trackWidth: 14.6,
    officialLengthKm: 3.835,
    turnsCount: 14,
    direction: 'clockwise',
    gpsCoordsLabel: '16.6789° S, 49.1931° W',
    terrainStyle: 'tropical',
    kerbPalette: ['#16a34a', '#facc15', '#f8fafc'],
    sponsorNames: ['ESTRELLA GALICIA', 'PIRELLI', 'brembo', 'MICHELIN', 'DHL', 'MOTOGP'],
    paddockSideHint: -1,
    pitLane: { entryT: 0.905, exitT: 1.045, lengthM: 410 },
    sectorSplits: [0.30, 0.64],
    elevationProfile: [
      { t: 0.0, elevM: 0.0 },
      { t: 0.17, elevM: 1.4 }, // End of main straight into Curva Um
      { t: 0.36, elevM: -1.8 }, // Mergulho downhill plunge!
      { t: 0.51, elevM: 1.2 }, // Miolo infield
      { t: 0.68, elevM: 2.9 }, // Bico de Pato climb
      { t: 0.84, elevM: 3.4 }, // Curva Zero rise onto main straight
      { t: 1.0, elevM: 0.0 },
    ],
    landmarks: ['goiania_cerrado_stands', 'goiania_paddock_tower'],
    corners: [
      { number: 1, name: 'Curva Um', t: 0.174, direction: 'R' },
      { number: 2, name: 'Curva Dois', t: 0.207, direction: 'R' },
      { number: 3, name: 'Mergulho Entry', t: 0.305, direction: 'R' },
      { number: 4, name: 'Mergulho', t: 0.359, direction: 'R' },
      { number: 5, name: 'Miolo Entry', t: 0.402, direction: 'R' },
      { number: 6, name: 'Miolo Left', t: 0.446, direction: 'L' },
      { number: 7, name: 'Curva Sete', t: 0.511, direction: 'L' },
      { number: 8, name: 'Bico de Pato', t: 0.565, direction: 'R' },
      { number: 9, name: 'Esse Entrada', t: 0.642, direction: 'L' },
      { number: 10, name: 'Esse Esquerda', t: 0.674, direction: 'L' },
      { number: 11, name: 'Esse Direita', t: 0.686, direction: 'R' },
      { number: 14, name: 'Curva Zero', t: 0.837, direction: 'R' },
    ],
    // Exact Autódromo Internacional Ayrton Senna (Goiânia) Mixed Circuit SVG silhouette
    waypoints: [
      {x:102.6,z:33.9},{x:82.3,z:45.1},{x:62.1,z:56.3},{x:41.9,z:67.5},{x:21.6,z:78.7},{x:1.4,z:89.9},{x:-18.9,z:101.1},{x:-39.1,z:112.3},
      {x:-59.4,z:123.5},{x:-79.6,z:134.7},{x:-99.9,z:145.9},{x:-120.1,z:157.1},{x:-140.3,z:168.3},{x:-160.6,z:179.5},{x:-181.2,z:189.8},{x:-204,z:193.1},
      {x:-225.8,z:186.2},{x:-242.2,z:170.2},{x:-251.5,z:149},{x:-257.8,z:126.8},{x:-255.9,z:103.9},{x:-247.1,z:82.6},{x:-234.8,z:63},{x:-222.5,z:43.5},
      {x:-210.1,z:23.9},{x:-197.8,z:4.3},{x:-185.5,z:-15.3},{x:-173.1,z:-34.9},{x:-157.9,z:-51.9},{x:-137.1,z:-62.2},{x:-116.1,z:-71.7},{x:-95,z:-81.2},
      {x:-73.9,z:-90.8},{x:-52.2,z:-98.4},{x:-30.3,z:-92.4},{x:-15.8,z:-74.9},{x:-14.2,z:-52.1},{x:-26.2,z:-32.8},{x:-47.3,z:-24.3},{x:-70.2,z:-21.1},
      {x:-93.2,z:-18},{x:-115.6,z:-13},{x:-133.7,z:1},{x:-145.8,z:20.7},{x:-157.9,z:40.4},{x:-170,z:60.2},{x:-182,z:79.9},{x:-187.3,z:101.2},
      {x:-170.9,z:116.4},{x:-148.4,z:117.9},{x:-129.1,z:105.5},{x:-115.5,z:86.9},{x:-98.8,z:71},{x:-78.3,z:60.3},{x:-57.2,z:50.7},{x:-36.1,z:41.2},
      {x:-15,z:31.7},{x:6,z:22.2},{x:27.1,z:12.7},{x:47,z:1},{x:61.2,z:-17.2},{x:74,z:-36.4},{x:72.8,z:-57.9},{x:54.8,z:-71.9},
      {x:50.6,z:-93.6},{x:63.4,z:-112.8},{x:78.2,z:-130.4},{x:98.6,z:-141.1},{x:121.3,z:-145.4},{x:144.2,z:-148.6},{x:167.1,z:-151.8},{x:190.1,z:-154.9},
      {x:213,z:-158.1},{x:235.9,z:-161.3},{x:258.8,z:-164.4},{x:281.7,z:-167.6},{x:304.6,z:-170.8},{x:327.3,z:-170.4},{x:343.1,z:-154.2},{x:343.5,z:-131.2},
      {x:338.2,z:-108.9},{x:324.4,z:-90.5},{x:305,z:-78},{x:284.8,z:-66.8},{x:264.6,z:-55.6},{x:244.3,z:-44.4},{x:224.1,z:-33.3},{x:203.8,z:-22.1},
      {x:183.6,z:-10.9},{x:163.3,z:0.3},{x:143.1,z:11.5},{x:122.8,z:22.7},
    ],
  },
  balaton_park: {
    id: 'balaton_park',
    name: 'Balaton Park Circuit',
    gpHashtag: '#HungarianGP',
    countryCode: 'HU',
    countryLabel: 'HUNGARY',
    flagEmoji: '🇭🇺',
    weatherTempC: 25,
    lightingMode: 'daylight',
    trackWidth: 14.5,
    officialLengthKm: 4.075,
    turnsCount: 17,
    direction: 'counter-clockwise',
    gpsCoordsLabel: '47.0019° N, 18.2039° E',
    terrainStyle: 'tuscany',
    kerbPalette: ['#dc2626', '#f8fafc', '#15803d'],
    sponsorNames: ['HUNGARY', 'PIRELLI', 'brembo', 'MICHELIN', 'DHL', 'MOTOGP'],
    pitLane: { entryT: 0.905, exitT: 1.042, lengthM: 395 },
    sectorSplits: [0.31, 0.65],
    elevationProfile: [
      { t: 0.0, elevM: 0.0 },
      { t: 0.35, elevM: 0.9 },
      { t: 0.72, elevM: 1.2 },
      { t: 1.0, elevM: 0.0 },
    ],
    landmarks: ['balaton_lake_stands', 'balaton_paddock_wing'],
    corners: [
      { number: 1, name: 'T1 Braking', t: 0.130, direction: 'R' },
      { number: 2, name: 'T2 Hairpin', t: 0.167, direction: 'L' },
      { number: 4, name: 'T4 Exit', t: 0.243, direction: 'L' },
      { number: 5, name: 'T5 Hairpin', t: 0.411, direction: 'R' },
      { number: 6, name: 'T6 Split Left', t: 0.438, direction: 'L' },
      { number: 7, name: 'T7 Split Right', t: 0.466, direction: 'R' },
      { number: 9, name: 'T9 Chicane In', t: 0.605, direction: 'L' },
      { number: 10, name: 'T10 Chicane Out', t: 0.616, direction: 'R' },
      { number: 11, name: 'T11 South Hairpin', t: 0.661, direction: 'L' },
      { number: 12, name: 'T12 Left', t: 0.744, direction: 'L' },
      { number: 13, name: 'T13 Right', t: 0.759, direction: 'R' },
      { number: 15, name: 'T15 Cut-In', t: 0.909, direction: 'R' },
      { number: 17, name: 'Final Corner', t: 0.952, direction: 'L' },
    ],
    // Exact 2025/2026 FIM Grade A MotoGP Balaton Park silhouette (Balaton_Park_Circuit_layout_(motorcycle_racing).svg)
    waypoints: [
      {x:79.8,z:-155.8},{x:58.9,z:-155.8},{x:38,z:-155.8},{x:17,z:-155.8},{x:-3.9,z:-155.9},{x:-24.9,z:-155.9},{x:-45.8,z:-155.9},{x:-66.7,z:-155.9},
      {x:-87.7,z:-155.9},{x:-108.6,z:-155.9},{x:-129.6,z:-156},{x:-150.5,z:-156.1},{x:-171.4,z:-156.1},{x:-192.4,z:-156.2},{x:-206.1,z:-168.5},{x:-192.3,z:-182.7},
      {x:-173.8,z:-192.5},{x:-156,z:-203.3},{x:-153.3,z:-222.9},{x:-170.1,z:-233.2},{x:-191.1,z:-233.2},{x:-211.8,z:-231.1},{x:-230.4,z:-221.7},{x:-243.6,z:-205.7},
      {x:-252.6,z:-186.8},{x:-260.9,z:-167.6},{x:-266.2,z:-147.5},{x:-259.4,z:-128.2},{x:-243,z:-115.9},{x:-222.3,z:-113.2},{x:-201.4,z:-113},{x:-180.4,z:-113},
      {x:-159.5,z:-113},{x:-138.5,z:-112.9},{x:-117.6,z:-112.9},{x:-96.7,z:-112.9},{x:-75.7,z:-112.9},{x:-54.8,z:-112.8},{x:-33.8,z:-112.8},{x:-12.9,z:-112.8},
      {x:8,z:-112.8},{x:29,z:-112.7},{x:49.9,z:-112.7},{x:70.9,z:-112.7},{x:91.7,z:-111.7},{x:100.6,z:-95},{x:93.3,z:-75.4},{x:90.1,z:-55},
      {x:99.2,z:-36.4},{x:111.5,z:-19.5},{x:123.3,z:-2.2},{x:122.4,z:18.5},{x:119.6,z:39.3},{x:116.4,z:60},{x:113,z:80.7},{x:109.5,z:101.3},
      {x:99.9,z:118.3},{x:84.3,z:132.3},{x:68.8,z:146.3},{x:53.5,z:160.6},{x:38.2,z:174.9},{x:22.8,z:189.1},{x:7.4,z:203.3},{x:-7.9,z:217.6},
      {x:-23.3,z:231.8},{x:-37.8,z:246.7},{x:-30.6,z:264.9},{x:-37.7,z:282},{x:-54.9,z:293.9},{x:-72.2,z:305.8},{x:-89.1,z:318},{x:-93,z:337.5},
      {x:-76.8,z:348.8},{x:-58.4,z:340.4},{x:-42.2,z:327.1},{x:-26.1,z:313.8},{x:-10,z:300.4},{x:6.1,z:287},{x:22.2,z:273.6},{x:38.3,z:260.2},
      {x:54.3,z:246.7},{x:56,z:229.6},{x:59.8,z:215.4},{x:78.7,z:206.3},{x:97.4,z:196.9},{x:114.8,z:185.5},{x:127.9,z:169.2},{x:138.6,z:151.2},
      {x:147.3,z:132.2},{x:154.9,z:112.6},{x:161.6,z:92.8},{x:166.9,z:72.6},{x:170,z:51.9},{x:171.9,z:31},{x:172.2,z:10.1},{x:172.2,z:-10.9},
      {x:172.2,z:-31.8},{x:172.2,z:-52.7},{x:173.2,z:-73.6},{x:191.1,z:-80.8},{x:201,z:-94.8},{x:199,z:-115.6},{x:196.1,z:-136.4},{x:184.3,z:-150.3},
      {x:163.5,z:-152.9},{x:142.6,z:-154.6},{x:121.7,z:-155.6},{x:100.8,z:-155.8},
    ],
  },
};
