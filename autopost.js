const fs = require("fs");

const PAGE_ID = process.env.FB_PAGE_ID;
const ACCESS_TOKEN = process.env.FB_ACCESS_TOKEN;

const RSS_FEEDS = [
  "https://etcareers.com",
  "https://ethiojobs.net",
  "https://ezega.com",
  "https://unjobs.org",
  "https://reliefweb.int"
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
        headers: { "User-Agent": "Mozilla/5.0 (compatible; EthioJobBot/1.0)" }
      });
      if (!res.ok) continue;

      const xml = await res.text();
      const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 3);

      for (const match of items) {
        const item = match[1];
        const titleMatch = item.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/);
        const linkMatch = item.match(/<link>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/link>/);

        const title = titleMatch ? titleMatch[1].replace(/<[^>]*>/g, "").trim() : "";
        const link = linkMatch ? linkMatch[1].trim() : "";

        if (!title || !link || posted.includes(link)) continue;

        const message = `📢 NEW JOB VACANCY IN ETHIOPIA:\n\n💼 ${title}\n\n🔗 Apply & Details: ${link}\n\n📄 Gita hojii kanaaf CV fi Application Letter (ATS-Approved) Afaan Oromoo, Amaaraa fi Ingiliziidhaan daqiiqaa 1 keessatti qopheeffachuuf:\n👉 https://netlify.app`;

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

        if (newJobsPosted >= 3) break;
      }
    } catch (err) {
      console.log("⚠️ Maddi kun yeroof hin banamne:", feedUrl);
    }
    if (newJobsPosted >= 3) break;
  }

  if (newJobsPosted > 0) {
    fs.writeFileSync(HISTORY_FILE, JSON.stringify(posted.slice(-500), null, 2));
  } else {
    console.log("ℹ️ Yeroo ammaa beeksisni haaraan hin argamne.");
  }
}

run();
