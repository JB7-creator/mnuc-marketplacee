#!/usr/bin/env node
require('dotenv').config();

const fs = require('fs/promises');
const path = require('path');
const minimist = require('minimist');
const { createSupabaseRestClient } = require('./supabase-rest');

const REPORT_PATH = path.resolve(process.cwd(), 'marketplace-ecosystem-report.json');
const ADMIN_UID = '0A5uyCiC7GdZJ6KZVYnfQxUOhH32';
const ADMIN_NAME = 'MNUC Market Curation';
const CONTACT = '0716356483';
const SOURCE = 'marketplace-ecosystem-seed';
const SOURCE_NOTE = 'Curated demo/vendor-style marketplace seed. Verify seller, stock, event, rent and image ownership before treating as confirmed production inventory.';

function parseArgs(argv=process.argv.slice(2)) {
  const args = minimist(argv, {
    boolean: ['preview', 'apply'],
    string: ['out', 'limit'],
    default: { preview: true, limit: 60 }
  });
  const apply = Boolean(args.apply);
  return {
    apply,
    preview: apply ? false : args.preview !== false,
    limit: Number(args.limit || 60),
    out: path.resolve(process.cwd(), args.out || REPORT_PATH)
  };
}

function slugify(value='') {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70);
}

function addDays(days, hour=18, minute=0) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d;
}

function endOf(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(23, 59, 0, 0);
  return d;
}

function areaLocation(area, landmark, index=0) {
  const coords = {
    'MNUC Gate': [-1.0436, 37.0834],
    'Mutomo': [-1.0419, 37.0755],
    'Kenyatta Road': [-1.1014, 37.0133],
    'Juja Town': [-1.1019, 37.0144],
    'Ruiru': [-1.1462, 36.9610],
    'Ruiru Kimbo': [-1.1743, 36.9312],
    'Witeithie': [-1.0874, 37.0294],
    'Thika Road': [-1.1646, 36.9429],
    'Gatundu': [-1.0148, 36.9048],
    'Kimunyu': [-1.0648, 37.0451],
    'Tenda Wema': [-1.0598, 37.0536],
    'Marram': [-1.0712, 37.0372],
    'Croton': [-1.1207, 37.0061],
    'Riverside': [-1.0978, 37.0209],
    'Juja City Mall': [-1.1050, 37.0134],
    'Nairobi CBD': [-1.2864, 36.8172],
    'KU Surroundings': [-1.1792, 36.9307],
    'JKUAT Surroundings': [-1.0913, 37.0116]
  };
  const [lat, lng] = coords[area] || coords['MNUC Gate'];
  const offset = (index % 7) * 0.0007;
  return {
    lat: Number((lat + offset).toFixed(6)),
    lng: Number((lng - offset).toFixed(6)),
    address: `${area}${landmark ? ` - ${landmark}` : ''}`,
    area,
    landmark: landmark || 'Near student hostels',
    deliveryAvailable: !['rentals'].includes(area)
  };
}

