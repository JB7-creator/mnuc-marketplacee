#!/usr/bin/env node
require('dotenv').config();

const fs = require('fs/promises');
const path = require('path');
const minimist = require('minimist');
const { createSupabaseRestClient } = require('./supabase-rest');
const {
  DEFAULT_LISTING_IMAGES,
  DEFAULT_LISTING_DESCRIPTIONS
} = require('../js/app.js');

const REPORT_PATH = path.resolve(process.cwd(), 'image-enrichment-report.json');

function parseArgs(argv=process.argv.slice(2)) {
  const args = minimist(argv, {
    boolean: ['preview', 'apply', 'overwrite'],
    alias: { 'overwrite-images': 'overwriteImages' },
    string: ['limit', 'out'],
    default: { preview: true, limit: 100 }
  });
  const apply = Boolean(args.apply);
  return {
    apply,
    preview: apply ? false : args.preview !== false,
    overwrite: Boolean(args.overwrite),
    overwriteImages: Boolean(args.overwriteImages),
    limit: Number(args.limit || 100),
    out: path.resolve(process.cwd(), args.out || REPORT_PATH)
  };
}

function fillImages(category, existing=[], overwriteImages=false) {
  const fallback = DEFAULT_LISTING_IMAGES[category] || DEFAULT_LISTING_IMAGES.other;
  if (overwriteImages) return fallback.slice(0, 3);
  return [...(existing || []).filter(Boolean), ...fallback].slice(0, 3);
}

function fillDescription(category, existing='', overwrite=false) {
  if (existing && !overwrite) return existing;
  return DEFAULT_LISTING_DESCRIPTIONS[category] || DEFAULT_LISTING_DESCRIPTIONS.other;
}

async function fetchListingRows(supabase, limit) {
  return supabase.select('listings', {
    select: 'id,title,category,images,description',
    status: 'eq.active',
    limit
  });
}

async function run(options=parseArgs()) {
  const supabase = await createSupabaseRestClient({
    purpose: 'enrich_listings_images'
  });
  const rows = await fetchListingRows(supabase, options.limit);
  const candidates = rows.map(row => {
    const images = fillImages(row.category, row.images || [], options.overwriteImages);
    const description = fillDescription(row.category, row.description, options.overwrite);
    return {
      id: row.id,
      title: row.title || 'Untitled listing',
      category: row.category || 'other',
      previousImageCount: Array.isArray(row.images) ? row.images.length : 0,
      nextImageCount: images.length,
      images,
      description,
      willUpdateDescription: options.overwrite || !row.description
    };
  });

  const report = {
    generatedAt: new Date().toISOString(),
    preview: options.preview,
    apply: options.apply,
    overwriteDescriptions: options.overwrite,
    overwriteImages: options.overwriteImages,
    count: candidates.length,
    notes: [
      'Preview mode writes this report only.',
      'Images are optimized remote web fallback images intended for demos.',
      'For production, replace fallbacks with verified seller photos or licensed local photography.'
    ],
    candidates
  };

  await fs.writeFile(options.out, JSON.stringify(report, null, 2));

  if (options.apply) {
    const now = new Date().toISOString();
    await supabase.upsert('listings', candidates.map(candidate => ({
      id: candidate.id,
      images: candidate.images,
      description: candidate.description,
      imageAttribution: 'Optimized web fallback images for demo. Replace with verified seller/local photos before production.',
      updatedAt: now
    })));
    report.applied = true;
    await fs.writeFile(options.out, JSON.stringify(report, null, 2));
  }

  return report;
}

if (require.main === module) {
  run(parseArgs()).then(report => {
    console.log(`Image enrichment report path: ${path.resolve(process.cwd(), parseArgs().out || REPORT_PATH)}`);
    console.log(`Prepared ${report.count} listing image updates.`);
    console.log(JSON.stringify(report.candidates.slice(0, 10).map(item => ({
      id: item.id,
      title: item.title,
      category: item.category,
      images: item.nextImageCount,
      willUpdateDescription: item.willUpdateDescription
    })), null, 2));
  }).catch(error => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = { parseArgs, fillImages, fillDescription, fetchListingRows, run };
