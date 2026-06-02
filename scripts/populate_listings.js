#!/usr/bin/env node
require('dotenv').config();

const fs = require('fs/promises');
const path = require('path');
const minimist = require('minimist');
const { envValue } = require('./env-utils');
const { createSupabaseRestClient } = require('./supabase-rest');

const DEFAULT_PLACE = 'Mama Ngina University';
const DEFAULT_COORDS = { lat: -1.0436, lng: 37.0834, address: 'Mama Ngina University, Mutomo, Kiambu County, Kenya' };
const DEFAULT_CATEGORIES = ['beddings', 'food', 'entertainment', 'rentals'];
const REPORT_PATH = path.resolve(process.cwd(), 'populate-report.json');
const UNSPLASH_ATTRIBUTION = 'Images from Unsplash require attribution and compliance with Unsplash API terms.';

const CATEGORY_BLUEPRINTS = {
  beddings: {
    terms: ['bedding shop', 'duvet seller', 'student mattress', 'household goods'],
    titles: ['Student bedding starter pack', 'Duvet and bedsheet bundle', 'Foam mattress for hostel rooms'],
    sellers: ['Campus Comfort Beddings', 'Mutomo Student Essentials', 'Kenyatta Road Home Shop'],
    priceRange: [1200, 6500],
    priceType: 'item',
    description: 'High-trust demo advert for student bedding around Mama Ngina University College. Includes practical hostel-room essentials for new and continuing students near Kenyatta Road, Mutomo and Gatundu South.',
    imageQuery: 'student bedding dorm room'
  },
  food: {
    terms: ['restaurant', 'cafe', 'snacks', 'local food'],
    titles: ['Campus lunch offer', 'Fresh snacks and drinks', 'Affordable student meal plan'],
    sellers: ['MNUC Bites Cafe', 'Mutomo Meals Corner', 'Kenyatta Road Snacks'],
    priceRange: [80, 750],
    priceType: 'item',
    description: 'Demo food advert for affordable meals and snacks serving students around MNUC, Kenyatta Road and the Mutomo area. Confirm daily menu, pickup, and delivery before ordering.',
    imageQuery: 'kenyan food lunch'
  },
  entertainment: {
    terms: ['gaming lounge', 'movie shop', 'event venue', 'playstation'],
    titles: ['Gaming session package', 'Movie night setup', 'Weekend entertainment deal'],
    sellers: ['Campus Game Zone', 'Mutomo Movie Hub', 'MNUC Weekend Lounge'],
    priceRange: [150, 2500],
    priceType: 'service',
    description: 'Demo entertainment advert for student-friendly gaming, movie nights, and weekend hangouts near Mama Ngina University College.',
    imageQuery: 'gaming lounge students'
  },
  rentals: {
    terms: ['bedsitter', 'hostel', 'rental room', 'student accommodation'],
    titles: ['Student bedsitter near campus', 'Shared hostel space', 'Affordable rental room'],
    sellers: ['Mutomo Student Rentals', 'Kenyatta Road Hostels', 'Gatundu South Bedsitters'],
    priceRange: [3500, 18000],
    priceType: 'month',
    description: 'Demo rental advert for student accommodation around MNUC, Mutomo and Gatundu South. Confirm rent, deposit, water, electricity, security, transport, and viewing time before paying.',
    imageQuery: 'student apartment room'
  },
  beauty: {
    terms: ['beauty shop', 'cosmetics', 'salon', 'barber'],
    titles: ['Campus beauty essentials', 'Salon and grooming offer', 'Skincare and roll-on bundle'],
    sellers: ['MNUC Beauty Point', 'Mutomo Glam Shop', 'Kenyatta Road Cosmetics'],
    priceRange: [150, 3500],
    priceType: 'item',
    description: 'Demo beauty advert for cosmetics, grooming, skincare and salon essentials available to students around MNUC and Kenyatta Road.',
    imageQuery: 'beauty cosmetics salon products'
  },
  electronics: {
    terms: ['electronics shop', 'phone accessories', 'computer accessories', 'cyber cafe'],
    titles: ['Phone accessories bundle', 'Laptop service package', 'Student gadget deal'],
    sellers: ['MNUC Tech Accessories', 'Mutomo Cyber Point', 'Kenyatta Road Gadgets'],
    priceRange: [250, 25000],
    priceType: 'item',
    description: 'Demo electronics advert for useful student gadgets, chargers, laptop support and phone accessories around Mama Ngina University College.',
    imageQuery: 'phone laptop accessories shop'
  },
  books: {
    terms: ['bookshop', 'stationery', 'printing', 'cyber'],
    titles: ['Stationery starter pack', 'Printing and photocopy services', 'Course revision materials'],
    sellers: ['MNUC Stationers', 'Mutomo Print Hub', 'Kenyatta Road Bookshop'],
    priceRange: [50, 3500],
    priceType: 'item',
    description: 'Demo stationery advert for books, printing, photocopying and revision materials near MNUC.',
    imageQuery: 'books stationery desk'
  },
  services: {
    terms: ['laundry', 'cleaning service', 'printing service', 'delivery service'],
    titles: ['Student laundry service', 'Errands and delivery support', 'Printing and assignment support'],
    sellers: ['Campus Errands KE', 'Mutomo Laundry Care', 'MNUC Service Desk'],
    priceRange: [100, 5000],
    priceType: 'service',
    description: 'Demo services advert for convenient student support around Mama Ngina University College, including laundry, errands, delivery and printing.',
    imageQuery: 'student service laundry delivery'
  },
  clothes: {
    terms: ['boutique', 'clothes shop', 'tailor', 'fashion'],
    titles: ['Campus fashion outfit', 'Official suit and shirt deal', 'Affordable student wear'],
    sellers: ['MNUC Fashion Corner', 'Mutomo Boutique', 'Kenyatta Road Tailors'],
    priceRange: [500, 12000],
    priceType: 'item',
    description: 'Demo fashion advert for student wear, official outfits and affordable clothes around MNUC and Gatundu South.',
    imageQuery: 'clothes boutique fashion'
  },
  other: {
    terms: ['shop', 'market', 'general store', 'retail'],
    titles: ['Campus essentials deal', 'Student marketplace offer', 'Local vendor special'],
    sellers: ['MNUC Market Demo Vendor', 'Mutomo General Shop', 'Kenyatta Road Traders'],
    priceRange: [100, 10000],
    priceType: 'item',
    description: 'Demo marketplace advert for local student essentials around Mama Ngina University College.',
    imageQuery: 'local shop marketplace'
  }
};