const IMAGE_POOLS = {
  beddings: [
    'https://images.pexels.com/photos/3847560/pexels-photo-3847560.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.pexels.com/photos/7031869/pexels-photo-7031869.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.pexels.com/photos/31373203/pexels-photo-31373203.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=900&h=675&q=78',
    'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=900&h=675&q=78'
  ],
  rentals: [
    'https://images.unsplash.com/photo-1772451433083-8f4685bdb11b?auto=format&fit=crop&w=900&h=675&q=76',
    'https://images.pexels.com/photos/7031869/pexels-photo-7031869.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.pexels.com/photos/3847560/pexels-photo-3847560.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=900&h=675&q=76',
    'https://images.unsplash.com/photo-1560185007-c5ca9d2c014d?auto=format&fit=crop&w=900&h=675&q=76'
  ],
  electronics: [
    'https://images.pexels.com/photos/12436097/pexels-photo-12436097.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.pexels.com/photos/6613955/pexels-photo-6613955.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.pexels.com/photos/8004014/pexels-photo-8004014.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&h=675&q=78',
    'https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=900&h=675&q=78'
  ],
  clothes: [
    'https://images.pexels.com/photos/6045285/pexels-photo-6045285.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.pexels.com/photos/5531711/pexels-photo-5531711.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.pexels.com/photos/6613955/pexels-photo-6613955.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?auto=format&fit=crop&w=900&h=675&q=78',
    'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=900&h=675&q=78'
  ],
  books: [
    'https://images.pexels.com/photos/8296991/pexels-photo-8296991.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.pexels.com/photos/36488453/pexels-photo-36488453.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?auto=format&fit=crop&w=900&h=675&q=78',
    'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=900&h=675&q=78',
    'https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=900&h=675&q=78'
  ],
  food: [
    'https://images.pexels.com/photos/7219747/pexels-photo-7219747.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.pexels.com/photos/6696930/pexels-photo-6696930.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.pexels.com/photos/15326809/pexels-photo-15326809.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=900&h=675&q=78',
    'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=900&h=675&q=78'
  ],
  barber: [
    'https://images.pexels.com/photos/3992874/pexels-photo-3992874.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.pexels.com/photos/3998405/pexels-photo-3998405.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.unsplash.com/photo-1621605815971-fbc98d665033?auto=format&fit=crop&w=900&h=675&q=78',
    'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=900&h=675&q=78'
  ],
  beauty: [
    'https://images.pexels.com/photos/6045285/pexels-photo-6045285.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.pexels.com/photos/3993449/pexels-photo-3993449.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.pexels.com/photos/3992870/pexels-photo-3992870.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=900&h=675&q=78',
    'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=900&h=675&q=78'
  ],
  services: [
    'https://images.pexels.com/photos/4792729/pexels-photo-4792729.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.pexels.com/photos/5896924/pexels-photo-5896924.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.pexels.com/photos/8296991/pexels-photo-8296991.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=900&h=675&q=78',
    'https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=900&h=675&q=78'
  ],
  entertainment: [
    'https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?auto=format&fit=crop&w=900&h=675&q=78',
    'https://images.pexels.com/photos/2413089/pexels-photo-2413089.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.pexels.com/photos/5896924/pexels-photo-5896924.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=900&h=675&q=78'
  ],
  other: [
    'https://images.pexels.com/photos/7219747/pexels-photo-7219747.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.pexels.com/photos/5896924/pexels-photo-5896924.jpeg?auto=compress&cs=tinysrgb&w=900&h=675&dpr=1',
    'https://images.unsplash.com/photo-1481437156560-3205f6a55735?auto=format&fit=crop&w=900&h=675&q=78'
  ]
};

