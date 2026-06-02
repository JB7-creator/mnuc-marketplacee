#!/usr/bin/env node
require('dotenv').config();

const fs = require('fs/promises');
const path = require('path');
const minimist = require('minimist');
const { createSupabaseRestClient } = require('./supabase-rest');

const REPORT_PATH = path.resolve(process.cwd(), 'campus-pulse-report.json');
const ADMIN_UID = '0A5uyCiC7GdZJ6KZVYnfQxUOhH32';
const ADMIN_NAME = 'MNUC Market';
const CONTACT = '0716356483';

function parseArgs(argv=process.argv.slice(2)) {
  const args = minimist(argv, {
    boolean: ['preview', 'apply'],
    string: ['out'],
    default: { preview: true }
  });
  const apply = Boolean(args.apply);
  return {
    apply,
    preview: apply ? false : args.preview !== false,
    out: path.resolve(process.cwd(), args.out || REPORT_PATH)
  };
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

const IMAGES = {
  party: 'https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?auto=format&fit=crop&w=1200&q=74',
  football: 'https://images.pexels.com/photos/2413089/pexels-photo-2413089.jpeg?auto=compress&cs=tinysrgb&w=1200',
  food: 'https://images.pexels.com/photos/7219747/pexels-photo-7219747.jpeg?auto=compress&cs=tinysrgb&w=1200',
  study: 'https://images.pexels.com/photos/5212345/pexels-photo-5212345.jpeg?auto=compress&cs=tinysrgb&w=1200',
  fashion: 'https://images.pexels.com/photos/5531711/pexels-photo-5531711.jpeg?auto=compress&cs=tinysrgb&w=1200',
  drinks: 'https://images.pexels.com/photos/6696930/pexels-photo-6696930.jpeg?auto=compress&cs=tinysrgb&w=1200',
  printing: 'https://images.pexels.com/photos/4792729/pexels-photo-4792729.jpeg?auto=compress&cs=tinysrgb&w=1200',
  barber: 'https://images.pexels.com/photos/3992874/pexels-photo-3992874.jpeg?auto=compress&cs=tinysrgb&w=1200'
};

function buildSeed() {
  const sourceNote = 'Seeded demo/community sample. Verify details before presenting as confirmed.';
  return {
    events: [
      {
        id: 'pulse-food-free-chapati-friday',
        title: 'Free Chapati Tasting at Gate 2',
        description: 'A campus-friendly food pop-up sample for showing how vendors can pull a student crowd. First students get small free bites, then budget combos from KES 80.',
        category: 'Food',
        venue: 'Near MNUC Gate 2',
        date: addDays(1, 16, 30),
        time: '16:30',
        price: 0,
        imageUrl: IMAGES.food,
        promoted: true,
        status: 'active',
        sourceNote
      },
      {
        id: 'pulse-football-watch-party',
        title: 'Big Match Watch Party',
        description: 'Football night for EPL, UCL and big tournament fixtures. Add your real venue details when a confirmed match is posted.',
        category: 'Sports',
        venue: 'Student joint opposite campus',
        date: addDays(2, 20, 0),
        time: '20:00',
        price: 50,
        imageUrl: IMAGES.football,
        promoted: true,
        status: 'active',
        sourceNote
      },
      {
        id: 'pulse-open-mic-chill',
        title: 'Open Mic and Chill Night',
        description: 'Music, spoken word, campus jokes and soft hangout energy. Good example for clubs, DJs and student creatives.',
        category: 'Music',
        venue: 'Juja student lounge',
        date: addDays(3, 19, 0),
        time: '19:00',
        price: 100,
        imageUrl: IMAGES.party,
        promoted: false,
        status: 'active',
        sourceNote
      },
      {
        id: 'pulse-cat-study-sprint',
        title: 'CAT Prep Study Sprint',
        description: 'Two-hour group study block for students who need accountability before CATs. Bring notes, calculator and a charged phone.',
        category: 'Academic',
        venue: 'Library steps meet-up',
        date: addDays(1, 14, 0),
        time: '14:00',
        price: 0,
        imageUrl: IMAGES.study,
        promoted: false,
        status: 'active',
        sourceNote
      },
      {
        id: 'pulse-thrift-pop-up',
        title: 'Campus Thrift Pop-up',
        description: 'Hoodies, cargos, sneakers and simple weekend fits for student budgets. Vendors can replace this with a real drop.',
        category: 'Other',
        venue: 'Kenyatta Road student shops',
        date: addDays(4, 12, 0),
        time: '12:00',
        price: 0,
        imageUrl: IMAGES.fashion,
        promoted: false,
        status: 'active',
        sourceNote
      }
    ],
    deals: [
      {
        id: 'pulse-deal-rice-beans-combo',
        businessName: 'Gate 2 Student Bites',
        dealTitle: 'Rice + Beans + Soda Combo',
        description: 'Budget lunch combo for students around campus. Replace with a confirmed vendor offer before paid promotion.',
        category: 'Food',
        price: 150,
        originalPrice: 200,
        validUntil: endOf(7),
        imageUrl: IMAGES.food,
        contactWhatsApp: CONTACT,
        location: 'Opposite MNUC Gate 2',
        featured: true,
        status: 'active'
      },
      {
        id: 'pulse-deal-printing-bundle',
        businessName: 'MNUC Print Desk',
        dealTitle: 'Assignment Print Bundle',
        description: 'Print, photocopy and simple binding offer for coursework days.',
        category: 'Printing',
        price: 50,
        originalPrice: 80,
        validUntil: endOf(7),
        imageUrl: IMAGES.printing,
        contactWhatsApp: CONTACT,
        location: 'Kenyatta Road cyber lane',
        featured: false,
        status: 'active'
      },
      {
        id: 'pulse-deal-barber-student-cut',
        businessName: 'Campus Fresh Cuts',
        dealTitle: 'Student Fade Offer',
        description: 'Affordable grooming deal for weekends and presentations.',
        category: 'Barber',
        price: 150,
        originalPrice: 250,
        validUntil: endOf(14),
        imageUrl: IMAGES.barber,
        contactWhatsApp: CONTACT,
        location: 'Juja student shops',
        featured: true,
        status: 'active'
      }
    ],
    matchDays: [
      {
        id: 'pulse-match-epl-weekend',
        homeTeam: 'Arsenal',
        awayTeam: 'Chelsea',
        competition: 'EPL',
        matchTime: addDays(5, 18, 30),
        venue: 'Student joint opposite campus',
        entryFee: 50,
        imageUrl: IMAGES.football,
        contactWhatsApp: CONTACT,
        active: true
      },
      {
        id: 'pulse-match-ucl-night',
        homeTeam: 'UCL Night',
        awayTeam: 'Watch Party',
        competition: 'UCL',
        matchTime: addDays(6, 22, 0),
        venue: 'Kenyatta Road lounge',
        entryFee: 0,
        imageUrl: IMAGES.football,
        contactWhatsApp: CONTACT,
        active: true
      }
    ],
    feed: [
      {
        id: 'pulse-feed-lost-id',
        text: 'Lost and found sample: If you find an admission card near the library steps, post here before it disappears in WhatsApp groups.',
        category: 'Lost & Found',
        likes: 4
      },
      {
        id: 'pulse-feed-food-question',
        text: 'Where is the best 100 bob meal near campus today? Drop your plug so others can eat smart.',
        category: 'Looking For',
        likes: 7
      },
      {
        id: 'pulse-feed-event-callout',
        text: 'Got a FIFA challenge, birthday plan, open mic or class hangout? Post it on Events and share the WhatsApp link.',
        category: 'Events',
        likes: 5
      },
      {
        id: 'pulse-feed-side-hustle',
        text: 'Side hustle check: vendors can post daily deals here and get seen by students before lunch.',
        category: 'General',
        likes: 3
      }
    ]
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

function convertDoc(data) {
  return Object.fromEntries(Object.entries(data).map(([key, value]) => [key, convertValue(value)]));
}

async function writeCollection(supabase, collectionName, docs) {
  const now = new Date().toISOString();
  const rows = docs.map(item => {
    const { id, ...data } = item;
    return {
      id,
      ...convertDoc(data),
      postedBy: data.postedBy || ADMIN_UID,
      postedByName: data.postedByName || ADMIN_NAME,
      createdAt: data.createdAt ? convertValue(data.createdAt) : now,
      updatedAt: now,
      source: 'campus-pulse-seed',
      imageAttribution: 'Demo images use optimized remote stock/photo URLs. Replace with verified local event photos for production.'
    };
  });
  await supabase.upsert(collectionName, rows);
}

async function run(options=parseArgs()) {
  const seed = buildSeed();
  const report = {
    generatedAt: new Date().toISOString(),
    preview: options.preview,
    apply: options.apply,
    counts: {
      events: seed.events.length,
      deals: seed.deals.length,
      matchDays: seed.matchDays.length,
      feed: seed.feed.length
    },
    notes: [
      'Seed content is intentionally marked as demo/community sample content.',
      'Use this to make the site feel alive, then replace items with verified vendor and organizer posts.',
      'No API keys or service-role key values are written to the report.'
    ],
    previewItems: {
      events: seed.events.map(({ id, title, category, price, venue }) => ({ id, title, category, price, venue })),
      deals: seed.deals.map(({ id, businessName, dealTitle, price, featured }) => ({ id, businessName, dealTitle, price, featured })),
      matchDays: seed.matchDays.map(({ id, homeTeam, awayTeam, competition, venue }) => ({ id, homeTeam, awayTeam, competition, venue })),
      feed: seed.feed.map(({ id, category, text }) => ({ id, category, text }))
    }
  };

  await fs.writeFile(options.out, JSON.stringify(report, null, 2));
  if (options.apply) {
    const supabase = await createSupabaseRestClient({
      purpose: 'seed_campus_pulse --apply'
    });
    await writeCollection(supabase, 'events', seed.events);
    await writeCollection(supabase, 'deals', seed.deals);
    await writeCollection(supabase, 'match_days', seed.matchDays);
    await writeCollection(supabase, 'feed', seed.feed);
    report.applied = true;
    await fs.writeFile(options.out, JSON.stringify(report, null, 2));
  }
  return report;
}

if (require.main === module) {
  const options = parseArgs();
  run(options).then(report => {
    console.log(`Campus pulse report path: ${options.out}`);
    console.log(JSON.stringify(report.counts, null, 2));
    console.log(JSON.stringify(report.previewItems.events, null, 2));
  }).catch(error => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = { parseArgs, buildSeed, writeCollection, run };