function parseArgs(argv=process.argv.slice(2)) {
  const args = minimist(argv, {
    string: ['place', 'radius', 'categories', 'limit', 'out'],
    boolean: ['preview', 'dry-run', 'apply'],
    default: {
      place: DEFAULT_PLACE,
      radius: 5000,
      categories: DEFAULT_CATEGORIES.join(','),
      limit: 20,
      preview: true
    }
  });

  const apply = Boolean(args.apply);
  const preview = apply ? false : args.preview !== false && args['dry-run'] !== false;
  const categories = String(args.categories || DEFAULT_CATEGORIES.join(','))
    .split(',')
    .map(x => x.trim())
    .filter(Boolean);

  return {
    place: args.place,
    radius: Number(args.radius),
    categories,
    limit: Number(args.limit),
    preview,
    apply,
    out: path.resolve(process.cwd(), args.out || REPORT_PATH)
  };
}

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function withBackoff(fn, label='request', attempts=3) {
  let lastError;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const wait = 500 * Math.pow(2, i);
      console.warn(`${label} failed (${error.message}); retrying in ${wait}ms`);
      await sleep(wait);
    }
  }
  throw lastError;
}

async function getFetch() {
  if (global.fetch) return global.fetch.bind(global);
  const mod = await import('node-fetch');
  return mod.default;
}