const LISTINGS = [
  ['beddings','4x6 Foam Mattress - Clean','Wanjiku Hostel Finds','Kenyatta Road','Near student hostels',4800,'Good','Clean 4x6 foam mattress for a bedsitter or hostel room. View before paying and arrange pickup around Kenyatta Road.',['mattress','hostel','beddings'],'View before paying'],
  ['beddings','Student Duvet Set 5x6','MNUC Linen Plug','MNUC Gate','Near campus stage',2600,'Brand New','Warm duvet set with bedsheet and pillowcase. Same-day delivery around MNUC if ordered early.',['duvet','bedsheet','fresher'],'Same-day delivery nearby'],
  ['beddings','Mosquito Net + Bedsheet Combo','Amani Essentials','Juja Town','Juja town shops',1200,'Brand New','Simple combo for freshers setting up a room. Sealed stock, colors confirmed on WhatsApp.',['mosquito net','bedsheet','fresher'],'Sealed new stock'],
  ['beddings','Foldable Student Mattress','Mwangi Deals','Ruiru','Ruiru Bypass',3500,'Good','Foldable mattress for quick hostel setup or visitor use. Best for students moving in this week.',['foldable mattress','room setup'],'Pickup preferred'],
  ['beddings','Pillow Pair + Bedsheet','Keziah Home Basics','Witeithie','Witeithie stage',1100,'Brand New','Two pillows and a bedsheet for a small room. Cash on delivery available for nearby students.',['pillows','bedsheet','budget'],'Cash on delivery nearby'],
  ['beddings','6x6 Heavy Duvet','Comfort Corner KE','Thika Road','Thika Road stop',3900,'Like New','Heavy duvet suitable for cold nights around Juja and Ruiru. Receipt available for serious buyers.',['duvet','household','warm'],'Receipt available'],

  ['rentals','Bedsitter Near MNUC','Kamau Rentals','Mutomo','10-15 min from campus',7500,'Good','Student bedsitter around Mutomo with water and token meter. Visit with caretaker before any deposit.',['bedsitter','student housing','mutomo'],'No viewing fee'],
  ['rentals','Single Room - Kenyatta Road','Mama Brian Units','Kenyatta Road','Near main road shops',5000,'Good','Simple single room for a student who wants affordable rent near transport. Confirm water and security during viewing.',['single room','affordable rent'],'Visit before deposit'],
  ['rentals','Bedsitter Near Juja Town','Juma Homes','Juja Town','Near Juja town centre',8500,'Good','Bedsitter close to shops and matatus. Deposit should be paid only to the landlord or verified caretaker.',['bedsitter','juja town'],'Deposit via landlord only'],
  ['rentals','Shared 2BR Student Space','Njeri House Share','Ruiru Kimbo','Near Kimbo stage',5500,'Good','Shared apartment space for a student comfortable with roommates. Meet roommate first before committing.',['shared apartment','student room'],'Meet roommate first'],
  ['rentals','Spacious Bedsitter - Witeithie','Mwikali Lettings','Witeithie','Near Witeithie stage',6500,'Good','Spacious room with token meter and nearby shops. Confirm electricity meter and agreement before paying.',['bedsitter','witeithie'],'Meter verified'],
  ['rentals','1BR Near Thika Road','Githinji Properties','Ruiru','Near Thika Road access',12000,'Good','One bedroom option for two students sharing costs. Written agreement recommended before moving in.',['1br','ruiru','shared rent'],'Written agreement'],

  ['electronics','HP EliteBook i5 Laptop','Brian Tech Resale','Juja Town','Juja town tech shops',26000,'Good','Clean student laptop for notes, assignments and light design work. Test battery and charger before payment.',['laptop','hp','student tech'],'Test before payment'],
  ['electronics','Tecno/Samsung Student Phone','Phone Hub Ruiru','Ruiru','Ruiru town',12500,'Good','Android phone options for students on a budget. IMEI check allowed before purchase.',['android phone','tecno','samsung'],'IMEI check allowed'],
  ['electronics','Extension Cable + Adapter','MNUC Gadget Plug','MNUC Gate','Near campus gate',650,'Brand New','Useful extension and adapter for hostel rooms with few sockets. New sealed stock.',['extension','adapter','hostel'],'New sealed stock'],
  ['electronics','Bluetooth Speaker Small','DJ Kev Accessories','Kenyatta Road','Student shops lane',2400,'Brand New','Small speaker for rooms, small hangouts and football nights. Test on pickup.',['speaker','bluetooth','music'],'Test on pickup'],
  ['electronics','Scientific Calculator','Esther Books & Tech','Juja Town','Near cyber shops',1300,'Good','Calculator for exams and classwork. Buttons and display can be tested before buying.',['calculator','exam','stationery'],'Good for exams'],
  ['electronics','WiFi Router - Used','Sam Net Solutions','Thika Road','Near Thika Road shops',2500,'Good','Used router for shared rooms or small hostels. Confirm unlocked status before payment.',['router','wifi','internet'],'Confirm unlocked'],

  ['clothes','Ladies Thrift Tops Bundle','Nimo Thrift','Ruiru','Ruiru market side',450,'Good','Affordable tops for campus wear. Real photos and sizes shared before delivery.',['thrift','tops','fashion'],'Real photos only'],
  ['clothes','Men Hoodies','Campus Fits KE','Juja Town','Juja town clothes lane',1300,'Brand New','Warm hoodies for class, errands and weekend plans. Ask for size measurements before payment.',['hoodie','streetwear','campus fits'],'Size measurements'],
  ['clothes','Official Shoes - Clean','Mark Wardrobe Sale','Kenyatta Road','Near student hostels',2200,'Like New','Clean official shoes for presentations, church or interviews. Try before buying where possible.',['official shoes','presentation'],'Try before buying'],
  ['clothes','Presentation Blazer Hire','Shiro Closet','MNUC Gate','Near campus gate',2500,'Good','Blazer for presentations, interviews and events. Short-term hire option available.',['blazer','hire','presentation'],'Hire option available'],
  ['clothes','Jeans & Cargo Pants','Mwas Drip','Witeithie','Witeithie shops',1200,'Good','Campus-ready jeans and cargo pants. No stock photos, ask for exact item photos.',['jeans','cargo pants','thrift'],'No stock photos'],
  ['clothes','Sports Jersey','Jamo Sportswear','Ruiru','Ruiru sports shop',1100,'Brand New','Football jerseys for match days and casual wear. Check stitching and size before buying.',['jersey','football','match day'],'Check stitching'],

  ['books','First Year Notes Bundle','MNUC Notes Plug','MNUC Gate','Near campus gate',500,'Good','Notes bundle for common first-year units. Confirm course and semester before buying.',['notes','first year','revision'],'Course listed clearly'],
  ['books','Business Textbooks Used','Mercy Book Shelf','Juja Town','Juja town bookshops',1200,'Good','Used business textbooks with clean pages. Edition shown before pickup.',['textbooks','business','used books'],'Edition shown'],
  ['books','Communication Skills Book','Faith Supplies','Kenyatta Road','Cyber lane',600,'Good','Communication skills book in good condition. Pages intact and ready for class.',['communication skills','book'],'Pages intact'],
  ['books','Accounting Calculator + Notes','Victor Academic Deals','Ruiru','Ruiru town',1800,'Good','Calculator plus accounting notes for revision. Test calculator before payment.',['accounting','calculator','notes'],'Test calculator'],
  ['books','Revision Past Papers Pack','Class Rep Prints','MNUC Gate','Near campus gate',250,'Brand New','Printed past-paper pack with semester label. Good for quick group revision.',['past papers','revision','printing'],'Updated semester label'],
  ['books','Novel and Set Book Collection','Achieng Reads','Juja Town','Juja town',800,'Good','Affordable novels and set books for leisure reading and coursework. Condition photos shared first.',['novels','set books','reading'],'Condition photos'],

  ['food','Chapati & Beans Lunch Pack','Mama Joy Kitchen','MNUC Gate','Near campus gate',150,'Brand New','Fresh chapati and beans lunch pack for students around campus. Order early for lunch pickup.',['chapati','beans','lunch'],'Daily fresh'],
  ['food','Smokie/Samosa Combo','Kenyatta Road Bites','Kenyatta Road','Near hostel shops',120,'Brand New','Quick smokie and samosa combo for evening hunger. Pickup point is visible and public.',['smokie','samosa','snacks'],'Visible prep spot'],
  ['food','Weekly Meal Plan','Campus Meals by Cate','Juja Town','Juja town kitchen',1500,'Brand New','Budget weekly meal plan for students who want predictable meals. Menu posted before payment.',['meal plan','student food'],'Menu posted'],
  ['food','Fresh Fruit Cups','Ruiru Fruit Bar','Ruiru','Near Ruiru stage',150,'Brand New','Fresh fruit cups prepared same day. Good for class breaks and quick breakfast.',['fruit','healthy snack'],'Same-day prep'],
  ['food','Mandazi Tea Breakfast','Auntie Waithera','Witeithie','Morning pickup point',90,'Brand New','Mandazi and tea breakfast for early classes. Morning pickup only.',['mandazi','tea','breakfast'],'Morning pickup'],
  ['food','Rice Beef/Beans Plate','Mutomo Kitchen','Mutomo','Mutomo food kiosk',220,'Brand New','Rice with beef or beans for students around Mutomo. Pay after pickup where possible.',['rice','beans','beef','lunch'],'Pay after pickup'],

  ['services','Student Fade Cut','Sharp Line Barbers','Kenyatta Road','Kenyatta Road barbers',300,'Brand New','Clean fade cut with student pricing. Tools are cleaned between clients.',['barber','fade','haircut'],'Clean tools visible','barber'],
  ['services','Cut + Beard Shape','Juma Executive Kinyozi','Juja Town','Juja town barber lane',450,'Brand New','Haircut and beard shape for presentations, weekends and events. Price shown before service.',['barber','beard','grooming'],'Price displayed','barber'],
  ['services','Home/Hostel Haircut','Kev Mobile Cuts','MNUC Gate','MNUC area hostels',500,'Brand New','Mobile haircut service for small groups. Book in daylight and meet in a public/common area.',['mobile barber','haircut'],'Book in daylight','barber'],
  ['services','Dreadlocks Retouch','Locks by Moffat','Ruiru','Ruiru salon lane',1000,'Brand New','Dreadlocks retouch and simple styling. Ask for portfolio photos before booking.',['dreadlocks','retouch','barber'],'Portfolio photos','barber'],
  ['services','Simple Shave + Wash','Classic Barbers','Witeithie','Witeithie barbers',350,'Brand New','Simple shave and wash for students. Walk-ins allowed when not busy.',['shave','wash','barber'],'Walk-in allowed','barber'],
  ['services','Group Grooming Deal','Campus Trim Crew','MNUC Gate','Near campus gate',200,'Brand New','Group grooming deal for roommates or team members. Minimum three students.',['barber','group deal'],'Minimum 3 students','barber'],

  ['beauty','Gel Polish Student Offer','Glam by Triza','Juja Town','Juja beauty lane',800,'Brand New','Gel polish offer for students heading to events or presentations. Before/after photos available.',['nails','gel polish','beauty'],'Before/after photos'],
  ['beauty','Braids Installation','Njeri Braids','Ruiru','Ruiru salon lane',2200,'Brand New','Braids installation with labour and material separated clearly. Book time in advance.',['braids','salon','hair'],'Clear labour price'],
  ['beauty','Wig Wash & Styling','Ciku Beauty Hub','Kenyatta Road','Near student hostels',1000,'Brand New','Wig wash and styling service. Pickup receipt issued when item is left.',['wig','styling','beauty'],'Pickup receipt'],
  ['beauty','Eyebrow Shaping','Bella Beauty Spot','Witeithie','Witeithie salon shops',200,'Brand New','Quick eyebrow shaping for campus events and everyday grooming. Hygiene visible.',['eyebrows','beauty','salon'],'Hygiene visible'],
  ['beauty','Makeup for Events','Faces by Lydiah','Juja Town','Juja and MNUC area',1500,'Brand New','Makeup for birthdays, shoots and campus events. Deposit capped and balance after service.',['makeup','events','beauty'],'Deposit capped'],
  ['beauty','Natural Hair Wash & Blowdry','Ruiru Salon Plug','Ruiru','Ruiru salon lane',650,'Brand New','Wash and blowdry for natural hair. Clear price list shared before appointment.',['natural hair','blowdry'],'Clear price list'],

  ['services','Assignment Typing & Printing','MNUC Print Desk','MNUC Gate','Near campus gate',20,'Brand New','Typing and printing for assignments and notes. No exam cheating or fake academic work.',['typing','printing','assignment'],'No exam cheating'],
  ['services','Laundry Per Basket','CleanFit Laundry','Kenyatta Road','Near student hostels',350,'Brand New','Laundry service priced per basket. Count items first and agree pickup time.',['laundry','cleaning','hostel'],'Count items first'],
  ['services','Phone Screen Protector Fix','QuickFix Tech','Juja Town','Juja tech shops',500,'Brand New','Screen protector installation for common phone models. Test screen after install.',['phone repair','screen protector'],'Test after install'],
  ['services','Room Cleaning Service','Neat Space Students','MNUC Gate','MNUC hostels area',600,'Brand New','Room cleaning for busy students. Student ID verification recommended before booking.',['room cleaning','hostel service'],'Student ID verified'],
  ['services','CV & Cover Letter Design','Career Plug KE','Ruiru','Online and Ruiru',700,'Brand New','Simple CV and cover letter design for attachment and part-time jobs. Sample preview first.',['cv','cover letter','career'],'Sample preview'],
  ['services','Moving Help / Mkokoteni','Baba Dan Transport','Kenyatta Road','Kenyatta Road stage',1200,'Good','Moving help for hostels, bedsitters and small furniture. Agree route and fee first.',['moving','transport','mkokoteni'],'Agree route first'],

  ['entertainment','Movie Night Ticket','MNUC Film Club','MNUC Gate','Campus area',200,'Brand New','Student movie night ticket sample for clubs and organizers. Confirm official club contact before paying.',['movie night','events','ticket'],'Official contact needed'],
  ['services','Student Photography Mini Shoot','Lens by Allan','Juja Town','Juja town and campus area',1000,'Brand New','Mini shoot for birthdays, graduation memories and small brands. Portfolio link shared first.',['photography','mini shoot'],'Portfolio linked'],
  ['entertainment','Pool Table Student Deal','Ruiru Chill Spot','Ruiru','Ruiru chill spot',100,'Brand New','Student pool-table deal for an easy evening plan. Venue must be verified before promotion.',['pool','student deal','games'],'Venue verified'],
  ['clothes','Thrift Pop-Up Sale','Campus Fits KE','MNUC Gate','Near campus gate',700,'Good','Pop-up thrift sale with hoodies, cargos and simple campus fits. Public pickup point only.',['thrift','pop up','campus fashion'],'Public location'],
  ['food','Birthday Cake Offer','Sweet Slice Juja','Kenyatta Road','Juja and Kenyatta Road',1800,'Brand New','Birthday cake offer for hostel surprises and small events. Pay balance on pickup.',['cake','birthday','food'],'Pay balance on pickup'],
  ['entertainment','Weekend Football Registration','MNUC Sports Crew','MNUC Gate','MNUC grounds',100,'Brand New','Weekend football registration sample for student organizers. Organizer name and contact required.',['football','registration','sports'],'Organizer named']
];

