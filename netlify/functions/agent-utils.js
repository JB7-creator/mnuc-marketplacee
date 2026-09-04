// netlify/functions/agent-utils.js
// Shared utilities module for the MNUC Market autonomous agent.

const { createClient } = require('@supabase/supabase-js');
const fetch = require('node-fetch');

// Initializes a Supabase client configured to bypass Row Level Security.
function createSupabaseClient() {
  return createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false } }
  );
}

// Generates a UUID v4 string for run tracking.
function generateRunId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  // Manual fallback for older Node environments
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

// Returns the current hour (0-23) in Africa/Nairobi timezone.
function getCurrentEATHour() {
  const hourString = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Nairobi',
    hour: '2-digit',
    hour12: false
  }).format(new Date());
  let hour = parseInt(hourString, 10);
  if (hour === 24) hour = 0; // Handle midnight edge case in some environments
  return hour;
}

// Calculates and returns the next 06:30 EAT occurrence as an ISO string.
function getNext0630EAT() {
  const now = new Date();
  const eatOffsetMs = 3 * 60 * 60 * 1000; // EAT is UTC+3
  
  // Map current time to EAT equivalent on a UTC timeline
  const nowEat = new Date(now.getTime() + eatOffsetMs);
  const nextEat = new Date(nowEat);
  
  // Set to 06:30 on the mapped timeline
  nextEat.setUTCHours(6, 30, 0, 0);
  
  // If 06:30 has already passed today, move to tomorrow
  if (nextEat.getTime() <= nowEat.getTime()) {
    nextEat.setUTCDate(nextEat.getUTCDate() + 1);
  }
  
  // Convert back to actual UTC ISO string
  return new Date(nextEat.getTime() - eatOffsetMs).toISOString();
}

// Sends a WhatsApp message via CallMeBot or queues it for quiet hours.
async function sendWhatsApp(supabase, message, severity = 'INFO') {
  try {
    if (severity !== 'CRITICAL') {
      // Fetch current EAT hour and minute using Intl to check quiet hours accurately
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Africa/Nairobi',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).formatToParts(new Date());
      
      const hour = parseInt(parts.find(p => p.type === 'hour').value, 10);
      const minute = parseInt(parts.find(p => p.type === 'minute').value, 10);
      const isQuietHours = hour >= 23 || hour < 6 || (hour === 6 && minute < 30);
      
      if (isQuietHours) {
        const { error } = await supabase
          .from('agent_whatsapp_outbox')
          .insert({
            message: message,
            severity: severity,
            scheduled_for: getNext0630EAT(),
            status: 'pending'
          });
          
        if (error) console.error('Failed to queue WhatsApp message:', error.message);
        return true; // Successfully queued
      }
    }
    
    // Send immediately if CRITICAL or if outside quiet hours
    const url = `https://api.callmebot.com/whatsapp.php?phone=${process.env.CALLMEBOT_PHONE}&text=${encodeURIComponent(message)}&apikey=${process.env.CALLMEBOT_API_KEY}`;
    const response = await fetch(url);
    
    if (!response.ok) {
      console.error(`CallMeBot request failed with status ${response.status}`);
      return false;
    }
    
    return true;
  } catch (err) {
    console.error('sendWhatsApp error:', err);
    return false;
  }
}

// Inserts a log record into agent_logs; never throws an exception.
async function logAction(supabase, runId, runType, actionType, targetTable, targetId, reasoning, outcome, severity, expectedNextRun) {
  try {
    const { error } = await supabase
      .from('agent_logs')
      .insert({
        run_id: runId,
        run_type: runType,
        action_type: actionType,
        target_table: targetTable,
        target_id: targetId,
        reasoning: reasoning,
        outcome: outcome,
        severity: severity,
        expected_next_run: expectedNextRun || null
      });
      
    if (error) {
      console.error('logAction DB error:', error.message);
    }
  } catch (err) {
    console.error('logAction exception:', err);
  }
}

// Ensures an event is only processed once, then sends the linked notification.
async function sendOnce(supabase, eventType, targetId, notificationPayload) {
  const { error } = await supabase
    .from('agent_sent_events')
    .insert({ event_type: eventType, target_id: targetId });
    
  if (error && error.code === '23505') return false; // Duplicate event
  if (error) throw error; // Other database error
  
  const { error: notifError } = await supabase
    .from('notifications')
    .insert(notificationPayload);
    
  if (notifError) throw notifError;
  return true;
}

// Calls the Groq API (Llama 3.1 70b) and returns the string response.
async function callGroq(systemPrompt, userContent) {
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'llama-3.1-70b-versatile',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent }
      ],
      max_tokens: 1000
    })
  });
  if (!response.ok) throw new Error(`Groq API failed with status ${response.status}`);
  const data = await response.json();
  return data.choices[0].message.content;
}