async function resolvePlace(place) {
  const fetchImpl = await getFetch();
  const googleKey = envValue('GOOGLE_API_KEY');
  if (googleKey) {
    const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
    url.searchParams.set('address', place);
    url.searchParams.set('key', googleKey);
    const data = await withBackoff(async () => {
      const res = await fetchImpl(url);
      if (!res.ok) throw new Error(`Google Geocoding HTTP ${res.status}`);
      return res.json();
    }, 'Google Geocoding');
    const first = data.results?.[0];
    if (first?.geometry?.location) {
      return {
        lat: first.geometry.location.lat,
        lng: first.geometry.location.lng,
        address: first.formatted_address || place,
        source: 'google-geocoding'
      };
    }
  }

  try {
    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.searchParams.set('q', `${place}, Kenya`);
    url.searchParams.set('format', 'json');
    url.searchParams.set('limit', '1');
    const data = await withBackoff(async () => {
      const res = await fetchImpl(url, { headers: { 'User-Agent': 'mnuc-market-populate-preview/0.1' } });
      if (!res.ok) throw new Error(`Nominatim HTTP ${res.status}`);
      return res.json();
    }, 'Nominatim');
    if (data?.[0]) {
      return {
        lat: Number(data[0].lat),
        lng: Number(data[0].lon),
        address: data[0].display_name,
        source: 'nominatim'
      };
    }
  } catch (error) {
    console.warn(`Place lookup fallback used: ${error.message}`);
  }

  return { ...DEFAULT_COORDS, source: 'local-fallback' };
}

function seededOffset(index, radiusMeters) {
  const angle = (index * 137.508) * Math.PI / 180;
  const distance = Math.min(radiusMeters, 600 + (index * 347) % Math.max(radiusMeters, 900));
  const latOffset = (distance * Math.cos(angle)) / 111320;
  const lngOffset = (distance * Math.sin(angle)) / (111320 * Math.cos(DEFAULT_COORDS.lat * Math.PI / 180));
  return { latOffset, lngOffset };
}

function estimatedPrice(category, index) {
  const blueprint = CATEGORY_BLUEPRINTS[category] || CATEGORY_BLUEPRINTS.food;
  const [min, max] = blueprint.priceRange;
  const spread = max - min;
  return Math.round((min + ((index * 7919) % spread)) / 10) * 10;
}