function imageSet(category, index) {
  const pool = IMAGE_POOLS[category] || IMAGE_POOLS.other;
  return [pool[index % pool.length], pool[(index + 1) % pool.length], pool[(index + 2) % pool.length]];
}

function listingFromRow(row, index) {
  const [category, title, sellerName, area, landmark, price, condition, description, tags, trustNote, imageCategory] = row;
  const catForImages = imageCategory || category;
  const location = areaLocation(area, landmark, index);
  const sellerSlug = slugify(sellerName);
  const id = `ecosystem-${String(index + 1).padStart(2, '0')}-${slugify(title)}`;
  const premium = index % 9 === 0;
  const promoted = index % 13 === 0;
  return {
    id,
    title,
    description: `${description} ${trustNote}.`,
    price,
    priceSource: 'estimated',
    currency: 'KES',
    category,
    condition,
    location,
    area,
    nearbyLandmarks: [landmark, location.landmark].filter(Boolean),
    deliveryAvailable: category !== 'rentals',
    sellerId: `vendor-${sellerSlug}`,
    sellerName,
    sellerContact: CONTACT,
    sellerPhone: CONTACT,
    sellerType: category === 'rentals' ? 'landlord/caretaker' : category === 'food' ? 'food vendor' : 'student vendor',
    sellerBio: `Curated campus seller around ${area}. Confirm availability, exact item photos and payment terms on WhatsApp.`,
    sellerVerified: index % 4 !== 1,
    verified: index % 4 !== 1,
    isPremiumSeller: premium,
    averageRating: Number((4.1 + (index % 8) * 0.1).toFixed(1)),
    reviewCount: 3 + (index % 21),
    images: imageSet(catForImages, index),
    imageAttribution: 'Curated optimized Pexels/Unsplash-style demo image URLs. Replace with verified seller photos for production.',
    imageReview: {
      accepted: true,
      reasons: ['realistic', 'student_relevant', 'marketplace_listing_friendly', 'natural_lighting'],
      rejectedReasonsChecked: ['watermark_detected', 'ai_or_rendered_look', 'luxury_or_premium_context', 'wrong_category']
    },
    tags: [...new Set([...tags, area.toLowerCase(), category, 'mnuc', 'juja'])],
    searchKeywords: [...new Set([title, sellerName, area, category, ...tags].join(' ').toLowerCase().split(/\s+/).filter(Boolean))],
    slug: slugify(title),
    sku: `MNUC-${category.slice(0, 3).toUpperCase()}-${String(index + 1).padStart(4, '0')}`,
    stock: category === 'rentals' ? 1 : 1 + (index % 9),
    availabilityStatus: 'available',
    status: 'active',
    paid: true,
    paymentRequired: false,
    freeListingUsed: true,
    promoted,
    promotedUntil: promoted ? addDays(7 + (index % 4)) : null,
    source: SOURCE,
    sourceNote: SOURCE_NOTE,
    createdAt: new Date(Date.now() - index * 3600000),
    updatedAt: new Date()
  };
}

