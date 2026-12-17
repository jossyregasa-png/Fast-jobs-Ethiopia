const fs = require("fs");

const PAGE_ID = process.env.FB_PAGE_ID;
const ACCESS_TOKEN = process.env.FB_ACCESS_TOKEN;
const FASTCV_URL = "https://netlify.app";

// 1. Maddawwan Beeksisa Hojii Itoophiyaa Hunda (Osoo Hojii Kamiyyuu Hin Hambisin)
const RSS_FEEDS = [
  "https://etcareers.com",
  "https://ethiojobs.net",
  "https://ezega.com",
  "https://unjobs.org",
  "https://reliefweb.int",
  "https://google.com",
  "https://google.com",
  "https://google.com"
];

const HISTORY_FILE = "posted.json";

// 2. Calaltuu Guyyaa Xumuraa (Beeksisa Yeroon Isaa Darbe Ittisuuf)
function isExpired(pubDateStr, fullText) {
  const now = new Date();

  // Yoo beeksisichi guyyoota 10 dura maxxanfame akka yeroon isaa darbeetti lakkaa'ee dhiisa
  if (pubDateStr) {
    const pubDate = new Date(pubDateStr);
    if (!isNaN(pubDate)) {
      const ageInDays = (now - pubDate) / (1000 * 60 * 60 * 24);
      if (ageInDays > 10) return true;
    }
  }

  // Barreeffama keessaa guyyaa xumuraa (Deadline / Closing Date) dubbisee guyyaa har'aa waliin madaala
  const cleanText = fullText.replace(/(\d+)(st|nd|rd|th)/gi, "$1");
  const deadlineMatch = cleanText.match(
    /(?:deadline|closing date|apply before|due date|last date)[:\s-]*([A-Za-z0-9,\s\/-]{6,25})/i
  );

  if (deadlineMatch) {
    const parsedDeadline = new Date(deadlineMatch[1].trim());
    if (!isNaN(parsedDeadline)) {
      parsedDeadline.setHours(23, 59, 59, 999);
      if (parsedDeadline < now) return true; // Guyyaan xumuraa darbeera!
    }
  }

  // Jechoota beeksisichi cufamuu isaa agarsiisan yoo qabaate
  if (/\b(closed|expired|filled)\b/i.test(fullText)) return true;

  return false;
}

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
        headers: { "User-Agent": "Mozilla/5.0 (compatible; EthioJobAggregator/3.0)" }
      });
      if (!res.ok) continue;

      const xml = await res.text();
      const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 6);

      for (const match of items) {
        const item = match[1];
        const titleMatch = item.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/);
        const linkMatch = item.match(/<link>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/link>/);
        const dateMatch = item.match(/<pubDate>([\s\S]*?)<\/pubDate>/);
        const descMatch = item.match(/<description>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/);

        let title = titleMatch ? titleMatch[1].replace(/<[^>]*>/g, "").trim() : "";
        let link = linkMatch ? linkMatch[1].trim() : "";
        let pubDate = dateMatch ? dateMatch[1].trim() : "";
        let desc = descMatch ? descMatch[1].replace(/<[^>]*>/g, " ").trim() : "";

        title = title.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'");

        if (!title || !link || posted.includes(link)) continue;

        // Yoo yeroon isaa darbeera ta'e maxxansuu dhiisee bira darba
        if (isExpired(pubDate, title + " " + desc)) {
          console.log("⏭️ Yeroon isaa waan darbeef bira darbeera:", title);
          posted.push(link);
          continue;
        }

        // 3. Bifa Maxxansaa (Liinkii FastCV Dhuma Irratti Kan Kaa'u)
        const message = [
          "📢 NEW OPEN VACANCY IN ETHIOPIA:",
          "",
          `💼 ${title}`,
          "",
          `🔗 Apply & Details: ${link}`,
          "",
          "📄 Gita hojii kanaaf CV fi Application Letter (100% ATS-Approved) Afaan Oromoo, አማርኛ fi English dhaan daqiiqaa 1 keessatti qopheeffachuuf as tuqaa:",
          `👉 ${FASTCV_URL}`
        ].join("\n");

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
          await new Promise(r => setTimeout(r, 5000));
        } else {
          console.error("❌ Dogoggora Facebook API:", fbData);
        }

        // Yeroo tokko yeroo ka'u maxxansa 5 baasa; hafan daqiiqaa 15 booda itti fufa
        if (newJobsPosted >= 5) break;
      }
    } catch (err) {
      console.log("⚠️ Maddi kun yeroof hin banamne:", feedUrl);
    }
    if (newJobsPosted >= 5) break;
  }

  fs.writeFileSync(HISTORY_FILE, JSON.stringify(posted.slice(-1500), null, 2));
  console.log(`🎉 Walumaagalatti beeksisni haaraan ${newJobsPosted} maxxanfameera.`);
}

run();
