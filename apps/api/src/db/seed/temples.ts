/**
 * Temples families can choose for a pooja. Every one is "listed": Amara's
 * team arranges the pooja with the temple's priests, and none is a signed
 * partner yet. Confirm each arrangement before taking real bookings.
 */
export const TEMPLES: {
  name: string;
  deity: string;
  town: { name: string; countryCode: string };
  latitude: number;
  longitude: number;
  description: string;
}[] = [
  {
    name: 'Nallur Kandaswamy Kovil',
    deity: 'Murugan',
    town: { name: 'Jaffna', countryCode: 'LK' },
    latitude: 9.6747,
    longitude: 80.0294,
    description: 'The great Murugan temple of Jaffna, at the heart of Tamil life in the north of Sri Lanka.',
  },
  {
    name: 'Naguleswaram Temple, Keerimalai',
    deity: 'Shiva',
    town: { name: 'Keerimalai', countryCode: 'LK' },
    latitude: 9.8155,
    longitude: 80.0128,
    description: 'An ancient Shiva temple beside the Keerimalai springs, where families perform tharpanam on Aadi Amavasai.',
  },
  {
    name: 'Koneswaram Temple',
    deity: 'Shiva',
    town: { name: 'Trincomalee', countryCode: 'LK' },
    latitude: 8.5826,
    longitude: 81.2457,
    description: 'The clifftop Shiva temple of Trincomalee, one of the five ancient Ishwarams of Sri Lanka.',
  },
  {
    name: 'Thiruketheeswaram Temple',
    deity: 'Shiva',
    town: { name: 'Mannar', countryCode: 'LK' },
    latitude: 8.9497,
    longitude: 79.9306,
    description: 'An ancient Shiva temple near Mannar, where ancestral rites are done at the Palavi tank.',
  },
  {
    name: 'Ramanathaswamy Temple',
    deity: 'Shiva',
    town: { name: 'Rameswaram', countryCode: 'IN' },
    latitude: 9.2881,
    longitude: 79.3174,
    description: 'The great temple of Rameswaram, where families perform pitru tharpanam at Agni Theertham.',
  },
  {
    name: 'Meenakshi Amman Temple',
    deity: 'Meenakshi and Sundareswarar',
    town: { name: 'Madurai', countryCode: 'IN' },
    latitude: 9.9195,
    longitude: 78.1193,
    description: 'The temple of Madurai, dedicated to Meenakshi and Sundareswarar.',
  },
  {
    name: 'Kapaleeshwarar Temple',
    deity: 'Shiva',
    town: { name: 'Chennai', countryCode: 'IN' },
    latitude: 13.0339,
    longitude: 80.2696,
    description: 'The Shiva temple of Mylapore in Chennai.',
  },
  {
    name: 'London Sri Murugan Temple',
    deity: 'Murugan',
    town: { name: 'East Ham', countryCode: 'GB' },
    latitude: 51.5466,
    longitude: 0.047,
    description: 'A Murugan temple in Manor Park, east London, serving the Tamil community in Britain.',
  },
  {
    name: 'Highgatehill Murugan Temple',
    deity: 'Murugan',
    town: { name: 'London', countryCode: 'GB' },
    latitude: 51.5733,
    longitude: -0.1405,
    description: 'A Murugan temple on Archway Road in Highgate, north London.',
  },
  {
    name: 'Sri Mariamman Temple',
    deity: 'Mariamman',
    town: { name: 'Singapore', countryCode: 'SG' },
    latitude: 1.2827,
    longitude: 103.8451,
    description: 'Singapore’s oldest Hindu temple, on South Bridge Road.',
  },
  {
    name: 'Sri Subramaniar Swamy Temple, Batu Caves',
    deity: 'Murugan',
    town: { name: 'Kuala Lumpur', countryCode: 'MY' },
    latitude: 3.2379,
    longitude: 101.684,
    description: 'The cave temple of Murugan north of Kuala Lumpur.',
  },
];