function slugify(value='') {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function unsplashUrls(query, count=3) {
  const base = 'https://images.unsplash.com/photo-';
  const ids = ['1519710164239-da123dc03ef4', '1556909114-f6e7ad7d3136', '1560518883-ce09059eeffa', '1542838132-92c53300491e', '1516321318423-f06f85e504b3'];
  return ids.slice(0, count).map((id, i) => `${base}${id}?auto=format&fit=crop&w=${800 + i * 160}&q=80&ixlib=mnuc-market-preview`);
}

async function fetchUnsplashImages(query, count=3) {
  const unsplashKey = envValue('UNSPLASH_ACCESS_KEY');
  if (!unsplashKey) return unsplashUrls(query, count);

  const fetchImpl = await getFetch();
  const url = new URL('https://api.unsplash.com/search/photos');
  url.searchParams.set('query', query);
  url.searchParams.set('per_page', String(Math.min(count, 10)));
  url.searchParams.set('orientation', 'landscape');

  const data = await withBackoff(async () => {
    const res = await fetchImpl(url, {
      headers: {
        Authorization: `Client-ID ${unsplashKey}`,
        'Accept-Version': 'v1'
      }
    });
    if (!res.ok) throw new Error(`Unsplash HTTP ${res.status}`);
    return res.json();
  }, 'Unsplash image search');

  const urls = (data.results || [])
    .map(photo => photo.urls?.regular || photo.urls?.small)
    .filter(Boolean)
    .slice(0, count);

  return urls.length ? urls : unsplashUrls(query, count);
}

function googlePhotoUrl(photoReference, maxWidth=900) {
  const googleKey = envValue('GOOGLE_API_KEY');
  if (!photoReference || !googleKey) return '';
  const url = new URL('https://maps.googleapis.com/maps/api/place/photo');
  url.searchParams.set('maxwidth', String(maxWidth));
  url.searchParams.set('photo_reference', photoReference);
  url.searchParams.set('key', googleKey);
  return url.toString();
}

function localPois({ coords, categories, limit, radius, sourcePlace }) {
  return Array.from({ length: limit }, (_, i) => {
    const category = categories[i % categories.length] || 'food';
    const blueprint = CATEGORY_BLUEPRINTS[category] || CATEGORY_BLUEPRINTS.food;
    const offset = seededOffset(i + 1, radius);
    const distance = Math.round(Math.sqrt(offset.latOffset ** 2 + offset.lngOffset ** 2) * 111320);
    return {
      name: `${sourcePlace} Area Vendor ${i + 1}`,
      category,
      lat: Number((coords.lat + offset.latOffset).toFixed(6)),
      lng: Number((coords.lng + offset.lngOffset).toFixed(6)),
      address: `${distance}m from ${coords.address || sourcePlace}`,
      photoUrls: [],
      source: 'local-fallback',
      titleSeed: blueprint.titles[i % blueprint.titles.length]
    };
  });
}

async function searchGooglePlaces({ coords, categories, limit, radius, sourcePlace }) {
  const googleKey = envValue('GOOGLE_API_KEY');
  if (!googleKey) return [];

  const fetchImpl = await getFetch();
  const pois = [];

  for (const category of categories) {
    const blueprint = CATEGORY_BLUEPRINTS[category] || CATEGORY_BLUEPRINTS.food;
    for (const term of blueprint.terms.slice(0, 2)) {
      if (pois.length >= limit) break;
      const url = new URL('https://maps.googleapis.com/maps/api/place/nearbysearch/json');
      url.searchParams.set('location', `${coords.lat},${coords.lng}`);
      url.searchParams.set('radius', String(radius));
      url.searchParams.set('keyword', term);
      url.searchParams.set('key', googleKey);

      const data = await withBackoff(async () => {
        const res = await fetchImpl(url);
        if (!res.ok) throw new Error(`Google Places HTTP ${res.status}`);
        return res.json();
      }, `Google Places ${term}`);

      for (const place of data.results || []) {
        if (pois.length >= limit) break;
        pois.push({
          name: place.name || `${sourcePlace} ${category}`,
          category,
          lat: place.geometry?.location?.lat ?? coords.lat,
          lng: place.geometry?.location?.lng ?? coords.lng,
          address: place.vicinity || coords.address || sourcePlace,
          photoUrls: (place.photos || []).slice(0, 5).map(photo => googlePhotoUrl(photo.photo_reference)).filter(Boolean),
          source: 'google-places',
          placeId: place.place_id,
          titleSeed: blueprint.titles[pois.length % blueprint.titles.length]
        });
      }
    }
  }

  return pois;
}

async function buildCandidates({ coords, categories, limit, radius, sourcePlace }) {
  const googlePois = await searchGooglePlaces({ coords, categories, limit, radius, sourcePlace }).catch(error => {
    console.warn(`Google Places fallback used: ${error.message}`);
    return [];
  });
  const pois = googlePois.length
    ? googlePois.slice(0, limit)
    : localPois({ coords, categories, limit, radius, sourcePlace });

  const imagePools = {};
  for (const category of categories) {
    const blueprint = CATEGORY_BLUEPRINTS[category] || CATEGORY_BLUEPRINTS.food;
    imagePools[category] = await fetchUnsplashImages(blueprint.imageQuery, 5).catch(error => {
      console.warn(`Unsplash fallback used for ${category}: ${error.message}`);
      return unsplashUrls(blueprint.imageQuery, 5);
    });
  }

  const candidates = [];
  for (let i = 0; candidates.length < limit; i++) {
    const poi = pois[i] || localPois({ coords, categories, limit: 1, radius, sourcePlace })[0];
    const category = poi.category || categories[i % categories.length] || 'food';
    const blueprint = CATEGORY_BLUEPRINTS[category] || CATEGORY_BLUEPRINTS.food;
    const title = poi.titleSeed || blueprint.titles[i % blueprint.titles.length];
    const images = [...(poi.photoUrls || []), ...(imagePools[category] || [])].slice(0, 5);
    const sellerName = poi.source === 'local-fallback'
      ? (blueprint.sellers?.[i % blueprint.sellers.length] || poi.name)
      : poi.name;
    const seedId = `demo-${slugify(sourcePlace)}-${String(i + 1).padStart(2, '0')}-${slugify(category)}`;

    candidates.push({
      id: seedId,
      title: `${title} - ${sellerName}`,
      description: `${blueprint.description} This is test data for a franchise-ready MNUC Market demo and should be reviewed or claimed by a real seller before production. Source place signal: ${poi.name}.`,
      category,
      price: estimatedPrice(category, i + 1),
      currency: 'KES',
      priceSource: 'estimated',
      condition: category === 'rentals' ? 'Good' : 'Brand New',
      priceType: blueprint.priceType || 'item',
      sellerId: 'demo-franchise-seed',
      sellerName,
      sellerContact: '',
      sellerType: 'LocalBusiness',
      sellerBio: `Demo seller profile for the MNUC Market franchise pilot near Kenyatta Road, Mutomo, Gatundu South. TODO: verify ownership/contact details before going live.`,
      location: {
        lat: Number(poi.lat.toFixed(6)),
        lng: Number(poi.lng.toFixed(6)),
        address: poi.address
      },
      images,
      imageAttribution: UNSPLASH_ATTRIBUTION,
      source: 'auto-populate',
      sourceProvider: poi.source,
      sourcePlaceId: poi.placeId || null,
      sourcePlace,
      demoListing: true,
      franchiseSeed: 'mnuc-market',
      status: 'draft'
    });
  }
  return candidates;
}

async function writeListings(candidates) {
  const supabase = await createSupabaseRestClient({
    purpose: 'populate_listings --apply'
  });
  const now = new Date().toISOString();
  const rows = candidates.map(candidate => ({
    ...candidate,
    images: candidate.images || [],
    imageStorageMode: 'remote-url',
    status: 'active',
    reviewed: false,
    createdAt: candidate.createdAt || now,
    updatedAt: now
  }));

  await supabase.upsert('listings', rows);
  return {
    written: rows.length,
    imageStorageMode: 'remote-url',
    note: 'Image URLs were left remote; upload them to Supabase Storage separately if local storage is required.'
  };
}

async function runPopulate(options, writers={ writeListings }) {
  const coords = options.coords || await resolvePlace(options.place);
  const candidates = await buildCandidates({
    coords,
    categories: options.categories,
    limit: options.limit,
    radius: options.radius,
    sourcePlace: options.place
  });

  const report = {
    generatedAt: new Date().toISOString(),
    preview: options.preview,
    apply: options.apply,
    place: options.place,
    radius: options.radius,
    categories: options.categories,
    coordinates: coords,
    count: candidates.length,
    notes: [
      'Preview mode never writes to Supabase.',
      'Use --apply only after human review and with SUPABASE_URL plus SUPABASE_SERVICE_ROLE_KEY configured.',
      UNSPLASH_ATTRIBUTION
    ],
    candidates
  };

  await fs.writeFile(options.out, JSON.stringify(report, null, 2));

  if (options.apply) {
    report.writeResult = await writers.writeListings(candidates);
    await fs.writeFile(options.out, JSON.stringify(report, null, 2));
  }

  return report;
}

async function main() {
  const options = parseArgs();
  const report = await runPopulate(options);
  console.log(`Dry-run JSON report path: ${options.out}`);
  console.log(`Generated ${report.count} candidate listings for ${report.place} (${report.coordinates.source}).`);
  console.log('First 10 candidate listings:');
  console.log(JSON.stringify(report.candidates.slice(0, 10).map(item => ({
    title: item.title,
    category: item.category,
    price: item.price,
    currency: item.currency,
    address: item.location.address
  })), null, 2));
}

if (require.main === module) {
  main().catch(error => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = {
  parseArgs,
  runPopulate,
  buildCandidates,
  resolvePlace,
  withBackoff
};
