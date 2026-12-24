/* TeleJaga detection engine.
   Pure functions: no DOM, no network. Runs in the browser (window.TeleJaga) and in Node (tests). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TeleJaga = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Domains run by Telegram where the content is also Telegram's own or an in-app link.
  // telegra.ph and graph.org are left out on purpose: anyone can publish a page there.
  const TELEGRAM_OFFICIAL = ['telegram.org', 't.me', 'telegram.me', 'telegram.dog', 'fragment.com'];
  const OPEN_PUBLISHING = ['telegra.ph', 'graph.org', 'pages.dev', 'web.app', 'firebaseapp.com', 'vercel.app',
    'netlify.app', 'github.io', 'blogspot.com', 'weebly.com', 'wixsite.com', 'workers.dev', 'sites.google.com', 'forms.gle'];
  const SHORTENERS = ['bit.ly', 'tinyurl.com', 'cutt.ly', 'is.gd', 'rb.gy', 's.id', 'shorturl.at', 'rebrand.ly',
    't.ly', 'goo.su', 'ow.ly', 'tiny.cc', 'shorturl.asia'];
  const RISKY_TLDS = ['xyz', 'top', 'icu', 'club', 'click', 'link', 'live', 'online', 'site', 'shop', 'vip', 'cc', 'cfd',
    'sbs', 'buzz', 'rest', 'cyou', 'fun', 'store', 'life', 'lol', 'bond', 'zip', 'mov', 'tk', 'ml', 'ga', 'cf', 'gq'];
  const COMMON_TLDS = ['com', 'net', 'org', 'my', 'me', 'io', 'info', 'biz', 'app', 'dev', 'co', 'dog', 'ph', 'ru', 'cn',
    'id', 'sg', 'ly', 'gd', 'gy', 'gle', 'at', 'su', 'ws', 'pro', 'page', 'asia', 'eu', 'uk', 'us', 'tech', 'support', 'help'];
  const KNOWN_TLDS = new Set(RISKY_TLDS.concat(COMMON_TLDS));

  // brand keyword found in a host -> domains where that keyword is legitimate
  const BRANDS = [
    ['maybank', 'Maybank', ['maybank2u.com.my', 'maybank.com.my', 'maybank.com']],
    ['cimb', 'CIMB', ['cimb.com.my', 'cimbclicks.com.my', 'cimb.com']],
    ['rhbgroup', 'RHB', ['rhbgroup.com']],
    ['bankislam', 'Bank Islam', ['bankislam.com', 'bankislam.com.my', 'bankislam.biz']],
    ['touchngo', "Touch 'n Go", ['touchngo.com.my']],
    ['shopee', 'Shopee', ['shopee.com.my', 'shopee.com', 'shopee.sg']],
    ['lazada', 'Lazada', ['lazada.com.my', 'lazada.com']],
    ['mysejahtera', 'MySejahtera', ['mysejahtera.moh.gov.my']],
    ['kwsp', 'KWSP', ['kwsp.gov.my']],
    ['lhdn', 'LHDN', ['hasil.gov.my']],
    ['pdrm', 'PDRM', ['rmp.gov.my']],
    ['tngdigital', "Touch 'n Go eWallet", ['tngdigital.com.my']],
    ['tngewallet', "Touch 'n Go eWallet", ['tngdigital.com.my']],
    ['bantuan', 'government aid', ['gov.my']],
    ['rumahmesra', 'Rumah Mesra Rakyat', ['gov.my', 'spnb.com.my']],
  ];

  const HOMOGLYPHS = { 'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'х': 'x', 'у': 'y', 'і': 'i', 'ј': 'j', 'ѕ': 's',
    'ԁ': 'd', 'ɡ': 'g', 'к': 'k', 'м': 'm', 'т': 't', 'в': 'b', 'н': 'h', 'ο': 'o', 'α': 'a', 'ι': 'i', 'ν': 'v',
    'А': 'A', 'Е': 'E', 'О': 'O', 'Р': 'P', 'С': 'C', 'Т': 'T', 'М': 'M', 'К': 'K', 'В': 'B', 'Н': 'H', 'Х': 'X' };
  const INVISIBLE = /[\u200B\u200C\u2060\uFEFF\u00AD\u202A-\u202E\u2066-\u2069]/;

  /** Undo look-alike letters and hidden characters, keeping a map back to the original offsets. */
  function normalize(text) {
    let out = '';
    const map = [];
    const hidden = [];
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (INVISIBLE.test(ch)) { hidden.push(i); continue; }
      out += HOMOGLYPHS[ch] || (ch === '’' ? "'" : ch);
      map.push(i);
    }
    map.push(text.length);
    return { text: out, map, hidden };
  }

  function onDomain(host, domain) { return host === domain || host.endsWith('.' + domain); }
  function onAny(host, list) { return list.some((d) => onDomain(host, d)); }

  function distance(a, b) {
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const row = [i];
      for (let j = 1; j <= b.length; j++) {
        row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = row;
    }
    return prev[b.length];
  }

  function looksLikeTelegram(host) {
    const plain = host.replace(/0/g, 'o').replace(/1/g, 'l').replace(/3/g, 'e').replace(/4/g, 'a').replace(/rn/g, 'm');
    if (/tele-?gram/.test(plain)) return true;
    const pieces = plain.split(/[.-]/);
    if (pieces.some((p) => p.length >= 7 && p.length <= 9 && distance(p, 'telegram') <= 2)) return true;
    return /(^|[.-])t-?me([.-])/.test(host) && !onDomain(host, 't.me');
  }

  function extractLinks(text) {
    const re = /(?:(?:h(?:tt|xx)ps?|tg):\/\/[^\s<>"']+)|(?:(?<![\p{L}\p{N}@._-])(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?(?:\.|\[\.\]))+[\p{L}]{2,24}(?![\p{L}\p{N}])(?::\d+)?(?:[/?#][^\s<>"']*)?)/giu;
    const links = [];
    for (const m of text.matchAll(re)) {
      const raw = m[0].replace(/[.,;:!?)\]}*_]+$/, '');
      const hasScheme = /^[a-z]+:\/\//i.test(raw);
      const fixed = raw.replace(/\[\.\]/g, '.').replace(/^hxxp/i, 'http');
      if (!hasScheme) {
        const tld = fixed.split(/[/?#:]/)[0].split('.').pop().toLowerCase();
        if (!KNOWN_TLDS.has(tld)) continue; // "tolong.saya" or "file.apk" is not a link
      }
      let url;
      try { url = new URL(hasScheme ? fixed : 'https://' + fixed); } catch { continue; }
      links.push({ raw, start: m.index, end: m.index + raw.length, url, hasScheme, host: url.hostname.toLowerCase().replace(/^www\./, '') });
    }
    return links;
  }

  /** Signals for one link. Each: { id, weight, title, why } */
  function inspectLink(link) {
    const { url, host } = link;
    const out = [];
    const add = (id, weight, title, why) => out.push({ id, weight, title, why });

    if (url.protocol === 'tg:' ? host === 'login' : onAny(host, TELEGRAM_OFFICIAL) && /^\/login\//.test(url.pathname)) {
      add('login-link', 75, 'This link signs a device in to a Telegram account',
        'If you approve it, someone else\'s device can enter your account without asking for a code.');
      return { signals: out, official: false };
    }
    if (url.protocol === 'tg:') return { signals: out, official: true };

    if (url.username) {
      add('userinfo', 70, 'The real address is hidden after the @ sign',
        `The first part is bait. This link actually goes to ${host}.`);
    }
    if (onAny(host, TELEGRAM_OFFICIAL)) return { signals: out, official: !url.username };

    if (looksLikeTelegram(host)) {
      add('telegram-lookalike', 75, 'The domain pretends to be Telegram',
        `${host} does not belong to Telegram. The official domains are telegram.org and t.me.`);
    }
    for (const [key, name, domains] of BRANDS) {
      if (host.replace(/-/g, '').includes(key) && !onAny(host, domains)) {
        add('brand-lookalike', 60, `The domain uses the name of ${name}`,
          `${host} is not on our list of official domains for ${name}. Open the official site yourself instead of following this link.`);
        break;
      }
    }
    if (!out.some((s) => s.id === 'brand-lookalike') && /(^|[.-])(?:cdn)?tng(?:$|[.-]|duit|raya|claim|bantuan)/.test(host) && !onAny(host, ['tngdigital.com.my', 'touchngo.com.my'])) {
      add('brand-lookalike', 60, "The domain uses the name of Touch 'n Go eWallet", `${host} is not on our list of official domains for Touch 'n Go eWallet. Open the app yourself instead of following this link.`);
    }
    if (/(?<!\d)(?:\+|%2B)?(?:60|0)1\d{8,9}(?!\d)/i.test(url.pathname + url.search + url.hash)) {
      add('personal-link', 30, 'The link contains a phone number', 'Personal links let the scammer see who clicked, and fill in your number on a fake login page.');
    }
    if (/(^|[.-])gov([.-]|$)/.test(host) && !onDomain(host, 'gov.my') && /my|bantuan|malaysia/.test(host)) {
      add('gov-lookalike', 65, 'The domain pretends to be a government site',
        'Malaysian government sites end in .gov.my. This one does not.');
    }
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('[')) {
      add('ip-host', 45, 'The link uses an IP address instead of a site name', 'Legitimate services almost never send users links like this.');
    }
    if (/(^|\.)xn--/.test(host)) {
      add('punycode', 50, 'The domain contains look-alike letters', `The real address is ${host}. Similar-looking letters are often used to copy other sites.`);
    }
    if (onAny(host, SHORTENERS)) {
      add('shortener', 28, 'The link is shortened', 'You cannot see where it goes until you click.');
    }
    if (onAny(host, OPEN_PUBLISHING)) {
      add('open-hosting', 22, 'The site is built on free hosting', 'Anyone can publish a page here, including fake login pages.');
    }
    if (RISKY_TLDS.includes(host.split('.').pop())) {
      add('risky-tld', 22, `The domain ends in .${host.split('.').pop()}`, 'Scam sites often use this cheap ending. It is not proof, but be careful.');
    }
    if (/login|log-in|signin|verif|auth|secure|confirm|sahkan|tebus|claim/i.test(host + url.pathname)) {
      add('login-words', 20, 'The link mentions login, verification or claiming', 'Phishing pages like these words because they look official.');
    }
    if (link.hasScheme && url.protocol === 'http:') {
      add('no-https', 10, 'The link does not use HTTPS', 'Anything you type on this site can be read along the way.');
    }
    if (/\.(apk|xapk|apks|exe|scr|msi|bat|vbs|jar)$/i.test(url.pathname)) {
      add('download', 65, 'The link downloads an app directly', 'Only install apps from the Play Store or App Store.');
    }
    return { signals: out, official: onDomain(host, 'gov.my') };
  }

  const ASK = "(?:hantar(?:kan)?|bagi(?:kan)?|beri(?:kan)?|share|kongsi(?:kan)?|forward|send|give|tell|reply|balas|masuk(?:kan)?|enter|key ?in|type|taip|screenshot|submit|isi)";
  const CODE = "(?:otp|tac|(?:kod|code)|kata ?laluan|password|passcode|2fa)";
  const NEGATED = /(?:jangan|never|do not|don'?t|won'?t|will not|tidak akan|tak akan|takkan|tidak|elakkan)(?:\s+(?!(?:risau|bimbang|takut|lupa|lengah|worry|panic|forget|wait)\b)[\p{L}']+){0,2}\s+$/iu;

  // Building blocks for the rules that came out of the public dataset in eval/.
  const near = (a, b, gap = 60) => new RegExp(`\\b(?:${a})\\b[^\\n]{0,${gap}}?\\b(?:${b})\\b|\\b(?:${b})\\b[^\\n]{0,${gap}}?\\b(?:${a})\\b`, 'giu');
  const ACCOUNT = 'accounts?|acc|acct|acount|a/c|wallet|e-?wallet|(?:debit |credit |sim |atm )?cards?|sim|net ?banking|online banking|akaun\\d?|kad|talian|apple id|icloud|membership|profile';

  const RULES = [
    { id: 'approve-login', weight: 65, negatable: true, title: 'Asks you to approve a login or link a device',
      why: 'Telegram shows that prompt when someone is signing in as you. Approve it only if you started the login yourself.',
      re: /\b(?:tap|press|click|tekan|pilih|choose|select)\b[^.!?\n]{0,25}(?:["“']?\b(?:yes|this is me|it'?s me|confirm|allow|ya|benarkan)\b["”']?)[^.!?\n]{0,50}\b(?:telegram|log ?in|prompt|notification|notifikasi)\b|\b(?:approve|accept|luluskan|benarkan)\b[^.!?\n]{0,30}\b(?:log ?in|device|session|peranti|authori[sz]ation)\b|\blink (?:desktop )?device\b/giu },
    { id: 'qr-scan', weight: 35, negatable: true, title: 'Asks you to scan a QR code',
      why: 'A QR code hides its link. A Telegram login QR code gives the other person access to your account.',
      re: /\b(?:scan|imbas)\b[^.!?\n]{0,30}\b(?:qr|code|kod)\b/giu },
    { id: 'ask-code', weight: 70, negatable: true, title: 'Asks for a code or password',
      why: 'A login code is the key to your account. Telegram, banks and real friends do not need it.',
      re: new RegExp(`\\b${ASK}\\b[^.!?\\n]{0,40}\\b${CODE}\\b|\\b${CODE}\\b[^.!?\\n]{0,30}\\b(?:hantar|bagi|forward|send)\\b[^.!?\\n]{0,12}\\b(?:saya|aku|sini|kami|me|us|here)\\b`, 'giu') },
    { id: 'app-file', weight: 70, negatable: true, title: 'Tells you to install an outside app',
      why: 'An APK can read your SMS and take over your phone, including bank codes.',
      re: /[\p{L}\p{N}_-]+\.(?:apk|xapk|apks|exe|scr|msi)\b|\b(?:install|pasang|download|muat turun|buka)\b[^.!?\n]{0,25}\bapk\b/giu },
    { id: 'personal-data', weight: 40, negatable: true, title: 'Asks for personal or bank details',
      why: 'ID numbers, card numbers and PINs should never be sent in a chat.',
      re: new RegExp(`\\b${ASK}\\b[^.!?\\n]{0,40}\\b(?:nombor ic|no\\.? ?ic|ic number|kad pengenalan|nombor kad|card number|cvv|pin|akaun bank|bank account)\\b`, 'giu') },
    { id: 'account-threat', weight: 40, title: 'Threatens to block or delete the account',
      why: 'Threats are meant to make you act before you think.',
      re: /\b(?:akaun|account)\b[^.!?\n]{0,45}\b(?:digantung|disekat|dipadam|ditutup|dinyahaktif\p{L}*|suspended|blocked|banned|deleted|terminated|deactivated|restricted|limited)\b|\b(?:suspend|delete|block|sekat|padam|gantung)\b[^.!?\n]{0,15}\b(?:akaun|account)\b/giu },
    { id: 'vote', weight: 35, title: 'Asks you to vote in a contest',
      why: 'A common trick for stealing Telegram accounts: the fake voting page asks you to log in.',
      re: /\b(?:undi(?:kan)?|vote|voting|mengundi)\b/giu },
    { id: 'free-gift', weight: 32, title: 'Offers a gift, aid or free Premium',
      why: 'The gift is an excuse to make you log in on a fake page.',
      re: /\b(?:premium|hadiah|gift|bantuan|voucher|baucar|token|airdrop)\b[^.!?\n]{0,40}\b(?:percuma|free|tebus|tuntut|claim|redeem|rm ?\d+)|\b(?:percuma|free|tebus|tuntut|claim|redeem)\b[^.!?\n]{0,40}\b(?:premium|hadiah|gift|bantuan|voucher|baucar|token|airdrop)\b|\b(?:tahniah|congratulations)\b[^.!?\n]{0,50}\b(?:terpilih|menang|selected|won|winner)\b/giu },
    { id: 'fake-staff', weight: 32, title: 'Claims to be from Telegram',
      why: 'Official notices come from Telegram\'s verified chat, not from ordinary admin or support accounts.',
      re: /\btelegram\s+(?:support|admin|security|team|official|notification|rasmi|service|safety)\b|\b(?:admin|pihak|pasukan|team|support)\s+telegram\b/giu },
    { id: 'photo-bait', weight: 30, title: 'Baits you with a photo or video of yourself',
      why: 'Curiosity makes people click without checking the link.',
      re: /\b(?:ini|ni)\s+(?:gambar|video|muka)\s+(?:kau|awak|anda|ko|hang)\b|\b(?:is this|are you)\b[^.!?\n]{0,15}\b(?:you|your|in)\b[^.!?\n]{0,12}\b(?:photo|video|picture)\b|\b(?:gambar|video)\s+(?:kau|awak|anda)\s+(?:tersebar|viral)\b/giu },
    { id: 'borrow', weight: 35, title: 'Asks to borrow or transfer money',
      why: 'Your friend\'s account may be stolen. Call them first and do not confirm it in the chat.',
      re: /\b(?:pinjam|borrow|lend)\b[^.!?\n]{0,30}\b(?:rm ?\d+|duit|money|dulu)|\b(?:tolong|boleh)\b[^.!?\n]{0,20}\btransfer\b/giu },
    { id: 'deposit', weight: 35, title: 'You must pay before you get paid',
      why: 'A common pattern in job and investment scams.',
      re: /\b(?:deposit|bayar|modal|pay)\b[^.!?\n]{0,40}\b(?:komisen|commission|untung|profit|pulangan|return|gaji|withdraw|keluarkan)\b/giu },
    { id: 'account-problem', weight: 35, title: 'Says there is a problem with your account or card',
      why: 'Open the official app yourself to check. Do not use the link or number in the message.',
      re: near(ACCOUNT, 'suspend(?:ed)?|suspension|unverified|de-?activat\\w*|terminat\\w*|clos(?:ed|ure)|default|on[- ]?hold|frozen|locked|lock|disabled|restrict(?:ed|ions?)|limited|block(?:ed)?|expir\\w*|compromised|unusual|suspicious|unauthori[sz]ed|(?:di)?beku\\p{L}*|pembekuan|disenarai ?hitam\\p{L}*|blacklist|digantung|disekat|tamat tempoh', 50) },
    { id: 'verify-request', weight: 30, title: 'Asks you to verify or update your details',
      why: 'This leads to a form that collects your details.',
      re: near('verify|verification|validate|re-?activate|restore|unlock|update|confirm|sahkan|kemas ?kini', 'accounts?|acc|acct|acount|a/c|identity|(?:your|personal|billing|payment|login) (?:details|information|info|data)|kyc|pan ?card|net ?banking|wallet|online banking|akaun|maklumat (?:anda|peribadi)', 35) },
    { id: 'not-you', weight: 35, title: 'Reports a payment, payee or device you do not know',
      why: 'The alarm is meant to make you use their link or number. Check in the official app instead.',
      re: /\bif (?:this|it|that)?\s*(?:was|were|wasn'?t|is|isn'?t|you)?\s*(?:not|n'?t|did ?n[o']t)?\s*(?:done by|by|made by|request\w*|you)?[^.\n]{0,12}\bnot? ?(?:you|done|recogni[sz]\w*|authori[sz]\w*|request\w*)|\b(?:new|unknown|unrecogni[sz]ed|unusual|suspicious)\s+(?:payee|device|log-?in|sign-?in|activity|transaction|payment)\b|\bjika bukan anda\b/giu },
    { id: 'delivery', weight: 35, title: 'Says a parcel is stuck or needs a payment',
      why: 'Fake courier notices are very common. Type the tracking number into the courier\'s own site.',
      re: near('parcels?|packages?|shipments?|deliver(?:y|ed)|courier|bungkusan|pakej|penghantaran', 'unable|could ?n[o\']t|failed|missed|attempt(?:ed)?|re-?schedule|re-?arrange|held|on hold|detained|customs|returned|unpaid|fees?|charges?|shipping costs?|pay|incomplete|(?:wrong|incorrect|missing) address|update your address|confirm|pending|waiting|tidak dapat|gagal|tertahan|kastam|bayar\\p{L}*', 70) },
    { id: 'money-owed', weight: 32, title: 'Says you owe a fee, bill or fine',
      why: 'Small fees make people enter their card details. Check the bill through the official app or site.',
      re: near('unpaid|over ?due|outstanding|not (?:been )?paid|have not paid|unsuccessful|declined|could not be processed|tunggakan|belum dijelaskan|tertunggak', 'toll|bills?|fees?|invoice|payments?|fines?|tax|charges?|balance|debt|tariff|saman|bil|akaun|bayaran', 45) },
    { id: 'refund', weight: 35, title: 'Promises a refund, rebate or payout',
      why: 'The refund form is there to collect your bank details.',
      re: near('refund|rebate|compensation|reimbursement|grant|relief|cashback|stimulus|benefits?|allowance|pampasan|bayaran balik|bantuan(?: khas)?', 'eligible|entitled|claim|returning|due|pending|receive|recive|collect|owed|issued|submit|approved|qualif(?:y|ied)|kredit|dikreditkan|layak|terima', 60) },
    { id: 'prize', weight: 38, title: 'Says you have won or been selected',
      why: 'You cannot win a draw you did not enter. The next step is usually a fee or a form.',
      re: /\b(?:you(?:'?ve|r)?|your|u|number|anda)\b[^.\n]{0,35}\b(?:won(?!['’]t)|winner|been (?:selected|chosen|picked)|(?:are|were) (?:selected|chosen)|pemenang|memenangi)\b|\b(?:lucky (?:winner|draw|customer)|jackpot|lottery|loteri|giveaway|cabutan bertuah)\b|\bcongrat\w*\b[^\n]{0,60}\b(?:won(?!['’]t)|win|prize|reward|selected|gift|iphone|raffle|cash|claim)\b/giu },
    { id: 'job-offer', weight: 38, title: 'Offers easy work with high pay',
      why: 'Task and part-time job scams pay a little first, then ask for a deposit.',
      re: near('part[- ]?time|work(?:ing)? (?:from|at) home|online job|remote (?:job|work)|hiring|recruit\\w*|job (?:offer|opportunit(?:y|ies)|vacanc(?:y|ies)|position)|employment|kerja (?:sambilan|dari rumah|online)|bekerja (?:dari rumah|dalam talian)|jawatan kosong', 'daily|per day|a day|/day|salary|wages?|earn(?:ing)?s?|income|pay|paid|commission|\\$ ?\\d+|rm ?\\d+|sehari|gaji|pendapatan|komisen|hours?|whats ?app|telegram', 90) },
    { id: 'legal-threat', weight: 38, title: 'Threatens arrest, court or blacklisting',
      why: 'Courts and police do not settle cases by text message. Call the agency on its official number.',
      re: /\b(?:arrest(?:ed)?|warrant|law ?suit|legal (?:action|proceedings|notice)|prosecut\w*|tindakan (?:undang-undang|mahkamah)|panel guaman|waran|blacklist\w*|disenarai ?hitam\p{L}*)\b/giu },
    { id: 'invest', weight: 35, title: 'Offers profit from an investment, loan or crypto',
      why: 'Guaranteed or fast returns are a sign of an investment scam.',
      re: near('invest(?:ment|ing|or)?s?|bitcoin|btc|usdt|crypto\\w*|forex|trading|pelaburan|loans?|pinjaman', 'profits?|returns?|guaranteed|earn(?:ed|ing)?|daily|double|bonus|approved|pre-?approved|instant|withdraw\\w*|untung|pulangan|dijamin|segera|lulus', 60) },
    { id: 'service-cut', weight: 38, title: 'Says a service will be cut off',
      why: 'Utilities do not collect overdue bills through a personal number in a text.',
      re: near('ele[ck]t?ri[ck]\\w*|power|water|gas|internet|broadband|service|bekalan|elektrik', 'dis-?connect\\w*|cut(?: off)?|will be (?:stopped|blocked|terminated)|dipotong|potong', 50) },
    { id: 'new-number', weight: 40, title: 'Claims to be family using a new number',
      why: 'Call the old number first. This story is a common way to ask for a transfer.',
      re: /\b(?:mum|mom|mommy|dad|mak|ayah|abah|ibu)\b[^\n]{0,80}\b(?:new number|new phone|phone (?:is )?(?:broke\w*|lost|smashed|damaged)|lost my phone|broke my phone|nombor baru|telefon (?:rosak|hilang))\b|\b(?:my|this is my|ini) (?:new|temporary) (?:number|phone)\b[^\n]{0,60}\b(?:mum|mom|dad)\b/giu },
    { id: 'login-alert', weight: 32, title: 'Reports a login or a change on your account',
      why: 'It may be a copy of a real alert. Open the app yourself and check your devices there.',
      re: near('log(?:ged)?[- ]?in|sign[- ]?in|password|phone number|passcode|access', 'detected|attempts?|another (?:device|platform|location)|has been changed|was changed|unrecogni[sz]ed', 45) },
    { id: 'found-device', weight: 32, title: 'Says your lost phone was found',
      why: 'Thieves send this to get the Apple ID or Google password of a stolen phone.',
      re: near('iphone|ipad|apple watch|samsung|lost (?:phone|device)', 'found|located|view location|last location|online', 60) },
    { id: 'generic-greeting', weight: 12, title: 'Does not address you by name',
      why: 'Your bank or service provider knows your name.',
      re: /\b(?:dear|hello|hi)\s+(?:valued\s+)?(?:c[ou]+st[ou]?m\w*|user|customer|client|member|consumer|sir|madam|candidate)\b|\b(?:pelanggan|pengguna) yang dihormati\b/giu },
    { id: 'charity-lure', weight: 30, title: 'Uses charity or a festive giveaway as bait',
      why: 'Fake e-wallet packets during Ramadan and Raya use kindness to make people scan or click.',
      re: near('sedekah|rezeki|duit raya|money packet|angpow|ang pow|belanja', 'scan|imbas|qr|klik|click|claim|tuntut|tebus|link|pautan|e-?wallet|tng', 60) },
    { id: 'call-to-link', weight: 14, title: 'Pushes you to a link or number in the message',
      why: 'Use a link or number that you found yourself instead.',
      re: /\b(?:click|tap|follow|visit|go to|klik|tekan|layari|log ?in)\b[^.\n]{0,30}(?:\b(?:link|here|below|pautan|sini)\b|https?:)|\b(?:call|contact|hubungi|hbg|whats ?app|reply)\b[^.\n]{0,25}(?:\b(?:immediately|now|us|segera|officer|customer care|helpline)\b|\d{7,})/giu },
    { id: 'urgency', weight: 18, title: 'Pressures you to hurry',
      why: 'People check less when they feel rushed.',
      re: /\b(?:segera|urgent|cepat|immediately|asap|sekarang juga|hari ini sahaja|today only|last chance|peluang terakhir)\b|\b(?:dalam(?: masa)?|within|in)\s+\d+\s*(?:jam|minit|hours?|minutes?)\b/giu },
    { id: 'secrecy', weight: 25, title: 'Tells you to keep it secret',
      why: 'Scammers do not want you to ask someone else first.',
      re: /\b(?:jangan|don'?t|do not)\s+(?:beritahu|bagitahu|bagitau|cerita|tell)\s+(?:sesiapa|orang|family|keluarga|anyone|bank|polis)/giu },
  ];

  const LURES = ['ask-code', 'account-threat', 'vote', 'free-gift', 'fake-staff', 'photo-bait', 'personal-data', 'approve-login', 'qr-scan',
    'account-problem', 'verify-request', 'not-you', 'delivery', 'money-owed', 'refund', 'prize', 'job-offer', 'legal-threat', 'invest', 'charity-lure', 'service-cut', 'new-number', 'login-alert', 'found-device'];

  const NEGATED_LIST = /\b(?:never|do not|don'?t|jangan)\b[^.!?,;\n]{0,45}\b(?:or|atau)\s+$/i; // "never scan a code or approve ..."
  function isNegated(text, index) { return NEGATED.test(text.slice(Math.max(0, index - 45), index)) || NEGATED_LIST.test(text.slice(Math.max(0, index - 70), index)); }

  /** Sort out what a QR code holds. Payment codes (EMVCo, used by DuitNow) are length-tagged fields, not links. */
  function readQr(payload) {
    const text = String(payload || '').trim();
    if (!/^000201/.test(text)) return { kind: extractLinks(text).length ? 'link' : 'text', text };
    let name = '';
    for (let i = 0; i + 4 <= text.length;) {
      const len = Number(text.slice(i + 2, i + 4));
      if (!Number.isInteger(len)) break;
      if (text.slice(i, i + 2) === '59') name = text.slice(i + 4, i + 4 + len);
      i += 4 + len;
    }
    return { kind: 'payment', text, name };
  }

  function analyze(input) {
    const original = String(input || '');
    const norm = normalize(original);
    const text = norm.text;
    const toOriginal = (s, e) => [norm.map[s], norm.map[e - 1] + 1];
    const found = new Map();
    const add = (sig, span) => {
      const f = found.get(sig.id) || { id: sig.id, weight: sig.weight, title: sig.title, why: sig.why, spans: [] };
      if (span) f.spans.push(span);
      found.set(sig.id, f);
    };

    // Links come from the original text, so look-alike letters in a domain stay visible.
    const links = extractLinks(original);
    let unofficial = false;
    for (const link of links) {
      const { signals, official } = inspectLink(link);
      link.official = official;
      link.signals = signals;
      if (!official) unofficial = true;
      signals.forEach((s) => add(s, [link.start, link.end]));
    }

    const insideLink = ([s, e]) => links.some((l) => s >= l.start && e <= l.end);
    for (const rule of RULES) {
      for (const m of text.matchAll(rule.re)) {
        if (rule.negatable && isNegated(text, m.index)) continue;
        const span = toOriginal(m.index, m.index + m[0].length);
        if (insideLink(span)) continue;
        add(rule, span);
      }
    }

    const mixed = [...original.matchAll(/[\p{L}]+/gu)].filter((m) => /[a-z]/i.test(m[0]) && [...m[0]].some((c) => HOMOGLYPHS[c]));
    mixed.forEach((m) => add({ id: 'homoglyph', weight: 45, title: 'Contains fake look-alike letters',
      why: 'Letters from another script are mixed in to get past spam filters.' }, [m.index, m.index + m[0].length]));
    // Zero-width joiner is excluded above because normal emoji use it.
    if (norm.hidden.some((i) => /[\p{L}]/u.test(original[i - 1] || '') && /[\p{L}]/u.test(original[i + 1] || ''))) {
      add({ id: 'hidden-chars', weight: 35, title: 'Contains hidden characters inside words', why: 'People do not normally type like this. It is used to get past filters.' });
    }
    if (unofficial && LURES.some((id) => found.has(id))) {
      add({ id: 'lure-link', weight: 40, title: 'Combines bait with an outside link', why: 'A reason to click, then a link to an unofficial site. This is the most common phishing pattern.' });
    }

    const findings = [...found.values()].sort((a, b) => b.weight - a.weight);
    const score = Math.round(100 * (1 - findings.reduce((p, f) => p * (1 - f.weight / 100), 1)));
    const level = score >= 65 ? 'high' : score >= 25 ? 'medium' : 'low';

    const hasLoginCode = /\b(?:login code|kod (?:log ?masuk|login)|verification code|web login code)\b[^\n]{0,20}\b[\d-]{4,8}\b/i.test(text);
    const usernames = [...new Set([...original.matchAll(/(?<![\w./@])@([a-z][\w]{3,31})\b(?!\.\w)/gi)].map((m) => '@' + m[1]))];
    const phones = [...new Set([...original.matchAll(/(?<![\w/.-])(?:\+?6?0)1\d[- ]?\d{3,4}[- ]?\d{4}(?!\d)/g)].map((m) => m[0]))];
    return { score, level, findings, links, usernames, phones, hasLoginCode };
  }

  /** Make a link unclickable so it is safe to paste in a report. */
  function defang(s) { return s.replace(/^http/i, 'hxxp').replace(/\./g, '[.]'); }

  const EXECUTABLE_EXT = /\.(apk|xapk|apks|exe|scr|msi|bat|cmd|vbs|js|jar|dmg|pkg)$/i;

  /** Identify a file by its content. head/tail: Uint8Array. The file is never opened or run. */
  function inspectFile(name, head, tail) {
    const latin = (b) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return s; };
    const start = latin(head.subarray(0, 8));
    let type = 'unknown';
    if (start.startsWith('PK')) type = (latin(head) + latin(tail)).includes('AndroidManifest.xml') ? 'apk' : 'zip';
    else if (start.startsWith('MZ')) type = 'exe';
    else if (start.startsWith('%PDF')) type = 'pdf';
    else if (start.startsWith('\x89PNG')) type = 'png';
    else if (start.startsWith('\xFF\xD8\xFF')) type = 'jpg';

    const notes = [];
    let level = 'low';
    const program = type === 'apk' || type === 'exe';
    if (program || EXECUTABLE_EXT.test(name)) {
      level = 'high';
      notes.push(type === 'apk' ? 'This is an Android app (APK). Do not install it if it came through a chat.' : 'This file can run a program. Do not open it.');
    }
    if (program && !EXECUTABLE_EXT.test(name)) notes.push('The file name hides its real type. That is a sign of bad intent.');
    if (/\.(pdf|jpe?g|png|docx?|xlsx?|mp4)\.[a-z0-9]{2,4}$/i.test(name)) {
      level = 'high';
      notes.push('The file name has two endings, such as "receipt.pdf.apk", so it looks like a document.');
    }
    if (type === 'zip' && level === 'low' && !/\.(docx|xlsx|pptx)$/i.test(name)) {
      level = 'medium';
      notes.push('This is an archive. Look at what is inside before you open anything.');
    }
    if (!notes.length) notes.push('This is not an app, but documents can also contain harmful links or content.');
    return { type, level, notes };
  }

  return { analyze, inspectFile, readQr, defang, normalize, extractLinks, SHORTENERS, OPEN_PUBLISHING };
});
