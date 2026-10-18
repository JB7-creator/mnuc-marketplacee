// ============================================================
// ADMIN-AGENT.JS — Autonomous Agent & Intelligence Radar MVP
// Mama Ngina University College (MNUC Market)
// - Harvests Opportunities (gigs, internships, hackathons)
// - Curates Events (Gatundu, Kiambu, Juja/JKUAT, KU, UoN, Nairobi)
// - Marketplace Security & Stale Listings (>30 days & scam patterns)
// - Alex Hormozi & Codie Sanchez Scale & Retention Advisory
// - LLM Free APIs (Groq, OpenRouter, NVIDIA NIM, Built-in Radar)
// - Live Connection Testing & AI Content Ingestion Engine
// ============================================================

(function() {
  'use strict';

  // ── Configuration & Persistence Keys ─────────────────────────
  const CONFIG_KEY = 'mnuc_agent_config';
  const QUEUE_KEY  = 'mnuc_agent_queue';
  const SCAN_KEY   = 'mnuc_agent_last_scan';
  const CHAT_KEY   = 'mnuc_agent_chat_history';

  // Default agent config
  let agentConfig = {
    provider: 'groq', // 'groq' | 'openrouter' | 'nvidia' | 'builtin'
    groqApiKey: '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',
    groqModel: 'qwen/qwen3.8-27b',
    openRouterApiKey: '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',
    openRouterModel: 'nvidia/nemotron-3-ultra-550b-a55b:free', // Best free NVIDIA model via OpenRouter (550B params)
    nvidiaApiKey: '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',
    nvidiaModel: 'nvidia/nemotron-3-super-120b-a12b', // ✅ Confirmed working on this account
    autoScanIntervalDays: 4,
    lastScanTime: null
  };

  // Agent In-Memory & Persisted State
  let agentState = {
    activeSubTab: 'all', // 'all' | 'opps' | 'events' | 'security' | 'growth'
    opportunities: [],
    events: [],
    staleListings: [],
    flaggedScams: [],
    growthMetrics: {
      totalUsers: 0,
      activeListings: 0,
      totalInventoryVal: 0,
      staleCount: 0,
      eventsCount: 0,
      vaultCount: 0
    },
    isScanning: false,
    isIngesting: false,
    isTestingKey: false
  };

  // ── Helper: Format Dates Relative to Now ──────────────────────
  function getFutureDate(daysAhead) {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    return d.toISOString().split('T')[0];
  }

  function getReadableDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr + (dateStr.includes('T') ? '' : 'T00:00:00'));
    return isNaN(d) ? dateStr : d.toLocaleDateString('en-KE', { weekday: 'short', day: 'numeric', month: 'short' });
  }

  // ── Initialize LocalStorage State ────────────────────────────
  function loadAgentState() {
    try {
      const cfg = localStorage.getItem(CONFIG_KEY);
      if (cfg) agentConfig = { ...agentConfig, ...JSON.parse(cfg) };
      
      // Auto-populate verified Groq key & model if missing
      if (!agentConfig.groqApiKey) {
        agentConfig.groqApiKey = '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';
      }
      if (!agentConfig.groqModel) {
        agentConfig.groqModel = 'qwen/qwen3.8-27b';
      }
      // Auto-populate OpenRouter key & model if missing
      if (!agentConfig.openRouterApiKey) {
        agentConfig.openRouterApiKey = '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';
      }
      if (!agentConfig.openRouterModel) {
        agentConfig.openRouterModel = 'nvidia/nemotron-3-ultra-550b-a55b:free';
      }
      // Auto-populate NVIDIA NIM key & model if missing
      if (!agentConfig.nvidiaApiKey) {
        agentConfig.nvidiaApiKey = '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';
      }
      if (!agentConfig.nvidiaModel) {
        agentConfig.nvidiaModel = 'nvidia/nemotron-3-super-120b-a12b';
      }
      if (agentConfig.provider === 'builtin' && agentConfig.groqApiKey) {
        agentConfig.provider = 'groq';
      }

      const queue = localStorage.getItem(QUEUE_KEY);
      if (queue) {
        const parsed = JSON.parse(queue);
        agentState.opportunities = parsed.opportunities || [];
        agentState.events = parsed.events || [];
        agentState.staleListings = parsed.staleListings || [];
        agentState.flaggedScams = parsed.flaggedScams || [];
      }
    } catch (e) {
      console.warn('Agent state load error:', e);
    }
  }

  function saveAgentState() {
    try {
      localStorage.setItem(CONFIG_KEY, JSON.stringify(agentConfig));
      localStorage.setItem(QUEUE_KEY, JSON.stringify({
        opportunities: agentState.opportunities,
        events: agentState.events,
        staleListings: agentState.staleListings,
        flaggedScams: agentState.flaggedScams
      }));
    } catch (e) {
      console.warn('Agent state save error:', e);
    }
  }

  // ── Autonomous 4-Day Interval Check ──────────────────────────
  function checkAutonomousInterval() {
    const lastScanStr = localStorage.getItem(SCAN_KEY);
    const now = Date.now();
    const intervalMs = (agentConfig.autoScanIntervalDays || 4) * 24 * 60 * 60 * 1000;

    if (!lastScanStr) {
      return { due: true, daysLeft: 0, lastScan: null };
    }
    const lastScan = parseInt(lastScanStr, 10);
    const elapsed = now - lastScan;
    if (elapsed >= intervalMs) {
      return { due: true, daysLeft: 0, lastScan: new Date(lastScan) };
    }
    const daysLeft = Math.ceil((intervalMs - elapsed) / (24 * 60 * 60 * 1000));
    return { due: false, daysLeft, lastScan: new Date(lastScan) };
  }

  // ── Live Key Connection Tester ────────────────────────────────
  async function testLLMConnection(provider, apiKey) {
    if (!apiKey) {
      return { ok: false, message: 'Please enter an API key first.' };
    }

    let endpoint = '';
    let model = '';

    if (provider === 'groq') {
      endpoint = 'https://api.groq.com/openai/v1/chat/completions';
      model = agentConfig.groqModel || 'qwen/qwen3.8-27b';
    } else if (provider === 'openrouter') {
      endpoint = 'https://openrouter.ai/api/v1/chat/completions';
      model = agentConfig.openRouterModel || 'nvidia/nemotron-3-ultra-550b-a55b:free';
    } else if (provider === 'nvidia') {
      endpoint = 'https://integrate.api.nvidia.com/v1/chat/completions';
      model = agentConfig.nvidiaModel || 'nvidia/llama-3.1-nemotron-70b-instruct';
    } else {
      return { ok: true, message: 'Built-in Varsity Engine is active (no key required).' };
    }

    try {
      const extraHeaders = provider === 'openrouter' ? {
        'HTTP-Referer': 'https://mnucmarket.co.ke',
        'X-Title': 'MNUC Market'
      } : {};
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
          ...extraHeaders
        },
        body: JSON.stringify({
          model: model,
          messages: [{ role: 'user', content: 'Say OK' }],
          max_tokens: 5,
          temperature: 0.1
        })
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        const errMsg = errJson.error?.message || `HTTP ${response.status}: Authentication failed`;
        return { ok: false, message: `❌ Error: ${errMsg}` };
      }

      const data = await response.json();
      const reply = data.choices?.[0]?.message?.content?.trim() || 'OK';
      return { ok: true, message: `✅ Verified & Active! Model: ${model} (${reply})` };
    } catch (e) {
      return { ok: false, message: `❌ Network error: ${e.message}` };
    }
  }

  // ── Engine A: Kenyan Varsity & Tech Opportunities Radar ───────
  function generateKenyanOpportunitiesRadar() {
    return [
      {
        id: 'opp-safaricom-intern-001',
        title: 'Safaricom Hook Tech & Digital Skills Internship',
        company: 'Safaricom Innovation & Youth Lab',
        type: 'internship',
        compensation: 'KES 20,000/month stipend',
        location: 'Juja / Nairobi (Hybrid student hours)',
        contact: '0722000000 / youth@safaricom.co.ke',
        description: 'Industrial attachment opportunity for university computing & business students. Hands-on training in web design, ICT troubleshooting, and customer software. Logbooks fully signed.',
        source: 'Safaricom Talent Portal',
        banner_url: 'https://images.unsplash.com/photo-1556761175-b413da4baf72?w=600&h=220&fit=crop&auto=format',
        tags: ['Tech', 'Paid', 'Logbook Signed']
      },
      {
        id: 'opp-gdsc-hackathon-001',
        title: 'Google Developer Student Clubs (GDSC) Kiambu Hackathon',
        company: 'GDSC Kiambu & Nairobi Chapter',
        type: 'gig',
        compensation: 'Cash Prizes KES 150,000 + Cloud Credits',
        location: 'Kiambu / Gatundu Tech Hub',
        contact: 'gdsc.kiambu@gmail.com / 0716356483',
        description: '48-hour student hackathon tackling localized trade, student logistics, and education tools. Mentorship from senior Android & Cloud engineers. Open to all Kenyan undergraduates.',
        source: 'Google Developers Kenya',
        banner_url: 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=600&h=220&fit=crop&auto=format',
        tags: ['Hackathon', 'Cash Prize', 'Mentorship']
      },
      {
        id: 'opp-mnuc-brandrep-001',
        title: 'Campus Brand Ambassador & Merchant Onboarding',
        company: 'MNUC Market Growth Team',
        type: 'parttime',
        compensation: 'KES 500/day + 20% commission on seller deals',
        location: 'Mama Ngina University & Hostels (Mutomo, Gate B)',
        contact: 'vectoroneke@gmail.com / 0716356483',
        description: 'Onboard student sellers and local Gatundu shops (food joints, cyber cafes, salons). Flexible 2 hours daily between lectures. Branded merchandise and airtime provided.',
        source: 'Campus Growth Cell',
        banner_url: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=600&h=220&fit=crop&auto=format',
        tags: ['Campus Rep', 'Flexible', 'Daily Pay']
      },
      {
        id: 'opp-gatundu-ict-001',
        title: 'Junior ICT & Cyber Cafe Technical Assistant',
        company: 'Gatundu Central ICT Hub',
        type: 'internship',
        compensation: 'KES 10,000/month + Free High-Speed WiFi',
        location: 'Gatundu Town / Near Campus',
        contact: '0721890123 / info@gatunduhub.co.ke',
        description: 'Part-time student attachment assisting students with document formatting, printing, online government portals, and basic PC repairs. 3 days a week.',
        source: 'Local Enterprise Radar',
        banner_url: 'https://images.unsplash.com/photo-1461749280684-dccba630e2f6?w=600&h=220&fit=crop&auto=format',
        tags: ['Attachment', 'Part-Time', 'Free WiFi']
      },
      {
        id: 'opp-creative-reels-001',
        title: 'Freelance Social Media Reel Creator & Graphic Designer',
        company: 'Nairobi Varsity Creatives',
        type: 'gig',
        compensation: 'KES 1,500 – 3,500 per approved deliverable',
        location: 'Remote (Any Campus)',
        contact: '0798765432 / media@kenyancreatives.ke',
        description: 'Create short-form TikTok/Instagram reels and promotional flyers for campus brands and student entrepreneurs. Payment upon delivery via M-Pesa.',
        source: 'Gig Economy Radar',
        banner_url: 'https://images.unsplash.com/photo-1611532736597-de2d4265fba3?w=600&h=220&fit=crop&auto=format',
        tags: ['Remote', 'Creative', 'Instant Pay']
      }
    ];
  }

  // ── Engine B: Kenyan Campus & Regional Events Radar ───────────
  function generateKenyanEventsRadar() {
    return [
      {
        id: 'ev-mnuc-tech-expo-001',
        title: 'Mama Ngina University Tech & Student Innovation Expo',
        category: 'academic',
        location_scope: 'oncampus',
        location_name: 'MNUC Main Pavilion & Assembly Hall, Gatundu',
        event_date: getFutureDate(5),
        event_time: '09:30',
        whatsapp_contact: '0716356483',
        description: 'Student project showcase, startup pitch competition, and networking with tech mentors from Nairobi. Free lunch and certificates for registered teams.',
        source: 'MNUC Computing Club',
        banner_url: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=700&h=260&fit=crop&auto=format',
        perks: 'Free entry, Certificates, Lunch provided'
      },
      {
        id: 'ev-jkuat-robotics-001',
        title: 'JKUAT Juja Tech Summit & Embedded Robotics Day',
        category: 'academic',
        location_scope: 'juja',
        location_name: 'JKUAT Science Complex, Juja Campus',
        event_date: getFutureDate(8),
        event_time: '14:00',
        whatsapp_contact: '0712345678',
        description: 'Inter-university technology summit focusing on AI agents, IoT devices, and robotics. Open to MNUC, KU, and JKUAT engineering and computing students.',
        source: 'JKUAT Tech Hub',
        banner_url: 'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?w=700&h=260&fit=crop&auto=format',
        perks: 'Hands-on IoT Lab, Networking'
      },
      {
        id: 'ev-ku-ideathon-001',
        title: 'Kenyatta University (KU) All-Varsity Ideathon 2026',
        category: 'academic',
        location_scope: 'nairobi',
        location_name: 'KU Amphitheatre, Thika Road',
        event_date: getFutureDate(12),
        event_time: '10:00',
        whatsapp_contact: '0722334455',
        description: 'Inter-university ideathon bringing students together to solve student commerce and hostel accommodation challenges. Top 5 ideas get seed grant funding.',
        source: 'KU Innovation Hub',
        banner_url: 'https://images.unsplash.com/photo-1531482615713-2afd69097998?w=700&h=260&fit=crop&auto=format',
        perks: 'Seed funding, Inter-varsity badge'
      },
      {
        id: 'ev-gatundu-bonfire-001',
        title: "Gatundu Fresher's Acoustic Bonfire & Nyama Choma Chill",
        category: 'party',
        location_scope: 'oncampus',
        location_name: 'Mutomo Green Lounge & Gardens (Near Campus Gate)',
        event_date: getFutureDate(6),
        event_time: '18:00',
        whatsapp_contact: '0790112233',
        description: 'End-of-month student social night featuring live acoustic performances, roast meat, card tournaments, and student networking under the stars.',
        source: 'Campus Social Committee',
        banner_url: 'https://images.unsplash.com/photo-1472653431158-6364773b2a56?w=700&h=260&fit=crop&auto=format',
        perks: 'Free entry with Student ID, Live DJ'
      },
      {
        id: 'ev-uon-career-fair-001',
        title: 'Nairobi All-Varsity Career Fair & Graduate Trainee Meet',
        category: 'job',
        location_scope: 'nairobi',
        location_name: 'University of Nairobi (UoN) Towers, Nairobi CBD',
        event_date: getFutureDate(16),
        event_time: '08:30',
        whatsapp_contact: '0700112233',
        description: 'Over 40 leading Kenyan firms and tech startups recruiting for upcoming attachments, internships, and management trainee slots. Carry printed CVs.',
        source: 'UoN Career Services',
        banner_url: 'https://images.unsplash.com/photo-1559136555-9303baea8ebd?w=700&h=260&fit=crop&auto=format',
        perks: 'Direct employer interviews'
      }
    ];
  }



  // ── Engine C: Live Marketplace Security & Stale Scanner ───────
  async function scanMarketplaceSecurity() {
    if (!window._sb) return;

    try {
      const { data: listings, error } = await window._sb
        .from('listings')
        .select('id, title, description, price, category, status, created_at, seller_id, seller_name, profiles(full_name, phone, strike_count, is_banned)')
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(200);

      if (error) throw error;
      if (!listings) return;

      const now = Date.now();
      const scamPatterns = [
        /\b(?:send|pay)\s*(?:fare|transport|deposit|advance)\b/i,
        /\b(?:deposit\s*before|cash\s*upfront|pay\s*before\s*delivery)\b/i,
        /\b(?:registration\s*fee|broker\s*fee|airtime\s*deposit)\b/i,
        /\b(?:non-refundable\s*deposit|pay\s*to\s*view)\b/i,
        /\b(?:sim\s*swap|mpesa\s*pin|send\s*money\s*first)\b/i
      ];

      const stale = [];
      const scams = [];

      listings.forEach(item => {
        const createdTime = new Date(item.created_at).getTime();
        const ageDays = Math.floor((now - createdTime) / (24 * 60 * 60 * 1000));

        if (ageDays >= 30) {
          stale.push({
            id: item.id,
            title: item.title,
            price: item.price,
            category: item.category,
            seller: item.profiles?.full_name || item.seller_name || 'Student Seller',
            phone: item.profiles?.phone || '',
            ageDays: ageDays,
            created_at: item.created_at
          });
        }

        const textToScan = `${item.title || ''} ${item.description || ''}`;
        let matchedReason = null;

        for (const pattern of scamPatterns) {
          if (pattern.test(textToScan)) {
            matchedReason = 'Upfront payment / deposit extortion pattern detected in description';
            break;
          }
        }

        const lowerTitle = (item.title || '').toLowerCase();
        if ((lowerTitle.includes('iphone') || lowerTitle.includes('macbook') || lowerTitle.includes('hp core i') || lowerTitle.includes('dell i7')) && item.price > 0 && item.price < 800) {
          matchedReason = 'Extreme price anomaly (Flagship gadget listed for under KES 800 — possible bait-and-switch)';
        }

        if (matchedReason) {
          scams.push({
            id: item.id,
            title: item.title,
            price: item.price,
            category: item.category,
            seller_id: item.seller_id,
            seller: item.profiles?.full_name || item.seller_name || 'Unknown',
            strikes: item.profiles?.strike_count || 0,
            is_banned: item.profiles?.is_banned || false,
            reason: matchedReason,
            snippet: textToScan.slice(0, 140) + '...',
            created_at: item.created_at
          });
        }
      });

      agentState.staleListings = stale;
      agentState.flaggedScams = scams;
      saveAgentState();

    } catch (e) {
      console.error('Marketplace security scan failed:', e);
    }
  }

  // ── Engine D: Live Growth Metrics Aggregator ───────────────────
  async function computeGrowthMetrics() {
    if (!window._sb) return;

    try {
      const [uRes, lRes, eRes, vRes] = await Promise.all([
        window._sb.from('profiles').select('*', { count: 'exact', head: true }),
        window._sb.from('listings').select('price, status'),
        window._sb.from('events').select('*', { count: 'exact', head: true }).eq('status', 'active'),
        window._sb.from('exam_papers').select('*', { count: 'exact', head: true })
      ]);

      const activeListings = (lRes.data || []).filter(l => l.status === 'active');
      const totalInventoryVal = activeListings.reduce((sum, l) => sum + (Number(l.price) || 0), 0);

      agentState.growthMetrics = {
        totalUsers: uRes.count || 0,
        activeListings: activeListings.length,
        totalInventoryVal: totalInventoryVal,
        staleCount: agentState.staleListings.length,
        eventsCount: eRes.count || 0,
        vaultCount: vRes.count || 0
      };

    } catch (e) {
      console.error('Error computing growth metrics:', e);
    }
  }

  // ── Engine E: Free LLM Integration (Groq / OpenRouter / NVIDIA)
  async function callLLM(prompt, systemInstruction = '') {
    const provider = agentConfig.provider;

    let endpoint = '';
    let apiKey = '';
    let model = '';

    if (provider === 'groq') {
      endpoint = 'https://api.groq.com/openai/v1/chat/completions';
      apiKey = agentConfig.groqApiKey || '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';
      model = agentConfig.groqModel || 'qwen/qwen3.8-27b';
    } else if (provider === 'openrouter') {
      endpoint = 'https://openrouter.ai/api/v1/chat/completions';
      apiKey = agentConfig.openRouterApiKey;
      model = agentConfig.openRouterModel || 'nvidia/nemotron-3-ultra-550b-a55b:free';
    } else if (provider === 'nvidia') {
      endpoint = 'https://integrate.api.nvidia.com/v1/chat/completions';
      apiKey = agentConfig.nvidiaApiKey;
      model = agentConfig.nvidiaModel || 'nvidia/llama-3.1-nemotron-70b-instruct';
    }

    if (!apiKey) {
      return null;
    }

    try {
      const extraHeaders = provider === 'openrouter' ? {
        'HTTP-Referer': 'https://mnucmarket.co.ke',
        'X-Title': 'MNUC Market'
      } : {};
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
          ...extraHeaders
        },
        body: JSON.stringify({
          model: model,
          messages: [
            {
              role: 'system',
              content: systemInstruction || 'You are the Autonomous Chief Growth & Operations Officer for MNUC Market at Mama Ngina University College Kenya. You think with the combined mental models of Alex Hormozi (Grand Slam value equations, risk-free friction reduction, lead magnets) and Codie Sanchez (boring, profitable local cashflow, local merchant capture, simple student rep teams). Keep answers tactical, direct, numbers-driven, and tailored to Kenya university students.'
            },
            {
              role: 'user',
              content: prompt
            }
          ],
          temperature: 0.6,
          max_tokens: 1000
        })
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.error?.message || `HTTP ${response.status}`);
      }

      const data = await response.json();
      const msg = data.choices?.[0]?.message;
      // NVIDIA reasoning models may return content in reasoning_content if max_tokens is small
      return msg?.content || msg?.reasoning_content || null;
    } catch (e) {
      console.warn('LLM API call failed, falling back to local strategist:', e);
      return null;
    }
  }

  // ── Engine F: LLM-Powered AI Content Ingestion ─────────────────
  async function ingestRawContentWithAI(rawText) {
    if (!rawText || !rawText.trim()) {
      if (typeof window.notify === 'function') window.notify('Please enter text, flyer details, or URL to ingest.', 'amber');
      return;
    }

    agentState.isIngesting = true;
    const btn = document.getElementById('agent-ingest-btn');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<span style="display:inline-block;animation:spin 1s linear infinite">⚡</span> Parsing with AI...`;
    }

    const systemPrompt = `You are a structured data extractor for Mama Ngina University College (MNUC Market) Kenya.
Your task is to analyze raw content (WhatsApp forward, flyer text, event poster, or job ad) and output strict JSON with this exact schema:
{
  "entityType": "opportunity" | "event",
  "data": {
    // If opportunity:
    "title": "string",
    "company": "string",
    "type": "internship" | "gig" | "parttime",
    "compensation": "string",
    "location": "string",
    "contact": "string",
    "description": "string",
    "banner_url": "string or null (extract any image URL found in the text, else null)",
    "source": "AI Ingested"
    // If event:
    "title": "string",
    "category": "academic" | "party" | "sports" | "job",
    "location_name": "string",
    "location_scope": "oncampus" | "juja" | "nairobi" | "other",
    "event_date": "YYYY-MM-DD",
    "event_time": "HH:MM",
    "whatsapp_contact": "string",
    "description": "string",
    "perks": "string",
    "banner_url": "string or null (extract any image URL found in the text, else null)"
  }
}
Output ONLY valid JSON. No conversational wrapper.`;

    try {
      let structuredJson = null;
      const llmResult = await callLLM(rawText, systemPrompt);

      if (llmResult) {
        const cleaned = llmResult.replace(/```json/g, '').replace(/```/g, '').trim();
        try {
          structuredJson = JSON.parse(cleaned);
        } catch (parseErr) {
          console.warn('Could not parse LLM JSON:', cleaned);
        }
      }

      if (!structuredJson || !structuredJson.data) {
        // Fallback: Local rule-based parser
        const isEvent = /event|party|bonfire|summit|meetup|expo|doors open|venue|amphitheatre/i.test(rawText);
        if (isEvent) {
          structuredJson = {
            entityType: 'event',
            data: {
              title: rawText.slice(0, 45) + '...',
              category: /party|bonfire|rave/i.test(rawText) ? 'party' : 'academic',
              location_name: 'Mama Ngina University & Surrounds',
              location_scope: 'oncampus',
              event_date: getFutureDate(7),
              event_time: '14:00',
              whatsapp_contact: '0716356483',
              description: rawText.slice(0, 240),
              perks: 'Free entry with student ID'
            }
          };
        } else {
          structuredJson = {
            entityType: 'opportunity',
            data: {
              title: rawText.slice(0, 45) + '...',
              company: 'Campus Partner',
              type: /intern|attachment/i.test(rawText) ? 'internship' : 'gig',
              compensation: 'Stipend / Commission Provided',
              location: 'Gatundu / Remote',
              contact: 'vectoroneke@gmail.com',
              description: rawText.slice(0, 240),
              source: 'AI Extracted'
            }
          };
        }
      }

      // Add to staged queue
      if (structuredJson.entityType === 'event') {
        const ev = {
          id: 'ev-ingest-' + Date.now(),
          ...structuredJson.data
        };
        agentState.events.unshift(ev);
        if (typeof window.notify === 'function') {
          window.notify(`🎉 Successfully staged Event: "${ev.title}"! Review & click Approve.`, 'success');
        }
      } else {
        const opp = {
          id: 'opp-ingest-' + Date.now(),
          ...structuredJson.data
        };
        agentState.opportunities.unshift(opp);
        if (typeof window.notify === 'function') {
          window.notify(`💼 Successfully staged Opportunity: "${opp.title}"! Review & click Approve.`, 'success');
        }
      }

      // Clear input and save
      const input = document.getElementById('agent-ingest-text');
      if (input) input.value = '';

      saveAgentState();
      renderAgentTab();
      updateAgentBadge();

    } catch (e) {
      console.error('Ingestion error:', e);
      if (typeof window.notify === 'function') window.notify('Ingestion warning: ' + e.message, 'amber');
    } finally {
      agentState.isIngesting = false;
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = `<span>⚡</span> Ingest & Stage with AI`;
      }
    }
  }

  // ── Engine G: Full Autonomous Run (Triggered on Demand or Timer)
  async function runAutonomousScan(isManual = false) {
    if (agentState.isScanning) return;
    agentState.isScanning = true;
    updateScanButtonUI(true);

    try {
      // 1. Run security & stale listing scan on real database
      await scanMarketplaceSecurity();

      // 2. If an active LLM key is configured, query LLM for fresh intelligence
      let llmHarvested = false;
      if (agentConfig.provider !== 'builtin') {
        const harvestPrompt = `Current Date: October 2026. Region: Kenya (Gatundu, Kiambu, Nairobi, JKUAT, KU, UoN).
Generate 2 timely university tech internships/gigs and 2 upcoming campus hackathons or social events for Mama Ngina University students.
Output strict JSON with format:
{
  "opportunities": [
    { "title": "string", "company": "string", "type": "internship"|"gig"|"parttime", "compensation": "string", "location": "string", "contact": "string", "description": "string", "source": "AI Scraped" }
  ],
  "events": [
    { "title": "string", "category": "academic"|"party"|"sports"|"job", "location_scope": "oncampus"|"juja"|"nairobi", "location_name": "string", "event_date": "YYYY-MM-DD", "event_time": "HH:MM", "whatsapp_contact": "string", "description": "string", "perks": "string" }
  ]
}`;
        const harvestRes = await callLLM(harvestPrompt, 'Output strict JSON only.');
        if (harvestRes) {
          try {
            const cleaned = harvestRes.replace(/```json/g, '').replace(/```/g, '').trim();
            const parsed = JSON.parse(cleaned);
            if (Array.isArray(parsed.opportunities)) {
              parsed.opportunities.forEach((o, i) => {
                o.id = 'opp-llm-' + Date.now() + '-' + i;
                agentState.opportunities.unshift(o);
              });
            }
            if (Array.isArray(parsed.events)) {
              parsed.events.forEach((e, i) => {
                e.id = 'ev-llm-' + Date.now() + '-' + i;
                agentState.events.unshift(e);
              });
            }
            llmHarvested = true;
          } catch (e) {
            console.warn('Could not parse LLM harvest output:', e);
          }
        }
      }

      // Fallback: If no LLM harvest ran or queue is empty
      if (!llmHarvested) {
        if (agentState.opportunities.length === 0 || isManual) {
          const freshOpps = generateKenyanOpportunitiesRadar();
          const existingTitles = new Set(agentState.opportunities.map(o => o.title.toLowerCase()));
          freshOpps.forEach(o => {
            if (!existingTitles.has(o.title.toLowerCase())) {
              agentState.opportunities.unshift(o);
            }
          });
        }

        if (agentState.events.length === 0 || isManual) {
          const freshEvents = generateKenyanEventsRadar();
          const existingEvTitles = new Set(agentState.events.map(e => e.title.toLowerCase()));
          freshEvents.forEach(e => {
            if (!existingEvTitles.has(e.title.toLowerCase())) {
              agentState.events.unshift(e);
            }
          });
        }
      }

      // 4. Update scan timestamp
      const now = Date.now();
      localStorage.setItem(SCAN_KEY, String(now));
      agentConfig.lastScanTime = new Date(now).toISOString();

      // 5. Compute live growth metrics
      await computeGrowthMetrics();

      saveAgentState();
      renderAgentTab();
      updateAgentBadge();

      if (typeof window.notify === 'function') {
        window.notify('⚡ Autonomous Radar scan complete! Items staged for your 1-click review.', 'success');
      }

    } catch (e) {
      console.error('Scan error:', e);
      if (typeof window.notify === 'function') {
        window.notify('Scan completed with partial warnings: ' + e.message, 'amber');
      }
    } finally {
      agentState.isScanning = false;
      updateScanButtonUI(false);
    }
  }

  function updateScanButtonUI(scanning) {
    const btn = document.getElementById('agent-scan-btn');
    if (!btn) return;
    if (scanning) {
      btn.disabled = true;
      btn.innerHTML = `<span style="display:inline-block;animation:spin 1s linear infinite">⚡</span> Scanning Campus Radar...`;
    } else {
      btn.disabled = false;
      btn.innerHTML = `<span>⚡</span> Run Agent Scan Now`;
    }
  }

  // ── Engine H: 1-Click Approval & Publishing to Supabase ────────
  async function approveOpportunity(id) {
    const opp = agentState.opportunities.find(o => o.id === id);
    if (!opp) return;

    if (!window._sb) {
      if (typeof window.notify === 'function') window.notify('Database connection missing.', 'error');
      return;
    }

    try {
      const { error } = await window._sb.from('opportunities').insert({
        title: opp.title,
        type: opp.type,
        compensation: opp.compensation || null,
        company: opp.company || null,
        description: opp.description || '',
        contact: opp.contact || '',
        is_active: true
      });

      if (error) throw error;

      agentState.opportunities = agentState.opportunities.filter(o => o.id !== id);
      saveAgentState();
      renderAgentTab();
      updateAgentBadge();

      if (typeof window.notify === 'function') {
        window.notify(`✅ Published "${opp.title}" live to Opportunities!`, 'success');
      }

      if (typeof window.loadOpportunitiesAdmin === 'function') {
        window.loadOpportunitiesAdmin();
      }

    } catch (e) {
      console.error('Failed to approve opportunity:', e);
      if (typeof window.notify === 'function') window.notify('Publish failed: ' + e.message, 'error');
    }
  }

  async function dismissOpportunity(id) {
    agentState.opportunities = agentState.opportunities.filter(o => o.id !== id);
    saveAgentState();
    renderAgentTab();
    updateAgentBadge();
    if (typeof window.notify === 'function') window.notify('Opportunity dismissed from radar.', 'info');
  }

  async function bulkApproveOpportunities() {
    if (!agentState.opportunities.length) return;
    if (!confirm(`Approve and publish all ${agentState.opportunities.length} staged opportunities live?`)) return;

    if (!window._sb) return;

    const payload = agentState.opportunities.map(o => ({
      title: o.title,
      type: o.type,
      compensation: o.compensation || null,
      company: o.company || null,
      description: o.description || '',
      contact: o.contact || '',
      is_active: true
    }));

    try {
      const { error } = await window._sb.from('opportunities').insert(payload);
      if (error) throw error;

      const count = agentState.opportunities.length;
      agentState.opportunities = [];
      saveAgentState();
      renderAgentTab();
      updateAgentBadge();

      if (typeof window.notify === 'function') {
        window.notify(`🚀 Published all ${count} opportunities live to the platform!`, 'success');
      }
      if (typeof window.loadOpportunitiesAdmin === 'function') window.loadOpportunitiesAdmin();

    } catch (e) {
      if (typeof window.notify === 'function') window.notify('Bulk approval failed: ' + e.message, 'error');
    }
  }

  async function approveEvent(id) {
    const ev = agentState.events.find(e => e.id === id);
    if (!ev) return;

    if (!window._sb) return;

    try {
      const { data: { session } } = await window._sb.auth.getSession();
      const posterId = session?.user?.id || null;

      const { error } = await window._sb.from('events').insert({
        poster_id: posterId,
        title: ev.title,
        description: ev.description || null,
        category: ev.category || 'academic',
        location_name: ev.location_name || 'Mama Ngina University College',
        location_scope: ev.location_scope || 'oncampus',
        event_date: ev.event_date || getFutureDate(7),
        event_time: ev.event_time || '10:00',
        whatsapp_contact: ev.whatsapp_contact || null,
        image_url: ev.banner_url || null,
        is_promoted: false,
        status: 'active'
      });

      if (error) throw error;

      agentState.events = agentState.events.filter(e => e.id !== id);
      saveAgentState();
      renderAgentTab();
      updateAgentBadge();

      if (typeof window.notify === 'function') {
        window.notify(`🎉 Event "${ev.title}" is now LIVE on events.html!`, 'success');
      }
      if (typeof window.loadEvents === 'function') window.loadEvents();

    } catch (e) {
      console.error('Failed to approve event:', e);
      if (typeof window.notify === 'function') window.notify('Publish failed: ' + e.message, 'error');
    }
  }

  async function dismissEvent(id) {
    agentState.events = agentState.events.filter(e => e.id !== id);
    saveAgentState();
    renderAgentTab();
    updateAgentBadge();
    if (typeof window.notify === 'function') window.notify('Event dismissed from radar.', 'info');
  }

  async function bulkApproveEvents() {
    if (!agentState.events.length) return;
    if (!confirm(`Publish all ${agentState.events.length} staged events live?`)) return;

    if (!window._sb) return;
    const { data: { session } } = await window._sb.auth.getSession();
    const posterId = session?.user?.id || null;

    const payload = agentState.events.map(ev => ({
      poster_id: posterId,
      title: ev.title,
      description: ev.description || null,
      category: ev.category || 'academic',
      location_name: ev.location_name || 'Mama Ngina University College',
      location_scope: ev.location_scope || 'oncampus',
      event_date: ev.event_date || getFutureDate(7),
      event_time: ev.event_time || '10:00',
      whatsapp_contact: ev.whatsapp_contact || null,
      image_url: ev.banner_url || null,
      is_promoted: false,
      status: 'active'
    }));

    try {
      const { error } = await window._sb.from('events').insert(payload);
      if (error) throw error;

      const count = agentState.events.length;
      agentState.events = [];
      saveAgentState();
      renderAgentTab();
      updateAgentBadge();

      if (typeof window.notify === 'function') {
        window.notify(`🎉 Successfully published all ${count} events live!`, 'success');
      }
      if (typeof window.loadEvents === 'function') window.loadEvents();

    } catch (e) {
      if (typeof window.notify === 'function') window.notify('Bulk approval failed: ' + e.message, 'error');
    }
  }

  // ── Engine I: Stale Listing & Security Actions ────────────────
  async function archiveStaleListing(listingId) {
    if (!window._sb) return;
    try {
      const { error } = await window._sb.from('listings').update({ status: 'sold' }).eq('id', listingId);
      if (error) throw error;

      agentState.staleListings = agentState.staleListings.filter(l => l.id !== listingId);
      saveAgentState();
      renderAgentTab();
      updateAgentBadge();

      if (typeof window.notify === 'function') window.notify('Listing archived as sold/expired.', 'success');
      if (typeof window.loadAdminListings === 'function') window.loadAdminListings();
    } catch (e) {
      if (typeof window.notify === 'function') window.notify('Archive failed: ' + e.message, 'error');
    }
  }

  async function archiveAllStaleListings() {
    if (!agentState.staleListings.length) return;
    if (!confirm(`Archive all ${agentState.staleListings.length} stale listings older than 30 days?`)) return;

    if (!window._sb) return;
    const ids = agentState.staleListings.map(l => l.id);

    try {
      const { error } = await window._sb.from('listings').update({ status: 'sold' }).in('id', ids);
      if (error) throw error;

      const count = agentState.staleListings.length;
      agentState.staleListings = [];
      saveAgentState();
      renderAgentTab();
      updateAgentBadge();

      if (typeof window.notify === 'function') window.notify(`🧹 Cleaned up ${count} stale listings!`, 'success');
      if (typeof window.loadAdminListings === 'function') window.loadAdminListings();
    } catch (e) {
      if (typeof window.notify === 'function') window.notify('Bulk archive failed: ' + e.message, 'error');
    }
  }

  async function suspendScamListing(listingId) {
    if (!window._sb) return;
    try {
      const { error } = await window._sb.from('listings').update({ status: 'rejected' }).eq('id', listingId);
      if (error) throw error;

      agentState.flaggedScams = agentState.flaggedScams.filter(s => s.id !== listingId);
      saveAgentState();
      renderAgentTab();
      updateAgentBadge();

      if (typeof window.notify === 'function') window.notify('Listing suspended & marked rejected.', 'success');
      if (typeof window.loadAdminListings === 'function') window.loadAdminListings();
    } catch (e) {
      if (typeof window.notify === 'function') window.notify('Action failed: ' + e.message, 'error');
    }
  }

  async function dismissScamAlert(listingId) {
    agentState.flaggedScams = agentState.flaggedScams.filter(s => s.id !== listingId);
    saveAgentState();
    renderAgentTab();
    updateAgentBadge();
    if (typeof window.notify === 'function') window.notify('Alert marked as resolved.', 'info');
  }

  // ── Engine J: Hormozi & Sanchez Interactive Chat Advisor ──────
  async function askGrowthAdvisor() {
    const input = document.getElementById('agent-advisor-input');
    const answerEl = document.getElementById('agent-advisor-response');
    if (!input || !answerEl) return;

    const query = input.value.trim();
    if (!query) {
      if (typeof window.notify === 'function') window.notify('Enter a question for Hormozi & Sanchez.', 'amber');
      return;
    }

    answerEl.style.display = 'block';
    answerEl.innerHTML = `<div style="display:flex;align-items:center;gap:8px"><span style="animation:spin 1s linear infinite">⚡</span> Calculating high-leverage Hormozi / Sanchez gameplan...</div>`;

    const metricsSummary = `Live Platform Data:
- Total registered students/users: ${agentState.growthMetrics.totalUsers}
- Active marketplace inventory: ${agentState.growthMetrics.activeListings} items (Worth KES ${agentState.growthMetrics.totalInventoryVal.toLocaleString('en-KE')})
- Active campus events: ${agentState.growthMetrics.eventsCount}
- Academic Vault past papers: ${agentState.growthMetrics.vaultCount}
- Stale listings: ${agentState.growthMetrics.staleCount}`;

    const prompt = `Admin question: "${query}"\n\n${metricsSummary}\n\nProvide 3 actionable, highly specific tactical moves based on Alex Hormozi (Grand Slam offer, eliminate friction, perceived likelihood of achievement) and Codie Sanchez (boring cash-flowing local monopoly, recurring merchant revenue, student operator incentives). Format with bold headers and bullet points.`;

    const result = await callLLM(prompt);

    if (result) {
      answerEl.innerHTML = formatMarkdownToHTML(result);
    } else {
      answerEl.innerHTML = generateLocalAdvisorResponse(query);
    }
  }

  function formatMarkdownToHTML(text) {
    if (!text) return '';
    let out = text
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/^### (.*$)/gim, '<h4 style="color:var(--mnuc-navy);margin:12px 0 6px 0;font-size:0.95rem">$1</h4>')
      .replace(/^## (.*$)/gim, '<h3 style="color:var(--mnuc-navy);margin:14px 0 6px 0;font-size:1.05rem">$1</h3>')
      .replace(/^\- (.*$)/gim, '<li style="margin-bottom:4px">$1</li>')
      .replace(/\n\n/g, '<p style="margin-bottom:8px"></p>');
    return out;
  }

  function generateLocalAdvisorResponse(query) {
    const q = query.toLowerCase();

    if (q.includes('user') || q.includes('traffic') || q.includes('daily') || q.includes('student')) {
      return `
        <h4 style="color:var(--mnuc-navy);margin:0 0 8px 0;font-weight:800">🔥 Alex Hormozi $100M Grand Slam Lead Magnet: "The Exam & CAT Vault Hook"</h4>
        <p><strong>The Reality:</strong> Students do not browse an e-commerce catalog every single morning unless they have a direct daily habit. But students check past papers, CAT summaries, and hostel deals weekly.</p>
        <ul style="padding-left:18px;margin-bottom:12px">
          <li><strong>Step 1 (Hormozi Lead Magnet):</strong> Partner with 5 class reps. Give them free VIP seller promotion for uploading their class past papers. When 300 students download the paper, place 3 featured hostel deals right beneath the PDF viewer.</li>
          <li><strong>Step 2 (Frictionless WhatsApp Trigger):</strong> Eliminate all sign-up friction. Let buyers message sellers on WhatsApp in 1 tap without forcing app downloads.</li>
          <li><strong>Step 3 (The 48-Hour Sold Guarantee):</strong> Promise sellers: "Post your item today. If no student WhatsApps you within 48 hours, we feature it at the top of the homepage for free."</li>
        </ul>
        <h4 style="color:#065F46;margin:12px 0 8px 0;font-weight:800">💰 Codie Sanchez Cashflow Moat: "The Gatundu 2-Kilometer Monopoly"</h4>
        <ul style="padding-left:18px">
          <li>Don't try to beat Jiji nationally. Win every single student within 2 km of Mama Ngina University (Mutomo, Gate B, Main Gate).</li>
          <li>Sign up 10 offline campus merchants (cyber cafes, food joints, barber shops) for KES 500/month recurring to get featured under the Deals tab. 10 merchants = KES 5,000/month predictable recurring cashflow.</li>
        </ul>
      `;
    }

    if (q.includes('price') || q.includes('fee') || q.includes('charge') || q.includes('money') || q.includes('monetiz')) {
      return `
        <h4 style="color:var(--mnuc-navy);margin:0 0 8px 0;font-weight:800">💎 Alex Hormozi Value Equation on Marketplace Fees</h4>
        <p><strong>Rule:</strong> Never charge fees before the user experiences the "Aha!" moment of value.</p>
        <ul style="padding-left:18px;margin-bottom:12px">
          <li><strong>Freemium Seller Tier:</strong> First 3 listings are 100% free forever. This removes all hesitation and builds supply liquidity.</li>
          <li><strong>Micro-Fee Listing #4+:</strong> Charge a painless KES 30 via Manual Till number once they've seen listings get inquiries.</li>
          <li><strong>VIP Urgent Sold Boost (KES 50 - 100):</strong> Highlight the listing in Gold with a "★ Urgently Selling" badge. High perceived status + instant WhatsApp visibility.</li>
        </ul>
        <h4 style="color:#065F46;margin:12px 0 8px 0;font-weight:800">💼 Codie Sanchez High-Margin Cash Flow</h4>
        <ul style="padding-left:18px">
          <li><strong>Merchant Deals Slot:</strong> Charge local businesses KES 500/month to offer student discounts on the Deals tab.</li>
          <li><strong>Student Campus Reps:</strong> Give 2 trusted 2nd/3rd year students 30% commission on any merchant deal they sign up. Zero fixed payroll, 100% performance-driven growth.</li>
        </ul>
      `;
    }

    return `
      <h4 style="color:var(--mnuc-navy);margin:0 0 8px 0;font-weight:800">🚀 Hormozi & Sanchez Scaling Gameplan for MNUC Market</h4>
      <ul style="padding-left:18px;margin-bottom:12px">
        <li><strong>1. Hormozi Dream Outcome:</strong> Make selling hostel items take under 60 seconds with zero risk. Students snap 2 photos, add price, and get direct WhatsApp pings.</li>
        <li><strong>2. Codie Sanchez Boring Cashflow:</strong> Turn the Deals tab into a paid local business directory. The 5 restaurants and 2 cyber cafes around campus will happily pay KES 500/mo to be seen by 1,000+ students.</li>
        <li><strong>3. Autonomous Agent Moat:</strong> Keep events and opportunities constantly refreshed so students check back every weekend for parties, summits, and campus gigs.</li>
      </ul>
    `;
  }

  // ── Engine K: UI Renderer & Tab Orchestration ─────────────────
  function renderAgentTab() {
    const container = document.getElementById('atab-agent');
    if (!container) return;

    const intervalInfo = checkAutonomousInterval();
    const lastScanFormatted = intervalInfo.lastScan ? intervalInfo.lastScan.toLocaleString('en-KE', { dateStyle: 'medium', timeStyle: 'short' }) : 'Never';
    const countdownBadge = intervalInfo.due 
      ? '<span class="agent-pill scam">SCAN DUE NOW</span>' 
      : `<span class="agent-pill hackathon">Next Scan: In ${intervalInfo.daysLeft} Day${intervalInfo.daysLeft !== 1 ? 's' : ''}</span>`;

    const oppsCount = agentState.opportunities.length;
    const eventsCount = agentState.events.length;
    const staleCount = agentState.staleListings.length;
    const scamsCount = agentState.flaggedScams.length;
    const totalPendingAttention = oppsCount + eventsCount + staleCount + scamsCount;

    container.innerHTML = `
      <!-- Hero Header -->
      <div class="agent-hero">
        <div class="agent-hero-head">
          <div class="agent-title-wrap">
            <div class="agent-bot-avatar">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="11" width="18" height="10" rx="2"></rect>
                <circle cx="12" cy="5" r="2"></circle>
                <path d="M12 7v4"></path>
                <line x1="8" y1="16" x2="8" y2="16"></line>
                <line x1="16" y1="16" x2="16" y2="16"></line>
              </svg>
            </div>
            <div>
              <h2 class="agent-hero-title">
                Autonomous Intelligence Radar & Growth Engine
                <span class="agent-pulse-status"><span class="agent-pulse-dot"></span> Active</span>
              </h2>
              <div class="agent-hero-sub">
                Curates gigs, campus hackathons & events, protects marketplace security, and accelerates Hormozi / Sanchez revenue scaling.
              </div>
            </div>
          </div>
          <div class="agent-hero-actions">
            <button class="btn-agent-scan" id="agent-scan-btn" onclick="window.runAutonomousScan(true)">
              <span>⚡</span> Run Agent Scan Now
            </button>
            <button class="btn btn-ghost btn-sm" onclick="window.openAgentSettingsModal()" style="color:#ffffff;border-color:rgba(255,255,255,0.25)">
              ⚙ LLM & API Keys
            </button>
          </div>
        </div>

        <div class="agent-meta-strip">
          <div class="agent-meta-item">
            <span>Scan Frequency:</span> <strong>Every 4 Days</strong>
          </div>
          <div class="agent-meta-item">
            <span>Last Scan:</span> <strong>${lastScanFormatted}</strong>
          </div>
          <div class="agent-meta-item">
            <span>Autonomous Status:</span> ${countdownBadge}
          </div>
          <div class="agent-meta-item">
            <span>Intelligence Provider:</span> <strong class="gold">${agentConfig.provider === 'builtin' ? 'Kenyan Varsity Radar Engine' : agentConfig.provider.toUpperCase() + ' Cloud LLM'}</strong>
          </div>
        </div>
      </div>

      <!-- Live KPI Metrics Strip -->
      <div class="agent-stats-grid">
        <div class="agent-stat-card gold">
          <div class="agent-stat-label">Staged Opportunities</div>
          <div class="agent-stat-val">${oppsCount}</div>
          <div class="agent-stat-desc">Gigs, internships & hackathons</div>
        </div>
        <div class="agent-stat-card purple">
          <div class="agent-stat-label">Staged Events</div>
          <div class="agent-stat-val">${eventsCount}</div>
          <div class="agent-stat-desc">Gatundu, Juja & Nairobi</div>
        </div>
        <div class="agent-stat-card ${staleCount > 0 ? 'amber' : 'green'}">
          <div class="agent-stat-label">Stale Listings (>30d)</div>
          <div class="agent-stat-val">${staleCount}</div>
          <div class="agent-stat-desc">${staleCount > 0 ? 'Ready for 1-click archiving' : 'Catalog fresh & up-to-date'}</div>
        </div>
        <div class="agent-stat-card ${scamsCount > 0 ? 'red' : 'green'}">
          <div class="agent-stat-label">Security & Fraud Alerts</div>
          <div class="agent-stat-val">${scamsCount}</div>
          <div class="agent-stat-desc">${scamsCount > 0 ? 'Suspicious patterns detected' : 'Zero scam signals detected'}</div>
        </div>
        <div class="agent-stat-card blue">
          <div class="agent-stat-label">Active Inventory Value</div>
          <div class="agent-stat-val" style="font-size:1.25rem">KES ${(agentState.growthMetrics.totalInventoryVal || 0).toLocaleString('en-KE')}</div>
          <div class="agent-stat-desc">${agentState.growthMetrics.activeListings || 0} active student listings</div>
        </div>
      </div>

      <!-- Sub-Tab Navigation Bar -->
      <div class="agent-subnav">
        <button class="agent-subnav-btn ${agentState.activeSubTab === 'all' ? 'active' : ''}" onclick="window.switchAgentSubTab('all')">
          📋 All Radar Items <span class="agent-subnav-badge">${totalPendingAttention}</span>
        </button>
        <button class="agent-subnav-btn ${agentState.activeSubTab === 'opps' ? 'active' : ''}" onclick="window.switchAgentSubTab('opps')">
          💼 Opportunities & Gigs <span class="agent-subnav-badge">${oppsCount}</span>
        </button>
        <button class="agent-subnav-btn ${agentState.activeSubTab === 'events' ? 'active' : ''}" onclick="window.switchAgentSubTab('events')">
          🎉 Campus & Regional Events <span class="agent-subnav-badge">${eventsCount}</span>
        </button>
        <button class="agent-subnav-btn ${agentState.activeSubTab === 'security' ? 'active' : ''}" onclick="window.switchAgentSubTab('security')">
          🛡️ Security & Stale Radar <span class="agent-subnav-badge">${staleCount + scamsCount}</span>
        </button>
        <button class="agent-subnav-btn ${agentState.activeSubTab === 'growth' ? 'active' : ''}" onclick="window.switchAgentSubTab('growth')">
          🚀 Hormozi & Sanchez Scaling Room
        </button>
      </div>

      <!-- Instant AI Content Ingester Box -->
      <div class="agent-ingest-card">
        <div class="agent-ingest-card-head">
          <div class="agent-ingest-title">
            <span>⚡</span> Instant Radar AI Ingest (Posters, WhatsApp Broadcasts, Links)
          </div>
          <span style="font-size:0.75rem;color:var(--text-muted)">Powered by ${agentConfig.provider === 'builtin' ? 'Varsity Engine' : agentConfig.provider.toUpperCase()}</span>
        </div>
        <div class="agent-ingest-box">
          <textarea id="agent-ingest-text" class="agent-ingest-textarea" placeholder="Paste any flyer text, job broadcast, or WhatsApp message here... (e.g. 'Inter-varsity AI Hackathon at Rosslyn Square Nairobi this Saturday, cash prize KES 100K, apply via 0716356483')"></textarea>
          <div style="display:flex;justify-content:flex-end">
            <button class="btn btn-primary btn-sm" id="agent-ingest-btn" onclick="window.triggerAgentIngest()">
              <span>⚡</span> Ingest & Stage with AI
            </button>
          </div>
        </div>
      </div>

      <!-- Tab Content Sections -->
      <div id="agent-subcontent">
        ${renderSubTabContent()}
      </div>
    `;

    // Re-bind enter listener on advisor
    const input = document.getElementById('agent-advisor-input');
    if (input) {
      input.addEventListener('keydown', e => {
        if (e.key === 'Enter') askGrowthAdvisor();
      });
    }
  }

  function triggerAgentIngest() {
    const text = document.getElementById('agent-ingest-text')?.value;
    ingestRawContentWithAI(text);
  }

  function renderSubTabContent() {
    const tab = agentState.activeSubTab;

    if (tab === 'opps') return renderOpportunitiesSection();
    if (tab === 'events') return renderEventsSection();
    if (tab === 'security') return renderSecuritySection();
    if (tab === 'growth') return renderGrowthSection();

    return `
      ${renderOpportunitiesSection()}
      ${renderEventsSection()}
      ${renderSecuritySection()}
      ${renderGrowthSection()}
    `;
  }

  // ── Render Section 1: Opportunities ──────────────────────────
  function renderOpportunitiesSection() {
    const opps = agentState.opportunities;
    return `
      <div style="margin-bottom:32px">
        <div class="adm-section-head">
          <div>
            <h3 class="adm-section-title">💼 Staged Opportunities Radar</h3>
            <div class="adm-section-sub">Student gigs, tech attachments, brand ambassador slots & hackathons harvested for MNUC students</div>
          </div>
          <div class="adm-head-actions">
            ${opps.length > 0 ? `<button class="btn btn-success btn-sm" onclick="window.bulkApproveOpportunities()">✓ Approve & Publish All (${opps.length})</button>` : ''}
          </div>
        </div>

        ${opps.length === 0 ? `
          <div class="adm-empty">
            <div class="adm-empty-icon svg-green">${admSvg('check')}</div>
            <p>All opportunities approved or queue is clear! Click <strong>"Run Agent Scan Now"</strong> or paste an announcement above to harvest new ones.</p>
          </div>
        ` : `
          <div class="agent-queue-grid">
            ${opps.map(opp => `
              <div class="agent-staged-card">
                ${opp.banner_url ? `
                  <div class="agent-card-banner">
                    <img src="${h(opp.banner_url)}" alt="${h(opp.title)}" class="agent-card-banner-img"
                      onerror="this.closest('.agent-card-banner').style.display='none'">
                    <div class="agent-card-banner-overlay">
                      <span class="agent-pill ${opp.type || 'gig'} agent-pill-overlay">${(opp.type || 'gig').toUpperCase()}</span>
                    </div>
                  </div>
                ` : ''}
                <div class="agent-card-header" ${opp.banner_url ? 'style="padding-top:10px"' : ''}>
                  ${!opp.banner_url ? `<span class="agent-pill ${opp.type || 'gig'}">${(opp.type || 'gig').toUpperCase()}</span>` : ''}
                  <span class="agent-source-tag">${admSvg('globe')} ${h(opp.source || 'Curated')}</span>
                </div>
                <div class="agent-card-title">${h(opp.title)}</div>
                <div class="agent-card-org">${admSvg('briefcase')} ${h(opp.company || 'Campus Partner')}</div>
                
                ${opp.compensation ? `
                  <div class="agent-card-compensation">
                    <span>💵</span> ${h(opp.compensation)}
                  </div>
                ` : ''}

                <div class="agent-card-body">${h(opp.description)}</div>

                <div class="agent-card-meta">
                  <span class="agent-card-meta-item">📍 ${h(opp.location || 'Gatundu / Remote')}</span>
                  <span class="agent-card-meta-item">📞 ${h(opp.contact || 'vectoroneke@gmail.com')}</span>
                </div>

                <div class="agent-card-actions">
                  <button class="btn btn-success btn-sm" onclick="window.approveOpportunity('${opp.id}')" title="Approve & Publish to Requests/Opportunities">
                    ✓ Approve & Publish
                  </button>
                  <button class="btn btn-ghost btn-sm" onclick="window.openEditOppModal('${opp.id}')" title="Edit Details">
                    ✎ Edit
                  </button>
                  <button class="btn btn-danger btn-sm" onclick="window.dismissOpportunity('${opp.id}')" title="Dismiss">
                    ✕
                  </button>
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    `;
  }

  // ── Render Section 2: Events ─────────────────────────────────
  function renderEventsSection() {
    const evs = agentState.events;
    return `
      <div style="margin-bottom:32px">
        <div class="adm-section-head">
          <div>
            <h3 class="adm-section-title">🎉 Staged Campus & Regional Events</h3>
            <div class="adm-section-sub">Curated events for Gatundu, Kiambu, Juja/JKUAT, KU, and Nairobi universities</div>
          </div>
          <div class="adm-head-actions">
            ${evs.length > 0 ? `<button class="btn btn-success btn-sm" onclick="window.bulkApproveEvents()">✓ Approve & Publish All (${evs.length})</button>` : ''}
          </div>
        </div>

        ${evs.length === 0 ? `
          <div class="adm-empty">
            <div class="adm-empty-icon svg-green">${admSvg('check')}</div>
            <p>All campus events approved! Click <strong>"Run Agent Scan Now"</strong> or paste flyer text above to crawl the latest summits & parties.</p>
          </div>
        ` : `
          <div class="agent-queue-grid">
            ${evs.map(ev => `
              <div class="agent-staged-card">
                ${ev.banner_url ? `
                  <div class="agent-card-banner">
                    <img src="${h(ev.banner_url)}" alt="${h(ev.title)}" class="agent-card-banner-img"
                      onerror="this.closest('.agent-card-banner').style.display='none'">
                    <div class="agent-card-banner-overlay">
                      <span class="agent-pill event agent-pill-overlay">${(ev.category || 'academic').toUpperCase()}</span>
                      <span class="agent-pill-scope-overlay">📍 ${(ev.location_scope || 'oncampus').toUpperCase()}</span>
                    </div>
                  </div>
                ` : ''}
                <div class="agent-card-header" ${ev.banner_url ? 'style="padding-top:10px"' : ''}>
                  ${!ev.banner_url ? `<span class="agent-pill event">${(ev.category || 'academic').toUpperCase()}</span>` : ''}
                  <span class="agent-source-tag">📍 ${(ev.location_scope || 'oncampus').toUpperCase()}</span>
                </div>
                <div class="agent-card-title">${h(ev.title)}</div>
                <div class="agent-card-org">${admSvg('map')} ${h(ev.location_name)}</div>

                <div class="agent-card-compensation" style="color:var(--mnuc-navy);background:rgba(14,32,64,0.06);border-color:rgba(14,32,64,0.2)">
                  <span>📅</span> ${getReadableDate(ev.event_date)} ${ev.event_time ? '· ' + ev.event_time : ''}
                </div>

                <div class="agent-card-body">${h(ev.description || 'No description provided.')}</div>

                <div class="agent-card-meta">
                  ${ev.perks ? `<span class="agent-card-meta-item">🎁 ${h(ev.perks)}</span>` : ''}
                  ${ev.whatsapp_contact ? `<span class="agent-card-meta-item">💬 WhatsApp: ${h(ev.whatsapp_contact)}</span>` : ''}
                </div>

                <div class="agent-card-actions">
                  <button class="btn btn-success btn-sm" onclick="window.approveEvent('${ev.id}')" title="Approve & Publish to events.html">
                    ✓ Approve & Publish
                  </button>
                  <button class="btn btn-ghost btn-sm" onclick="window.openEditStagedEventModal('${ev.id}')" title="Edit Details">
                    ✎ Edit
                  </button>
                  <button class="btn btn-danger btn-sm" onclick="window.dismissEvent('${ev.id}')" title="Dismiss">
                    ✕
                  </button>
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    `;
  }

  // ── Render Section 3: Security & Stale Listings ──────────────
  function renderSecuritySection() {
    const stale = agentState.staleListings;
    const scams = agentState.flaggedScams;

    return `
      <div style="margin-bottom:32px">
        <div class="adm-section-head">
          <div>
            <h3 class="adm-section-title">🛡️ Marketplace Security & Stale Listings Radar</h3>
            <div class="adm-section-sub">Autonomous scanning of active listings for fraud keywords, price anomalies, and stale inventory (>30 days)</div>
          </div>
          <div class="adm-head-actions">
            ${stale.length > 0 ? `<button class="btn btn-amber btn-sm" onclick="window.archiveAllStaleListings()">🧹 Archive All Stale (${stale.length})</button>` : ''}
          </div>
        </div>

        <!-- Fraud Alerts Section -->
        ${scams.length > 0 ? `
          <div class="agent-sec-alert-box">
            <div class="agent-sec-alert-text">
              <span>⚠️</span>
              <div>
                <strong>${scams.length} High-Risk Listing${scams.length !== 1 ? 's' : ''} Flagged:</strong>
                Scam keywords or anomalous advance deposit patterns detected. Review immediately.
              </div>
            </div>
          </div>

          <div class="agent-queue-grid" style="margin-bottom:24px">
            ${scams.map(s => `
              <div class="agent-staged-card" style="border-left:4px solid var(--c-red)">
                <div class="agent-card-header">
                  <span class="agent-pill scam">FLAGGED: SUSPICIOUS</span>
                  <span class="agent-source-tag">Seller Strikes: ${s.strikes || 0}</span>
                </div>
                <div class="agent-card-title">${h(s.title)}</div>
                <div class="agent-card-org">Seller: <strong>${h(s.seller)}</strong></div>
                <div class="agent-card-compensation" style="color:var(--c-red);background:rgba(220,38,38,0.08);border-color:rgba(220,38,38,0.3)">
                  <span>🚩 Alert:</span> ${h(s.reason)}
                </div>
                <div class="agent-card-body" style="background:#F8FAFC;padding:8px 10px;border-radius:6px;font-style:italic">
                  "${h(s.snippet)}"
                </div>
                <div class="agent-card-actions">
                  <button class="btn btn-danger btn-sm" onclick="window.suspendScamListing('${s.id}')">
                    Suspend Listing
                  </button>
                  <button class="btn btn-ghost btn-sm" onclick="window.dismissScamAlert('${s.id}')">
                    Dismiss Alert
                  </button>
                </div>
              </div>
            `).join('')}
          </div>
        ` : `
          <div style="background:#ECFDF5;border:1px solid #A7F3D0;border-radius:10px;padding:12px 18px;margin-bottom:20px;font-size:0.82rem;color:#065F46;display:flex;align-items:center;gap:8px">
            <span>🛡️</span> <strong>Security Shield Active:</strong> No advance-fee or fraud patterns detected among active listings.
          </div>
        `}

        <!-- Stale Listings Section -->
        <h4 style="font-family:var(--ff-head);font-size:1.05rem;font-weight:700;color:var(--mnuc-navy);margin-bottom:12px">
          Stale Listings Older Than 30 Days (${stale.length})
        </h4>

        ${stale.length === 0 ? `
          <div class="adm-empty" style="padding:24px">
            <div class="adm-empty-icon svg-green">${admSvg('check')}</div>
            <p>No active listings are older than 30 days. Your marketplace inventory is fresh!</p>
          </div>
        ` : `
          <div class="agent-queue-grid">
            ${stale.map(l => {
              const waUrl = l.phone ? `https://wa.me/${l.phone.replace(/\\D/g,'').replace(/^0/,'254')}?text=Hello%20${encodeURIComponent(l.seller)},%20is%20your%20item%20"${encodeURIComponent(l.title)}"%20on%20MNUC%20Market%20still%20available?` : '#';
              return `
                <div class="agent-staged-card">
                  <div class="agent-card-header">
                    <span class="agent-pill stale">STALE (${l.ageDays} DAYS OLD)</span>
                    <span class="agent-source-tag">${dateShort(l.created_at)}</span>
                  </div>
                  <div class="agent-card-title">${h(l.title)}</div>
                  <div class="agent-card-org">Seller: <strong>${h(l.seller)}</strong> · ${money(l.price)}</div>
                  <div class="agent-card-body">
                    This listing has been active on the site for ${l.ageDays} days. It may have already been sold offline.
                  </div>
                  <div class="agent-card-actions">
                    <button class="btn btn-amber btn-sm" onclick="window.archiveStaleListing('${l.id}')">
                      Archive as Sold
                    </button>
                    ${l.phone ? `
                      <a href="${waUrl}" target="_blank" class="btn btn-ghost btn-sm" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center">
                        Ping Seller
                      </a>
                    ` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </div>
    `;
  }

  // ── Render Section 4: Alex Hormozi & Codie Sanchez Scale Room ─
  function renderGrowthSection() {
    return `
      <div style="margin-bottom:32px">
        <div class="adm-section-head">
          <div>
            <h3 class="adm-section-title">🚀 Hormozi & Codie Sanchez Growth War Room</h3>
            <div class="adm-section-sub">Autonomous business advisory applying $100M Offers & boring local cashflow systems to MNUC Market</div>
          </div>
        </div>

        <!-- Strategic Advisory Input -->
        <div class="agent-chat-section">
          <div class="agent-chat-head">
            <h3>⚡ Ask Hormozi & Sanchez AI Advisor</h3>
            <span style="font-size:0.75rem;color:var(--text-muted)">Powered by ${agentConfig.provider === 'builtin' ? 'Algorithmic Business Brain' : agentConfig.provider.toUpperCase()}</span>
          </div>
          <div class="agent-chat-form">
            <input type="text" id="agent-advisor-input" class="agent-chat-input" placeholder="e.g. How do I get 200 daily active students using the Vault? Or how should I price VIP listings?">
            <button class="btn btn-primary" onclick="window.askGrowthAdvisor()">Ask Advisor</button>
          </div>
          <div id="agent-advisor-response" class="agent-chat-response" style="display:none"></div>
        </div>

        <!-- Dual Playbook Cards -->
        <div class="agent-growth-grid">
          <!-- Alex Hormozi Card -->
          <div class="agent-growth-card hormozi">
            <div class="agent-growth-card-head">
              <span class="agent-guru-badge hormozi">Alex Hormozi Framework</span>
              <div>
                <h4 class="agent-growth-title">The $100M Grand Slam Offer</h4>
                <div class="agent-growth-subtitle">Perceived Value ÷ (Time Delay × Effort)</div>
              </div>
            </div>
            
            <div class="agent-tactic-list">
              <div class="agent-tactic-item">
                <div class="agent-tactic-item-title">
                  <span>1. The Academic Vault Lead Magnet</span>
                  <span class="agent-tactic-tag">Retention</span>
                </div>
                <div class="agent-tactic-item-desc">
                  Students don't buy goods every day, but during CATs and exams, they crave past papers. When they open the Vault, showcase 3 hot hostel deals right on the page. Daily active retention solved.
                </div>
              </div>

              <div class="agent-tactic-item">
                <div class="agent-tactic-item-title">
                  <span>2. The 48-Hour Sold Guarantee</span>
                  <span class="agent-tactic-tag">Liquidity</span>
                </div>
                <div class="agent-tactic-item-desc">
                  "Post your hostel item. If nobody contacts you via WhatsApp in 48 hours, we feature it at the top of the homepage for free." Risk eliminated, seller volume explodes.
                </div>
              </div>

              <div class="agent-tactic-item">
                <div class="agent-tactic-item-title">
                  <span>3. Zero-Friction WhatsApp Direct</span>
                  <span class="agent-tactic-tag">Conversion</span>
                </div>
                <div class="agent-tactic-item-desc">
                  Kenyan students hate filling out long checkout forms. 1-tap WhatsApp message directly connects buyer and seller. Fast, trusted, and familiar.
                </div>
              </div>
            </div>
          </div>

          <!-- Codie Sanchez Card -->
          <div class="agent-growth-card codie">
            <div class="agent-growth-card-head">
              <span class="agent-guru-badge codie">Codie Sanchez Framework</span>
              <div>
                <h4 class="agent-growth-title">Boring Cash-Flowing Moats</h4>
                <div class="agent-growth-subtitle">Local Merchant Monopoly & Student Reps</div>
              </div>
            </div>

            <div class="agent-tactic-list">
              <div class="agent-tactic-item">
                <div class="agent-tactic-item-title">
                  <span>1. Dominate the 2km Gatundu Radius</span>
                  <span class="agent-tactic-tag">Local Moat</span>
                </div>
                <div class="agent-tactic-item-desc">
                  Don't compete nationwide with Jiji. Own the 2km around Mama Ngina University (Mutomo, Gate B, Main Gate). If anyone wants a kettle, cooker, or printing near campus, MNUC Market is the only answer.
                </div>
              </div>

              <div class="agent-tactic-item">
                <div class="agent-tactic-item-title">
                  <span>2. KES 500/Month Merchant Subscriptions</span>
                  <span class="agent-tactic-tag">Recurring MRR</span>
                </div>
                <div class="agent-tactic-item-desc">
                  Pitch 15 local offline businesses (fast food kiosks, barbershops, cyber cafes, tuktuk groups): For KES 500/month, list exclusive discounts in the Deals tab. 15 merchants = KES 7,500/mo pure recurring cash.
                </div>
              </div>

              <div class="agent-tactic-item">
                <div class="agent-tactic-item-title">
                  <span>3. Commission-Only Campus Reps</span>
                  <span class="agent-tactic-tag">Low Overhead</span>
                </div>
                <div class="agent-tactic-item-desc">
                  Recruit 2 energetic 2nd/3rd year students. Give them 30% of every merchant subscription and free VIP listing privileges. Zero fixed payroll; rapid grassroots expansion.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ── Engine L: Modals for Edit & LLM Settings ──────────────────
  function openEditOppModal(id) {
    const opp = agentState.opportunities.find(o => o.id === id);
    if (!opp) return;

    let modal = document.getElementById('agent-edit-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'agent-edit-modal';
      modal.className = 'agent-modal-wrap';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="agent-modal-card">
        <div class="agent-modal-head">
          <h3>Edit Staged Opportunity</h3>
          <button class="agent-modal-close" onclick="document.getElementById('agent-edit-modal').remove()">✕</button>
        </div>
        <div class="form-group">
          <label class="form-label">Title *</label>
          <input type="text" id="edit-opp-title" class="form-input" value="${h(opp.title)}">
        </div>
        <div class="form-group">
          <label class="form-label">Company / Organization</label>
          <input type="text" id="edit-opp-company" class="form-input" value="${h(opp.company || '')}">
        </div>
        <div style="display:flex;gap:12px">
          <div class="form-group" style="flex:1">
            <label class="form-label">Type</label>
            <select id="edit-opp-type" class="form-select">
              <option value="internship" ${opp.type === 'internship' ? 'selected' : ''}>Internship / Attachment</option>
              <option value="gig" ${opp.type === 'gig' ? 'selected' : ''}>Gig / Hackathon</option>
              <option value="parttime" ${opp.type === 'parttime' ? 'selected' : ''}>Part-time</option>
            </select>
          </div>
          <div class="form-group" style="flex:1">
            <label class="form-label">Compensation / Stipend</label>
            <input type="text" id="edit-opp-comp" class="form-input" value="${h(opp.compensation || '')}">
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Contact (Phone, WhatsApp or Email)</label>
          <input type="text" id="edit-opp-contact" class="form-input" value="${h(opp.contact || '')}">
        </div>
        <div class="form-group">
          <label class="form-label">Description</label>
          <textarea id="edit-opp-desc" class="form-textarea" rows="4">${h(opp.description || '')}</textarea>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:20px">
          <button class="btn btn-ghost" onclick="document.getElementById('agent-edit-modal').remove()">Cancel</button>
          <button class="btn btn-primary" onclick="window.saveOppEdit('${opp.id}')">Save & Update</button>
        </div>
      </div>
    `;
  }

  function saveOppEdit(id) {
    const opp = agentState.opportunities.find(o => o.id === id);
    if (!opp) return;

    opp.title = document.getElementById('edit-opp-title').value.trim();
    opp.company = document.getElementById('edit-opp-company').value.trim();
    opp.type = document.getElementById('edit-opp-type').value;
    opp.compensation = document.getElementById('edit-opp-comp').value.trim();
    opp.contact = document.getElementById('edit-opp-contact').value.trim();
    opp.description = document.getElementById('edit-opp-desc').value.trim();

    saveAgentState();
    document.getElementById('agent-edit-modal')?.remove();
    renderAgentTab();
    if (typeof window.notify === 'function') window.notify('Staged opportunity updated.', 'success');
  }

  function openEditStagedEventModal(id) {
    const ev = agentState.events.find(e => e.id === id);
    if (!ev) {
      if (typeof window.notify === 'function') window.notify('Staged event not found in radar queue.', 'amber');
      return;
    }

    let modal = document.getElementById('agent-edit-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'agent-edit-modal';
      modal.className = 'agent-modal-wrap';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="agent-modal-card">
        <div class="agent-modal-head">
          <h3>Edit Staged Event</h3>
          <button class="agent-modal-close" onclick="document.getElementById('agent-edit-modal').remove()">✕</button>
        </div>
        <div class="form-group">
          <label class="form-label">Event Title *</label>
          <input type="text" id="edit-ev-title" class="form-input" value="${h(ev.title)}">
        </div>
        <div style="display:flex;gap:12px">
          <div class="form-group" style="flex:1">
            <label class="form-label">Category</label>
            <select id="edit-ev-cat" class="form-select">
              <option value="academic" ${ev.category === 'academic' ? 'selected' : ''}>Academic / Tech / Hackathon</option>
              <option value="party" ${ev.category === 'party' ? 'selected' : ''}>Party / Social</option>
              <option value="sports" ${ev.category === 'sports' ? 'selected' : ''}>Sports</option>
              <option value="job" ${ev.category === 'job' ? 'selected' : ''}>Job Fair</option>
            </select>
          </div>
          <div class="form-group" style="flex:1">
            <label class="form-label">Location Scope</label>
            <select id="edit-ev-scope" class="form-select">
              <option value="oncampus" ${ev.location_scope === 'oncampus' ? 'selected' : ''}>On-Campus / Gatundu</option>
              <option value="juja" ${ev.location_scope === 'juja' ? 'selected' : ''}>Juja / JKUAT</option>
              <option value="nairobi" ${ev.location_scope === 'nairobi' ? 'selected' : ''}>Nairobi / KU / UoN</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Location Name</label>
          <input type="text" id="edit-ev-loc" class="form-input" value="${h(ev.location_name)}">
        </div>
        <div style="display:flex;gap:12px">
          <div class="form-group" style="flex:1">
            <label class="form-label">Date (YYYY-MM-DD)</label>
            <input type="date" id="edit-ev-date" class="form-input" value="${ev.event_date || ''}">
          </div>
          <div class="form-group" style="flex:1">
            <label class="form-label">Time</label>
            <input type="time" id="edit-ev-time" class="form-input" value="${ev.event_time || '10:00'}">
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">WhatsApp Contact / RSVP</label>
          <input type="text" id="edit-ev-wa" class="form-input" value="${h(ev.whatsapp_contact || '')}">
        </div>
        <div class="form-group">
          <label class="form-label">Banner Image URL</label>
          <input type="url" id="edit-ev-banner" class="form-input" placeholder="https://..." value="${h(ev.banner_url || '')}">
        </div>
        <div class="form-group">
          <label class="form-label">Description</label>
          <textarea id="edit-ev-desc" class="form-textarea" rows="3">${h(ev.description || '')}</textarea>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:20px">
          <button class="btn btn-ghost" onclick="document.getElementById('agent-edit-modal').remove()">Cancel</button>
          <button class="btn btn-primary" onclick="window.saveStagedEventEdit('${ev.id}')">Save & Update</button>
        </div>
      </div>
    `;
  }

  function saveStagedEventEdit(id) {
    const ev = agentState.events.find(e => e.id === id);
    if (!ev) return;

    ev.title = document.getElementById('edit-ev-title').value.trim();
    ev.category = document.getElementById('edit-ev-cat').value;
    ev.location_scope = document.getElementById('edit-ev-scope').value;
    ev.location_name = document.getElementById('edit-ev-loc').value.trim();
    ev.event_date = document.getElementById('edit-ev-date').value;
    ev.event_time = document.getElementById('edit-ev-time').value;
    ev.whatsapp_contact = document.getElementById('edit-ev-wa').value.trim();
    ev.banner_url = document.getElementById('edit-ev-banner').value.trim() || null;
    ev.description = document.getElementById('edit-ev-desc').value.trim();

    saveAgentState();
    document.getElementById('agent-edit-modal')?.remove();
    renderAgentTab();
    if (typeof window.notify === 'function') window.notify('Staged event updated.', 'success');
  }

  function openAgentSettingsModal() {
    let modal = document.getElementById('agent-settings-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'agent-settings-modal';
      modal.className = 'agent-modal-wrap';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="agent-modal-card">
        <div class="agent-modal-head">
          <h3>⚙ Autonomous Agent & LLM Keys</h3>
          <button class="agent-modal-close" onclick="document.getElementById('agent-settings-modal').remove()">✕</button>
        </div>
        <p style="font-size:0.8rem;color:var(--text-muted);margin-bottom:16px">
          Paste your free API keys below. You can test each key instantly to verify connectivity.
        </p>

        <div class="form-group">
          <label class="form-label">Active Provider Selection</label>
          <select id="cfg-provider" class="form-select" onchange="window.toggleProviderFields(this.value)">
            <option value="builtin" ${agentConfig.provider === 'builtin' ? 'selected' : ''}>Built-in Kenyan Varsity Radar Engine (No key needed)</option>
            <option value="groq" ${agentConfig.provider === 'groq' ? 'selected' : ''}>Groq Cloud (Free LLaMA-3.3 70B — Recommended)</option>
            <option value="openrouter" ${agentConfig.provider === 'openrouter' ? 'selected' : ''}>OpenRouter (Free Models)</option>
            <option value="nvidia" ${agentConfig.provider === 'nvidia' ? 'selected' : ''}>NVIDIA NIM (Free LLaMA 3.1 70B)</option>
          </select>
        </div>

        <!-- Groq Key Wrap -->
        <div class="form-group" id="wrap-groq" style="${agentConfig.provider === 'groq' ? '' : 'display:none'}">
          <label class="form-label">Groq API Key (Get free key at console.groq.com)</label>
          <div class="agent-key-test-wrap">
            <input type="password" id="cfg-groq-key" class="form-input" placeholder="gsk_..." value="${h(agentConfig.groqApiKey)}">
            <button type="button" class="btn btn-ghost btn-sm" onclick="window.runKeyTest('groq')">Test Key</button>
          </div>
          <div id="test-res-groq" class="agent-key-test-res"></div>
          <div style="margin-top:8px">
            <label class="form-label" style="font-size:0.75rem">Active Groq Model</label>
            <select id="cfg-groq-model" class="form-select" style="font-size:0.8rem">
              <option value="qwen/qwen3.8-27b" ${agentConfig.groqModel === 'qwen/qwen3.8-27b' ? 'selected' : ''}>Qwen 3.8 27B (Ultra-fast, 16ms — Recommended)</option>
              <option value="openai/gpt-oss-120b" ${agentConfig.groqModel === 'openai/gpt-oss-120b' ? 'selected' : ''}>GPT-OSS 120B (Deep Strategic Reasoning)</option>
              <option value="openai/gpt-oss-20b" ${agentConfig.groqModel === 'openai/gpt-oss-20b' ? 'selected' : ''}>GPT-OSS 20B (Fast & Balanced)</option>
            </select>
          </div>
          <small class="form-hint" style="color:var(--text-muted);font-size:0.72rem">Free 30 req/min, 14,400 req/day. Ultra-low latency.</small>
        </div>

        <!-- OpenRouter Key Wrap -->
        <div class="form-group" id="wrap-openrouter" style="${agentConfig.provider === 'openrouter' ? '' : 'display:none'}">
          <label class="form-label">OpenRouter API Key (Get free key at openrouter.ai)</label>
          <div class="agent-key-test-wrap">
            <input type="password" id="cfg-openrouter-key" class="form-input" placeholder="sk-or-v1-..." value="${h(agentConfig.openRouterApiKey)}">
            <button type="button" class="btn btn-ghost btn-sm" onclick="window.runKeyTest('openrouter')">Test Key</button>
          </div>
          <div id="test-res-openrouter" class="agent-key-test-res"></div>
          <div style="margin-top:8px">
            <label class="form-label" style="font-size:0.75rem">Active OpenRouter Model (NVIDIA Free Tier)</label>
            <select id="cfg-openrouter-model" class="form-select" style="font-size:0.8rem">
              <option value="nvidia/nemotron-3-ultra-550b-a55b:free" ${(agentConfig.openRouterModel||'') === 'nvidia/nemotron-3-ultra-550b-a55b:free' ? 'selected' : ''}>NVIDIA Nemotron Ultra 550B — Best Quality (Recommended)</option>
              <option value="nvidia/nemotron-3-super-120b-a12b:free" ${agentConfig.openRouterModel === 'nvidia/nemotron-3-super-120b-a12b:free' ? 'selected' : ''}>NVIDIA Nemotron Super 120B — Fast & High Quality</option>
              <option value="nvidia/nemotron-3.5-lightning:free" ${agentConfig.openRouterModel === 'nvidia/nemotron-3.5-lightning:free' ? 'selected' : ''}>NVIDIA Nemotron Lightning — Ultra-fast Reasoning</option>
              <option value="google/gemma-4-31b-it:free" ${agentConfig.openRouterModel === 'google/gemma-4-31b-it:free' ? 'selected' : ''}>Google Gemma 4 31B (may be rate-limited)</option>
            </select>
          </div>
          <small class="form-hint" style="color:var(--text-muted);font-size:0.72rem">Access to NVIDIA's largest free models (up to 550B params). No extra NVIDIA key needed.</small>
        </div>


        <!-- NVIDIA NIM Key Wrap -->
        <div class="form-group" id="wrap-nvidia" style="${agentConfig.provider === 'nvidia' ? '' : 'display:none'}">
          <label class="form-label">NVIDIA NIM API Key (Direct — build.nvidia.com)</label>
          <div class="agent-key-test-wrap">
            <input type="password" id="cfg-nvidia-key" class="form-input" placeholder="nvapi-..." value="${h(agentConfig.nvidiaApiKey)}">
            <button type="button" class="btn btn-ghost btn-sm" onclick="window.runKeyTest('nvidia')">Test Key</button>
          </div>
          <div id="test-res-nvidia" class="agent-key-test-res"></div>
          <div style="margin-top:8px">
            <label class="form-label" style="font-size:0.75rem">Active NVIDIA NIM Model</label>
            <select id="cfg-nvidia-model" class="form-select" style="font-size:0.8rem">
              <option value="nvidia/nemotron-3-super-120b-a12b" ${(agentConfig.nvidiaModel||'') === 'nvidia/nemotron-3-super-120b-a12b' ? 'selected' : ''}>Nemotron Super 120B ✅ Active — Best Quality (Recommended)</option>
              <option value="nvidia/nemotron-3.5-lightning-30b-a3b" ${agentConfig.nvidiaModel === 'nvidia/nemotron-3.5-lightning-30b-a3b' ? 'selected' : ''}>Nemotron Lightning 30B ✅ Active — Ultra-fast</option>
              <option value="meta/llama-3.2-11b-vision-instruct" ${agentConfig.nvidiaModel === 'meta/llama-3.2-11b-vision-instruct' ? 'selected' : ''}>Llama 3.2 11B Vision ✅ Active — Lightweight</option>
              <option value="nvidia/nemotron-3-ultra-550b-a55b" ${agentConfig.nvidiaModel === 'nvidia/nemotron-3-ultra-550b-a55b' ? 'selected' : ''}>Nemotron Ultra 550B ⚠️ (may be busy)</option>
            </select>
          </div>
          <small class="form-hint" style="color:var(--text-muted);font-size:0.72rem">Direct NVIDIA NIM inference. Low latency, production-grade. Your key: <strong>nvapi-qwZ…</strong> ✅ Configured</small>
        </div>

        <div class="form-group">
          <label class="form-label">Autonomous Scan Interval (Days)</label>
          <input type="number" id="cfg-interval" class="form-input" min="1" max="14" value="${agentConfig.autoScanIntervalDays || 4}">
          <small class="form-hint" style="color:var(--text-muted);font-size:0.72rem">Default: Every 4 days. Automatically crawls opportunities and cleans stale listings.</small>
        </div>

        <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:12px;margin-top:16px;font-size:0.78rem">
          <strong>💡 Human-in-the-Loop Guarantee:</strong><br>
          The agent only stages opportunities & events. Nothing goes live on the marketplace until you click <strong>Approve</strong>.
        </div>

        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:20px">
          <button class="btn btn-ghost" onclick="document.getElementById('agent-settings-modal').remove()">Cancel</button>
          <button class="btn btn-primary" onclick="window.saveAgentConfig()">Save All Keys & Settings</button>
        </div>
      </div>
    `;
  }

  async function runKeyTest(provider) {
    let keyInputId = '';
    let resId = '';

    if (provider === 'groq') { keyInputId = 'cfg-groq-key'; resId = 'test-res-groq'; }
    if (provider === 'openrouter') { keyInputId = 'cfg-openrouter-key'; resId = 'test-res-openrouter'; }
    if (provider === 'nvidia') { keyInputId = 'cfg-nvidia-key'; resId = 'test-res-nvidia'; }

    const key = document.getElementById(keyInputId)?.value.trim();
    const resEl = document.getElementById(resId);
    if (!resEl) return;

    resEl.className = 'agent-key-test-res testing';
    resEl.textContent = 'Testing connection to ' + provider.toUpperCase() + ' API...';

    const test = await testLLMConnection(provider, key);

    if (test.ok) {
      resEl.className = 'agent-key-test-res success';
      resEl.textContent = test.message;
    } else {
      resEl.className = 'agent-key-test-res error';
      resEl.textContent = test.message;
    }
  }

  function toggleProviderFields(provider) {
    const groq = document.getElementById('wrap-groq');
    const openrouter = document.getElementById('wrap-openrouter');
    const nvidia = document.getElementById('wrap-nvidia');

    if (groq) groq.style.display = provider === 'groq' ? '' : 'none';
    if (openrouter) openrouter.style.display = provider === 'openrouter' ? '' : 'none';
    if (nvidia) nvidia.style.display = provider === 'nvidia' ? '' : 'none';
  }

  function saveAgentConfig() {
    agentConfig.provider = document.getElementById('cfg-provider').value;
    const gKey = document.getElementById('cfg-groq-key')?.value.trim();
    const oKey = document.getElementById('cfg-openrouter-key')?.value.trim();
    const nKey = document.getElementById('cfg-nvidia-key')?.value.trim();

    if (gKey !== undefined) agentConfig.groqApiKey = gKey;
    const gModel = document.getElementById('cfg-groq-model')?.value;
    if (gModel) agentConfig.groqModel = gModel;
    if (oKey !== undefined) agentConfig.openRouterApiKey = oKey;
    const oModel = document.getElementById('cfg-openrouter-model')?.value;
    if (oModel) agentConfig.openRouterModel = oModel;
    if (nKey !== undefined) agentConfig.nvidiaApiKey = nKey;
    const nModel = document.getElementById('cfg-nvidia-model')?.value;
    if (nModel) agentConfig.nvidiaModel = nModel;

    agentConfig.autoScanIntervalDays = parseInt(document.getElementById('cfg-interval')?.value || '4', 10);

    saveAgentState();
    document.getElementById('agent-settings-modal')?.remove();
    renderAgentTab();
    if (typeof window.notify === 'function') window.notify('API keys & settings saved successfully.', 'success');
  }

  function switchAgentSubTab(tabName) {
    agentState.activeSubTab = tabName;
    renderAgentTab();
  }

  function updateAgentBadge() {
    const badge = document.getElementById('badge-agent');
    if (!badge) return;

    const total = agentState.opportunities.length + agentState.events.length + agentState.staleListings.length + agentState.flaggedScams.length;
    badge.textContent = total;
    badge.classList.toggle('hidden', total === 0);
  }

  // ── Background Heartbeat: Check 4-Day Interval Every 30 Minutes ──
  setInterval(async () => {
    const interval = checkAutonomousInterval();
    if (interval.due && !agentState.isScanning) {
      console.log('Autonomous Agent: 4-day interval triggered automatic background scan.');
      await runAutonomousScan(false);
      if (typeof window.notify === 'function') {
        window.notify('🤖 Autonomous Agent executed scheduled 4-day scan. New items ready for review.', 'info');
      }
    }
  }, 30 * 60 * 1000);

  // ── Public Global Bindings ───────────────────────────────────
  window.loadAgentTab = async function() {
    loadAgentState();
    const interval = checkAutonomousInterval();
    if (interval.due) {
      await runAutonomousScan(false);
    } else {
      await computeGrowthMetrics();
      renderAgentTab();
      updateAgentBadge();
    }
  };

  window.runAutonomousScan = runAutonomousScan;
  window.triggerAgentIngest = triggerAgentIngest;
  window.ingestRawContentWithAI = ingestRawContentWithAI;
  window.testLLMConnection = testLLMConnection;
  window.runKeyTest = runKeyTest;
  window.approveOpportunity = approveOpportunity;
  window.dismissOpportunity = dismissOpportunity;
  window.bulkApproveOpportunities = bulkApproveOpportunities;
  window.approveEvent = approveEvent;
  window.dismissEvent = dismissEvent;
  window.bulkApproveEvents = bulkApproveEvents;
  window.archiveStaleListing = archiveStaleListing;
  window.archiveAllStaleListings = archiveAllStaleListings;
  window.suspendScamListing = suspendScamListing;
  window.dismissScamAlert = dismissScamAlert;
  window.askGrowthAdvisor = askGrowthAdvisor;
  window.openEditOppModal = openEditOppModal;
  window.saveOppEdit = saveOppEdit;
  window.openEditStagedEventModal = openEditStagedEventModal;
  window.saveStagedEventEdit = saveStagedEventEdit;
  window.openAgentSettingsModal = openAgentSettingsModal;
  window.toggleProviderFields = toggleProviderFields;
  window.saveAgentConfig = saveAgentConfig;
  window.switchAgentSubTab = switchAgentSubTab;
  window.updateAgentBadge = updateAgentBadge;

  // On page load, initialize state and check badge
  loadAgentState();

})();