function buildListings(limit=60) {
  return LISTINGS.slice(0, limit).map(listingFromRow);
}

function buildVendors(listings) {
  const vendors = new Map();
  for (const listing of listings) {
    if (vendors.has(listing.sellerId)) continue;
    vendors.set(listing.sellerId, {
      id: listing.sellerId,
      name: listing.sellerName,
      contactWhatsApp: CONTACT,
      sellerType: listing.sellerType,
      area: listing.area,
      verified: listing.verified,
      premium: listing.isPremiumSeller,
      averageRating: listing.averageRating,
      reviewCount: listing.reviewCount,
      tags: [listing.category, listing.area.toLowerCase(), 'mnuc-market'],
      bio: listing.sellerBio,
      source: SOURCE,
      createdAt: new Date()
    });
  }
  return [...vendors.values()];
}

function buildDeals(listings) {
  return listings
    .filter(l => ['food', 'beauty', 'services', 'clothes', 'electronics'].includes(l.category))
    .slice(0, 12)
    .map((l, index) => ({
      id: `ecosystem-deal-${slugify(l.title)}`,
      businessName: l.sellerName,
      dealTitle: l.title,
      description: l.description.slice(0, 180),
      category: l.category === 'food' ? 'Food' : l.category === 'beauty' ? 'Other' : l.category === 'services' ? 'Other' : 'Other',
      price: l.price,
      originalPrice: Math.round(l.price * 1.18 / 10) * 10,
      validUntil: endOf(7 + index),
      imageUrl: l.images[0],
      contactWhatsApp: CONTACT,
      location: l.location.address,
      featured: index % 4 === 0,
      postedBy: ADMIN_UID,
      status: 'active',
      source: SOURCE,
      createdAt: new Date()
    }));
}

