const fs = require("fs");

const PAGE_ID = process.env.FB_PAGE_ID;
const ACCESS_TOKEN = process.env.FB_ACCESS_TOKEN;

// Maddawwan Beeksisa Hojii Itoophiyaa Hunda (Direct RSS + Google News Search RSS for Non-RSS Sites)
const RSS_FEEDS = [
  // 1. Direct Ethiopian Job Feeds
  "https://etcareers.com",
  "https://ethiojobs.net",
  "https://ezega.com",
  "https://unjobs.org",
  "https://reliefweb.int",

  // 2. Google News RSS Aggregator (Afriwork, Palm Jobs, Dereja, GeezJobs, Effoysira, HahuJobs & Banks)
  "https://google.com",
  "https://google.com",
  "https://google.com"
];

const HISTORY_FILE = "posted.json";

async function run() {
  let posted = [];
  if (fs.existsSync(HISTORY_FILE)) {
    try {
      posted = JSON.parse(fs.readFileSync(HISTORY_FILE, "utf8"));
    } catch (e) {
      posted = [];
    }
  }

  let newJobsPosted = 0;

  for (const feedUrl of RSS_FEEDS) {
    try {
      const res = await fetch(feedUrl, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; EthioJobAggregator/2.0)" }
      });
      if (!res.ok) continue;

      const xml = await res.text();
      // Madda tokkoon beeksisa haaraa hanga 5 sakatta'a
      const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 5);

      for (const match of items) {
        const item = match[1];
        const titleMatch = item.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/);
        const linkMatch = item.match(/<link>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/link>/);

        let title = titleMatch ? titleMatch[1].replace(/<[^>]*>/g, "").trim() : "";
        let link = linkMatch ? linkMatch[1].trim() : "";

        // Decode basic HTML entities in title
        title = title.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'");

        if (!title || !link || posted.includes(link)) continue;

        const message = `📢 NEW VACANCY IN ETHIOPIA:\n\n💼 ${title}\n\n🔗 Apply & Full Details: ${link}\n\n📄 Gita hojii kanaaf CV fi Application Letter (ATS-Approved) Afaan Oromoo, Amaaraa fi Ingiliziidhaan daqiiqaa 1 keessatti qopheeffachuuf:\n👉 https://netlify.app`;

        const fbRes = await fetch(`https://facebook.com{PAGE_ID}/feed`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message, access_token: ACCESS_TOKEN })
        });

        const fbData = await fbRes.json();
        if (fbData.id) {
          console.log("✅ Maxxanfameera:", title);
          posted.push(link);
          newJobsPosted++;
          // Facebook Spam Protection (5 seconds delay)
          await new Promise(r => setTimeout(r, 5000));
        } else {
          console.error("❌ Dogoggora Facebook API:", fbData);
        }

        // Yeroo tokko yeroo ka'u maxxansa 4 ol akka hin baasne eega (daqiiqaa 15 booda itti fufa)
        if (newJobsPosted >= 4) break;
      }
    } catch (err) {
      console.log("⚠️ Maddi kun yeroof hin banamne:", feedUrl);
    }
    if (newJobsPosted >= 4) break;
  }

  if (newJobsPosted > 0) {
    // Seenaa hojii 1,000 kuusuun irra deddeebi'uu dhoorka
    fs.writeFileSync(HISTORY_FILE, JSON.stringify(posted.slice(-1000), null, 2));
    console.log(`🎉 Walumaagalatti beeksisni haaraan ${newJobsPosted} maxxanfameera.`);
  } else {
    console.log("ℹ️ Yeroo ammaa beeksisni haaraan hin argamne.");
  }
}

run();