// Calls the Gemini API (gemini-1.5-flash) and returns the string response.
async function callGemini(systemPrompt, userContent) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: systemPrompt + '\n\n' + userContent }] }],
      generationConfig: { maxOutputTokens: 1000 }
    })
  });
  if (!response.ok) throw new Error(`Gemini API failed with status ${response.status}`);
  const data = await response.json();
  return data.candidates[0].content.parts[0].text;
}

// Calls the NVIDIA NIM API and returns the string response.
async function callNvidia(systemPrompt, userContent) {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'gpt-4o',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent }
      ],
      max_tokens: 1000
    })
  });
  
  if (!response.ok) {
    throw new Error(`OpenAI API failed with status ${response.status}`);
  }
  
  const data = await response.json();
  return data.choices[0].message.content;
}

// Calls the NVIDIA NIM API and returns the string response.
async function callNvidia(systemPrompt, userContent) {
  const response = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.NVIDIA_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'meta/llama-3.1-70b-instruct',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent }
      ],
      max_tokens: 1000
    })
  });
  
  if (!response.ok) {
    throw new Error(`NVIDIA API failed with status ${response.status}`);
  }
  
  const data = await response.json();
  return data.choices[0].message.content;
}

// Calls the OpenRouter API with a specific model and returns the string response.
async function callOpenRouter(model, systemPrompt, userContent) {
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://mnucmarketplace.me'
    },
    body: JSON.stringify({
      model: model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent }
      ],
      max_tokens: 1000
    })
  });
  
  if (!response.ok) {
    throw new Error(`OpenRouter API (${model}) failed with status ${response.status}`);
  }
  
  const data = await response.json();
  return data.choices[0].message.content;
}

// Routes LLM requests through a prioritized fallback chain based on task type.
async function callLLMWithFallback(task, systemPrompt, userContent) {
  try {
    if (task === 'fraud') {
      try { return await callGroq(systemPrompt, userContent); }
      catch (e) { console.error(`LLM fallback (fraud) - Groq failed: ${e.message}`); }

      try { return await callNvidia(systemPrompt, userContent); }
      catch (e) { console.error(`LLM fallback (fraud) - Nvidia failed: ${e.message}`); }
    }
    else if (task === 'narrative') {
      try { return await callGemini(systemPrompt, userContent); }
      catch (e) { console.error(`LLM fallback (narrative) - Gemini failed: ${e.message}`); }

      try { return await callGroq(systemPrompt, userContent); }
      catch (e) { console.error(`LLM fallback (narrative) - Groq failed: ${e.message}`); }
    }
    else if (task === 'growth') {
      try { return await callGemini(systemPrompt, userContent); }
      catch (e) { console.error(`LLM fallback (growth) - Gemini failed: ${e.message}`); }

      try { return await callGroq(systemPrompt, userContent); }
      catch (e) { console.error(`LLM fallback (growth) - Groq failed: ${e.message}`); }
    }
  } catch (err) {
    console.error(`LLM fallback unexpected error for task ${task}:`, err);
  }
  return null;
}

// Detects known scam phrases in a case-insensitive manner.
function isScamPhrase(text) {
  if (!text) return false;
  const lowerText = text.toLowerCase();
  const scamPhrases = [
    'send money first', 'pay before viewing', 'mpesa before delivery', 'pay before i show you',
    'call this number instead', 'contact me on another number', 'outside campus only',
    'i am not on campus', 'broker fee', 'agent fee', 'commission required', 'send airtime',
    'send credit', 'western union', 'worldremit', 'pay deposit first'
  ];
  return scamPhrases.some(phrase => lowerText.includes(phrase));
}

// Calculates Jaccard similarity on word sets to detect duplicate titles.
function isDuplicateTitle(titleA, titleB) {
  const normalize = (str) => {
    if (!str) return new Set();
    return new Set(
      str.toLowerCase()
         .replace(/[^\w\s]/g, '') // Strip punctuation
         .split(/\s+/)
         .filter(Boolean)
    );
  };
  
  const setA = normalize(titleA);
  const setB = normalize(titleB);
  
  if (setA.size === 0 || setB.size === 0) return false;
  
  let intersectionSize = 0;
  for (const word of setA) {
    if (setB.has(word)) intersectionSize++;
  }
  
  const unionSize = setA.size + setB.size - intersectionSize;
  if (unionSize === 0) return false;
  
  const similarity = intersectionSize / unionSize;
  return similarity > 0.70;
}

// Formats a Date object into a human-readable East Africa Time string.
function formatEATTime(date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Nairobi',
    weekday: 'short',
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(date);
  
  const get = (type) => parts.find(p => p.type === type)?.value || '';
  let hour = get('hour');
  if (hour === '24') hour = '00';
  
  return `${get('weekday')} ${get('month')} ${get('day')} ${get('year')} ${hour}:${get('minute')} EAT`;
}

module.exports = {
  createSupabaseClient,
  generateRunId,
  getCurrentEATHour,
  getNext0630EAT,
  sendWhatsApp,
  logAction,
  sendOnce,
  callGroq,
  callGemini,
  callNvidia,
  callLLMWithFallback,
  isScamPhrase,
  isDuplicateTitle,
  formatEATTime
};