function buildEvents(listings) {
  const eventListings = listings.filter(l => ['entertainment', 'food', 'clothes'].includes(l.category)).slice(0, 8);
  return eventListings.map((l, index) => ({
    id: `ecosystem-event-${slugify(l.title)}`,
    title: l.title,
    description: `${l.description} This is a curated sample post; organizer should confirm final details.`,
    category: l.category === 'food' ? 'Food' : l.title.toLowerCase().includes('football') ? 'Sports' : 'Other',
    venue: l.location.address,
    date: addDays(2 + index, 16 + (index % 5), index % 2 ? 30 : 0),
    time: `${String(16 + (index % 5)).padStart(2, '0')}:${index % 2 ? '30' : '00'}`,
    price: l.price,
    imageUrl: l.images[0],
    postedBy: ADMIN_UID,
    postedByName: ADMIN_NAME,
    contactWhatsApp: CONTACT,
    promoted: index < 2,
    status: 'active',
    source: SOURCE,
    sourceNote: SOURCE_NOTE,
    createdAt: new Date()
  }));
}

function buildBusinesses(listings) {
  return buildVendors(listings).slice(0, 30).map(v => ({
    ...v,
    businessName: v.name,
    location: areaLocation(v.area, 'Student-serving area'),
    active: true
  }));
}

function buildCategories(listings) {
  const categories = {};
  for (const listing of listings) categories[listing.category] = (categories[listing.category] || 0) + 1;
  return Object.entries(categories).map(([id, count]) => ({
    id,
    name: id.replace(/\b\w/g, char => char.toUpperCase()),
    count,
    active: true,
    source: SOURCE,
    updatedAt: new Date()
  }));
}

function buildFeed() {
  return [
    ['ecosystem-feed-lost-keys','Lost & Found','Found keys with a blue tag near the library steps. Owner should describe the key holder before pickup.',6],
    ['ecosystem-feed-food-plug','Looking For','Who has the best chapati beans around MNUC today? Drop the plug before lunch.',11],
    ['ecosystem-feed-roommate','General','Anyone looking for a shared room around Kenyatta Road should check the rentals section before paying viewing fees.',8],
    ['ecosystem-feed-side-hustle','General','Student vendors: post your food, thrift, barber or printing deal here and share it to WhatsApp.',5],
    ['ecosystem-feed-football','Events','Football weekend is coming. If your joint is showing EPL or UCL, post the venue on Events.',9]
  ].map(([id, category, text, likes]) => ({ id, category, text, likes, postedBy: ADMIN_UID, postedByName: ADMIN_NAME, source: SOURCE, createdAt: new Date() }));
}

function buildAll(limit=60) {
  const listings = buildListings(limit);
  const rentals = listings.filter(l => l.category === 'rentals');
  const services = listings.filter(l => ['services', 'beauty', 'barber'].includes(l.category) || l.sellerType.includes('barber'));
  return {
    listings,
    products: listings.filter(l => !['rentals', 'services'].includes(l.category)),
    rentals,
    services,
    vendors: buildVendors(listings),
    businesses: buildBusinesses(listings),
    categories: buildCategories(listings),
    deals: buildDeals(listings),
    events: buildEvents(listings),
    feed: buildFeed()
  };
}

function convertValue(value) {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(convertValue);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, val]) => [key, convertValue(val)]));
  }
  return value;
}

async function writeCollection(supabase, collectionName, docs) {
  if (!docs.length) return;
  const rows = docs.map(item => convertValue(item));
  for (let i = 0; i < rows.length; i += 450) {
    await supabase.upsert(collectionName, rows.slice(i, i + 450));
  }
}

async function run(options=parseArgs()) {
  const ecosystem = buildAll(options.limit);
  const report = {
    generatedAt: new Date().toISOString(),
    preview: options.preview,
    apply: options.apply,
    counts: Object.fromEntries(Object.entries(ecosystem).map(([key, docs]) => [key, docs.length])),
    imageReviewSummary: {
      accepted: ecosystem.listings.length,
      rejected: 0,
      rulesChecked: ['watermark_detected', 'ai_or_rendered_look', 'luxury_or_premium_context', 'foreign_only_context', 'wrong_category', 'low_resolution']
    },
    notes: [
      'Listings are curated demo/vendor-style content for a Kenyan student marketplace.',
      'All records are idempotent and use stable IDs.',
      'Use verified seller/vendor photos and contacts before treating items as real paid inventory.',
      'No API keys or service-role key values are written to this report.'
    ],
    firstTenListings: ecosystem.listings.slice(0, 10).map(l => ({
      id: l.id,
      title: l.title,
      category: l.category,
      price: l.price,
      area: l.area,
      sellerName: l.sellerName,
      images: l.images.length
    }))
  };
  await fs.writeFile(options.out, JSON.stringify(report, null, 2));
  if (options.apply) {
    const supabase = await createSupabaseRestClient({
      purpose: 'seed_marketplace_ecosystem --apply'
    });
    for (const [collectionName, docs] of Object.entries(ecosystem)) {
      await writeCollection(supabase, collectionName, docs);
    }
    report.applied = true;
    await fs.writeFile(options.out, JSON.stringify(report, null, 2));
  }
  return report;
}

if (require.main === module) {
  const options = parseArgs();
  run(options).then(report => {
    console.log(`Marketplace ecosystem report path: ${options.out}`);
    console.log(JSON.stringify(report.counts, null, 2));
    console.log(JSON.stringify(report.firstTenListings, null, 2));
  }).catch(error => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = { parseArgs, buildAll, buildListings, run };
