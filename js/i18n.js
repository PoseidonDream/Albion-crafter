// English / Turkish. The pages are written in English; in Turkish this module translates the text
// and the placeholder / title / label attributes as the pages draw them (a MutationObserver), and
// swaps item names for the game's own Turkish names (data/names-tr.json).
const KEY = 'aoc.lang';
export const lang = (() => { try { return localStorage.getItem(KEY) === 'tr' ? 'tr' : 'en'; } catch { return 'en'; } })();

const TR = {
  // pages and header
  'Albion Crafter': 'Albion Crafter', 'Crafting': 'Üretim', 'Refining': 'Arıtma', 'Trade': 'Ticaret', 'Laborers': 'İşçiler', 'Your levels': 'Seviyelerin',
  'Crafting · Albion Crafter': 'Üretim · Albion Crafter', 'Refining · Albion Crafter': 'Arıtma · Albion Crafter', 'Trade · Albion Crafter': 'Ticaret · Albion Crafter',
  'Laborers · Albion Crafter': 'İşçiler · Albion Crafter', 'Your levels · Albion Crafter': 'Seviyelerin · Albion Crafter',
  'Refresh': 'Yenile', 'Refresh prices': 'Fiyatları yenile', 'Loading…': 'Yükleniyor…', 'Character': 'Karakter', 'Game server': 'Oyun sunucusu', 'Pages': 'Sayfalar',
  'No character yet': 'Henüz karakter yok', '+ Add a character…': '+ Karakter ekle…', '✓ Saved': '✓ Kaydedildi', 'Not saved: browser storage is off': 'Kaydedilemedi: tarayıcı depolaması kapalı',
  'Your character: levels and focus are saved per character': 'Karakterin: seviyeler ve odak karakter başına kaydedilir',
  'Your character: settings are saved per character': 'Karakterin: ayarlar karakter başına kaydedilir',
  'Your levels and settings are saved in this browser': 'Seviyelerin ve ayarların bu tarayıcıda kaydedilir',
  'Europe': 'Avrupa', 'Americas': 'Amerika', 'Asia': 'Asya',
  '☀ Light': '☀ Açık', '☾ Dark': '☾ Koyu', 'Switch to the light theme': 'Açık temaya geç', 'Switch to the dark theme': 'Koyu temaya geç',
  // calculator
  'Calculator': 'Hesap makinesi', 'Copy': 'Kopyala', 'Copied': 'Kopyalandı', 'Hide the calculator': 'Hesap makinesini gizle', 'Hide': 'Gizle',
  'Copy the result': 'Sonucu kopyala', 'Sum to work out': 'Hesaplanacak işlem', 'Earlier results': 'Önceki sonuçlar', 'Use this result': 'Bu sonucu kullan',
  'Check the sum': 'İşlemi kontrol et', 'Take off the market tax and fees': 'Pazar vergisini ve ücretlerini düş',
  'Sell now with Premium: 4% tax': 'Premium ile hemen sat: %4 vergi', 'Sell order with Premium: 4% tax + 2.5% setup fee': 'Premium ile satış emri: %4 vergi + %2,5 kurulum ücreti',
  'Sell order without Premium: 8% tax + 2.5% setup fee': 'Premium olmadan satış emri: %8 vergi + %2,5 kurulum ücreti',
  // crafting controls
  'Category': 'Kategori', 'All categories': 'Tüm kategoriler', '★ Favorites': '★ Favoriler', 'Tier': 'Kademe', 'Enchantment': 'Efsun',
  'Shop for materials in': 'Malzemeleri nereden al', 'Craft city only': 'Sadece üretim şehri', '+1 city': '+1 şehir', '+2 cities': '+2 şehir', 'Any city': 'Herhangi bir şehir',
  'Sell in': 'Satış yeri', 'Craft city': 'Üretim şehri', 'Best city': 'En iyi şehir', "Don't sell in Caerleon": "Caerleon'da satma",
  'Never pick Caerleon or its Black Market as the best place to sell': "Caerleon'u ve Karaborsa'yı asla en iyi satış yeri seçme",
  'Never pick Caerleon as the best place to sell': "Caerleon'u asla en iyi satış yeri seçme",
  "Don't buy in Caerleon": "Caerleon'da alma",
  'Never buy materials or mounts in Caerleon: not on your trip, as the cheapest city or in the one-city totals. Items crafted in Caerleon get their materials from the cheapest other city. Clicking a Caerleon price still buys there.':
    "Caerleon'da asla malzeme ya da binek alma: ne yolculuğunda, ne en ucuz şehir olarak, ne de tek şehir toplamlarında. Caerleon'da üretilen eşyaların malzemeleri en ucuz başka şehirden gelir. Bir Caerleon fiyatına tıklarsan yine oradan alınır.",
  'Never sell in Caerleon or its Black Market: items crafted in Caerleon sell in the best other city. Clicking a Caerleon price still sells there.':
    "Caerleon'da ya da Karaborsa'da asla satma: Caerleon'da üretilen eşyalar en iyi başka şehirde satılır. Bir Caerleon fiyatına tıklarsan yine orada satılır.",
  'Never buy in Caerleon: not as the cheapest city, in the one-city totals or for mounts': "Caerleon'da asla alma: ne en ucuz şehir olarak, ne tek şehir toplamlarında, ne de binekler için",
  'Never buy in Caerleon': "Caerleon'da asla alma", 'Never sell in Caerleon or its Black Market': "Caerleon'da ya da Karaborsa'da asla satma",
  'Never pick Caerleon as the cheapest place to buy empty journals': "Boş günlükleri almak için Caerleon'u asla en ucuz yer seçme",
  'Never pick Caerleon as the cheapest place to buy journals': "Günlük almak için Caerleon'u asla en ucuz yer seçme",
  'How many to craft': 'Kaç tane üretilecek', '1 craft': '1 üretim',
  'Each item shows as many crafts as this much silver buys: materials, station fees and empty journals': 'Her eşya, bu kadar gümüşün yettiği kadar üretimle gösterilir: malzemeler, istasyon ücretleri ve boş günlükler', 'Use focus': 'Odak kullan', 'Journals': 'Günlükler', 'More settings': 'Diğer ayarlar', 'Craft in': 'Üretim yeri',
  'Bonus city for each item': 'Her eşya için bonus şehri', 'Cities': 'Şehirler', 'Rests': 'Dinlenme yerleri', 'Hideout or island': 'Sığınak veya ada', 'Hideout bonus, %': 'Sığınak bonusu, %',
  'How you buy materials': 'Malzemeyi nasıl alırsın', 'Buy now (instant)': 'Hemen al (anında)', 'Buy order (wait, cheaper)': 'Alış emri (bekle, daha ucuz)',
  'How you sell': 'Nasıl satarsın', 'Sell order (wait)': 'Satış emri (bekle)', 'Sell now (instant)': 'Hemen sat (anında)', '7-day average': '7 günlük ortalama',
  'Daily bonus': 'Günlük bonus', 'None': 'Yok', 'Station fee per 100 nutrition': '100 besin başına istasyon ücreti', 'Focus you have': 'Sahip olduğun odak',
  'Ignore prices older than': 'Şundan eski fiyatları yok say', '6 hours': '6 saat', '12 hours': '12 saat', '1 day': '1 gün', '2 days': '2 gün', '1 week': '1 hafta', 'Any age': 'Ne kadar eski olursa olsun',
  'Premium (4% tax instead of 8%)': 'Premium (%8 yerine %4 vergi)', 'Premium': 'Premium',
  'Best crafts for this trip': 'Bu yolculuk için en iyi üretimler', 'Your favorites': 'Favorilerin', 'Find an item': 'Eşya ara', 'Find an item: claymore, bag, robe…': 'Eşya ara: kılıç, çanta, cüppe…',
  'All': 'Tümü', 'Profitable': 'Kârlı', 'Only with focus': 'Sadece odakla', 'Loss': 'Zarar', 'No price': 'Fiyat yok', 'Show': 'Göster', 'Sort by': 'Sırala',
  'Download CSV': 'CSV indir', 'Download this list as a spreadsheet file (CSV)': 'Bu listeyi tablo dosyası (CSV) olarak indir',
  'Most profit': 'En çok kâr', 'Silver per focus': 'Odak başına gümüş', 'Best margin': 'En iyi marj', 'Sells fastest': 'En hızlı satan', 'Show more': 'Daha fazla göster',
  'Makes money even without focus': 'Odaksız bile kâr eder', 'Only makes money if you spend focus': 'Sadece odak harcarsan kâr eder', 'Loses money at these prices': 'Bu fiyatlarla zarar eder', 'Some prices are missing': 'Bazı fiyatlar eksik',
  'Add to favorites': 'Favorilere ekle', 'Remove from favorites': 'Favorilerden çıkar',
  'Prices not loading?': 'Fiyatlar yüklenmiyor mu?', 'Load pasted data': 'Yapıştırılan veriyi yükle', 'Forget saved prices': 'Kayıtlı fiyatları unut',
  'Pick an item on the left.': 'Soldan bir eşya seç.', 'Nothing matches. Pick another category or more tiers.': 'Eşleşen yok. Başka bir kategori veya daha fazla kademe seç.',
  'No favorites yet. Click the ☆ next to an item to add it here.': 'Henüz favori yok. Buraya eklemek için bir eşyanın yanındaki ☆ işaretine tıkla.',
  'Loading prices…': 'Fiyatlar yükleniyor…',
  // item panel
  'Every tier and enchantment': 'Tüm kademe ve efsunlar', 'Buy materials': 'Malzeme al', 'Craft': 'Üret', 'Craft and sell': 'Üret ve sat', 'Sell': 'Sat', 'Already have': 'Zaten var',
  'Your own stock': 'Kendi stoğun', 'No price yet': 'Henüz fiyat yok', 'You spend': 'Harcadığın', 'You get after tax': 'Vergi sonrası eline geçen', 'Profit': 'Kâr', 'Focus used': 'Kullanılan odak',
  'Days to sell': 'Satış süresi (gün)', 'none': 'yok', 'off': 'kapalı', 'left out': 'dahil değil', 'no price': 'fiyat yok', 'no sales data': 'satış verisi yok',
  'Buy everything in one city': 'Her şeyi tek şehirden al', 'Buy everything in': 'Hepsini al', 'Materials cost': 'Malzeme maliyeti', 'cheapest': 'en ucuz', 'cheapest at live prices': 'canlı fiyatlarla en ucuz', 'No sell order is up there now, so this uses what it sold for there recently. A real price comes first, as on your trip.': 'Orada şu an satış emri yok, bu yüzden orada yakın zamanda satıldığı fiyat kullanılıyor. Yolculuğundaki gibi gerçek fiyat önce gelir.',
  'Carry it: which mount': 'Taşıma: hangi binek', 'Mount': 'Binek', 'Carries (kg)': 'Taşır (kg)', 'Cheapest price': 'En ucuz fiyat', 'Silver per kg': 'Kg başına gümüş', 'Trips': 'Sefer',
  'Plan another weight': 'Başka bir ağırlık planla', 'Back to this load': 'Bu yüke dön', 'Mount prices are the cheapest in any city.': 'Binek fiyatları herhangi bir şehirdeki en ucuz fiyattır.',
  'Prices in every city': 'Her şehirdeki fiyatlar', 'Material': 'Malzeme', 'Price': 'Fiyat', 'Buy now': 'Hemen al', 'Buy order': 'Alış emri', 'Sell order': 'Satış emri', 'Sell now': 'Hemen sat',
  'Sold for': 'Satıldığı fiyat', 'Sold / day': 'Satış / gün', 'your own price': 'kendi fiyatın', 'Back to the best route': 'En iyi rotaya dön',
  'Green is the best price in each row. Click a price to buy or sell there.': 'Yeşil, her satırdaki en iyi fiyattır. Orada almak veya satmak için bir fiyata tıkla.',
  'What do these prices mean?': 'Bu fiyatlar ne anlama geliyor?', 'Posting orders': 'Emir vermek', '✓': '✓',
  'The cheapest price someone is selling for. You get the items instantly.': 'Birinin sattığı en ucuz fiyat. Eşyaları hemen alırsın.',
  'The cheapest price someone is selling for. You get it instantly.': 'Birinin sattığı en ucuz fiyat. Hemen alırsın.',
  'Sell instantly to the highest buy order. Tax only, usually less money.': 'En yüksek alış emrine hemen sat. Sadece vergi, genelde daha az para.',
  'What it actually sold for on average over the last 7 days, from Normal to Outstanding quality (they sell for about the same). If none sold in 7 days, the last 4 weeks.': 'Son 7 günde Normal ile Seçkin kalite arasında ortalama gerçekte satıldığı fiyat (bunlar aşağı yukarı aynı fiyata satılır). 7 günde hiç satılmadıysa son 4 hafta.',
  'Make the materials yourself': 'Malzemeleri kendin yap', 'You need': 'Gereken', 'Buy at': 'Alış fiyatı', 'Refine, no focus': 'Arıt, odaksız', 'Refine with focus': 'Odakla arıt', 'Saves': 'Kazanç',
  'Refine them from raw resources in their bonus city instead of buying them.': 'Satın almak yerine onları bonus şehirlerinde ham kaynaktan arıt.',
  'Buying the refined materials is cheaper than refining them at these prices.': 'Bu fiyatlarla arıtılmış malzemeyi almak arıtmaktan daha ucuz.',
  'Enchant it yourself': 'Kendin efsunla', 'Craft directly': 'Doğrudan üret', 'Craft .0 + enchant': '.0 üret + efsunla', 'Cheaper': 'Daha ucuz', 'Sells for, after tax': 'Vergi sonrası satış', 'Enchant .0': '.0 efsunla',
  'Craft the plain .0 item and use runes (.1), souls (.2) and relics (.3), instead of crafting with enchanted materials. Per item, buying in as many cities as your trip.': 'Efsunlu malzemeyle üretmek yerine düz .0 eşyayı üret ve rün (.1), ruh (.2) ve kalıntı (.3) kullan. Eşya başına, yolculuğundaki kadar şehirden alarak.',
  'Quality': 'Kalite', 'Chance': 'Şans', 'Normal': 'Normal', 'Good': 'İyi', 'Outstanding': 'Seçkin', 'Excellent': 'Mükemmel', 'Masterpiece': 'Şaheser',
  'Crafted items sometimes come out better than Normal and sell for more.': 'Üretilen eşyalar bazen Normalden iyi çıkar ve daha pahalıya satılır.',
  'Loading prices for each quality…': 'Her kalite için fiyatlar yükleniyor…', 'Price trend': 'Fiyat eğilimi', 'Loading 30 days of sales…': '30 günlük satışlar yükleniyor…',
  'Average price (line) and how many sold of every quality (bars) each day, last 30 days.': 'Son 30 gün, her gün ortalama fiyat (çizgi) ve her kaliteden satılan adet (çubuklar).',
  'No sales recorded in the last 30 days.': 'Son 30 günde satış kaydı yok.', 'No sales in this city in the last 30 days.': 'Bu şehirde son 30 günde satış yok.',
  'Quick fill': 'Hızlı doldur', 'Level': 'Seviye', 'Clear': 'Temizle', 'Mastery': 'Ustalık', 'all items': 'tüm eşyalar', 'no reduction': 'azalma yok',
  'Enter all your levels on one page →': 'Tüm seviyelerini tek sayfada gir →', 'All your levels →': 'Tüm seviyelerin →',
  // refining
  'Metal bars': 'Metal külçeler', 'Planks': 'Kalaslar', 'Cloth': 'Kumaş', 'Leather': 'Deri', 'Stone blocks': 'Taş bloklar', 'Resource': 'Kaynak', 'Settings': 'Ayarlar',
  'How you buy': 'Nasıl alırsın', 'Buy in': 'Alış yeri', 'Refining city': 'Arıtma şehri', 'Cheapest city': 'En ucuz şehir', 'Daily bonus today': 'Bugünkü günlük bonus',
  'Station fee': 'İstasyon ücreti', 'Focus': 'Odak', 'Profit, no focus': 'Kâr, odaksız', 'Profit, focus': 'Kâr, odaklı', 'Silver / focus': 'Gümüş / odak',
  'Best use of your focus': 'Odağını en iyi nasıl kullanırsın', 'Refining and crafting': 'Arıtma ve üretim', 'No focus': 'Odaksız', 'Skip': 'Geç', 'craft': 'üretim',
  'Profit per unit': 'Birim başına kâr', 'Scenario': 'Senaryo', 'Return': 'Geri dönüş', 'Cost': 'Maliyet', 'Margin': 'Marj', 'Per 1,000': '1.000 başına', 'Plan a batch': 'Parti planla',
  'Units': 'Adet', 'For your silver': 'Gümüşüne göre', '1,000 refines': '1,000 arıtma', 'over': 'fazla',
  'As many refines as this much silver buys, materials and station fees included': 'Bu kadar gümüşün yettiği kadar arıtma; malzemeler ve istasyon ücretleri dahil',
  'Type the silver to spend at the top and this shows as many refines as it buys.': 'Yukarıya harcanacak gümüşü yaz; burada o gümüşün yettiği kadar arıtma gösterilir.',
  'Sets the silver to what that many refines cost': 'Gümüşü o kadar arıtmanın maliyetine ayarlar', 'As many as my focus allows': 'Odağımın yettiği kadar', 'All five resources': 'Beş kaynağın hepsi', 'Your settings': 'Senin ayarların', 'Your settings, with focus': 'Senin ayarların, odakla',
  'Daily bonus +10%': 'Günlük bonus +%10', 'Daily bonus +20%': 'Günlük bonus +%20', 'Daily bonus +20%, with focus': 'Günlük bonus +%20, odakla', 'Total cost': 'Toplam maliyet',
  '+20% day': '+%20 günü', 'profitable as is': 'olduğu gibi kârlı', 'only on a daily bonus day': 'sadece günlük bonus gününde', 'only with focus': 'sadece odakla', 'loses silver': 'gümüş kaybettirir',
  // trade
  'What to trade': 'Ne ticareti yapılacak', 'Resources': 'Kaynaklar', 'Refined resources (bars, planks, cloth…)': 'Arıtılmış kaynaklar (külçe, kalas, kumaş…)', 'Raw resources (ore, logs, fiber…)': 'Ham kaynaklar (cevher, kütük, lif…)',
  'You carry with': 'Taşıma aracı', 'Carry weight (kg)': 'Taşıma kapasitesi (kg)', 'Silver to spend': 'Harcanacak gümüş', 'Sells within (days)': 'Kaç günde satılır', 'Avoid Caerleon': "Caerleon'dan kaçın",
  'Skip Caerleon and its Black Market for buying and selling': "Alış ve satışta Caerleon'u ve Karaborsa'yı atla", 'Buy no more than the destination sells, or the market you buy in sells, in this many days (0 = no limit)': 'Hedefin ya da aldığın pazarın bu kadar günde sattığından fazlasını alma (0 = sınır yok)',
  'Best trips': 'En iyi seferler', 'Take': 'Alınacak', 'No trip between two cities makes money at these prices.': 'Bu fiyatlarla iki şehir arasında kâr eden sefer yok.',
  'Set a carry weight, your silver or the days to sell in to plan a trip.': 'Sefer planlamak için taşıma ağırlığı, gümüşün ya da satış günlerini gir.',
  'A trip buys several items in one city and sells them all in another, filling your mount and your silver: each item up to what sells in the days you set, the ones that make the most for the weight and silver they take first. Click a trip to see what to buy.':
    'Bir sefer, bir şehirde birkaç eşya alıp hepsini başka bir şehirde satar; bineğini ve gümüşünü doldurur: her eşyadan belirlediğin günlerde satılan kadar, kapladığı ağırlık ve gümüşe göre en çok kazandıranlar önce. Ne alacağını görmek için bir sefere tıkla.',
  'Your trip': 'Yolculuğun', 'Best trades': 'En iyi ticaretler', 'Most profit per trip': 'Sefer başına en çok kâr', 'Most profit each': 'Tanesi başına en çok kâr', 'Item': 'Eşya',
  'Profit each': 'Tanesi başına kâr', 'Sold / day there': 'Orada satış / gün', 'Per trip': 'Sefer başına', 'no limit': 'sınır yok', 'slow': 'yavaş',
  "Craft no more of an item than its sell city sells in this many days, at the last 7 days' pace. Leave it empty for no limit.": 'Bir eşyadan, satılacağı şehrin son 7 günün hızıyla bu kadar günde sattığından fazlasını üretme. Sınır istemiyorsan boş bırak.',
  "Refine no more than the sell city sells in this many days, at the last 7 days' pace. Leave it empty for no limit.": 'Satılacağı şehrin son 7 günün hızıyla bu kadar günde sattığından fazlasını arıtma. Sınır istemiyorsan boş bırak.',
  'Each trade buys as many as this much silver pays for, unless your mount or the sales limit stops it first. Leave it empty for no limit.': 'Her ticaret, binek ya da satış sınırı önce durdurmazsa bu kadar gümüşün yettiği kadar alır. Sınır istemiyorsan boş bırak.', 'Where you sell, and under it where you buy: how many sold a day there, every quality, over the last 7 days': 'Sattığın yerde, altında da aldığın yerde günde kaç tane satıldığı (her kalite, son 7 gün)', 'Trip profit': 'Sefer kârı', 'Another weight': 'Başka bir ağırlık', 'no data': 'veri yok',
  'Profit each = what it sells for after tax and fees − what it costs. Per trip = as many as your mount carries, your silver buys, the destination sells and the market you buy in sells in the days you set, whichever is fewest (the cheapest listing is often only a few). Travel time and danger aren\'t counted: routes through Caerleon cross red zones.':
    'Tanesi başına kâr = vergi ve ücretlerden sonraki satış − maliyet. Sefer başına = bineğinin taşıdığı, gümüşünün yettiği, hedefin ve aldığın pazarın belirlediğin günlerde sattığı miktarın en küçüğü (en ucuz ilan çoğu zaman sadece birkaç tanedir). Yol süresi ve tehlike hesaba katılmaz: Caerleon üzerinden geçen rotalar kırmızı bölgelerden geçer.',
  // laborers
  'Laborer': 'İşçi', 'Market': 'Pazar', 'Happiness (%)': 'Mutluluk (%)', 'Full journals': 'Dolu günlükler', 'Journal': 'Günlük', 'Empty costs': 'Boş fiyatı', 'Full sells for': 'Dolu satış fiyatı',
  'Laborer brings back': 'İşçinin getirdiği', 'Best': 'En iyisi', 'Over the empty journal': 'Boş günlüğe göre', 'no empty journal price': 'boş günlük fiyatı yok',
  'Each journal tier shows as many empty journals as this much silver buys. Leave it empty to hide that column.': 'Her günlük kademesi, bu kadar gümüşün yettiği kadar boş günlüğü gösterir. Bu sütunu gizlemek için boş bırak.',
  'For your silver: as many empty journals as your silver buys, times what each makes over its price. You still fill each one with fame (gathering or crafting) first, and each laborer works one journal at a time.': 'Gümüşüne göre: gümüşünün yettiği kadar boş günlük, çarpı her birinin fiyatının üstüne kazandırdığı. Her birini önce şöhretle (toplama ya da üretim) doldurman gerekir ve her işçi aynı anda tek günlükle çalışır.', 'Give to laborer': 'İşçiye ver', 'Sell it': 'Sat', 'Best city for each': 'Her biri için en iyi şehir',
  'no sales in 4 weeks': '4 haftadır satış yok',
  '↑ Back to the list': '↑ Listeye dön', '↑ Back to the grid': '↑ Tabloya dön',
  'No full journal sold here in the last 4 weeks: only a listing says it’s worth this much, and it may not sell at that price':
    'Burada son 4 haftada hiç dolu günlük satılmadı: bu kadar ettiğini yalnızca bir ilan söylüyor ve o fiyata satılmayabilir',
  'Most of this is loot that hasn’t sold where it sells in the last 4 weeks: only a listing says it’s worth this much, and it may not sell at that price':
    'Bunun çoğu, satıldığı yerde son 4 haftada hiç satılmamış ganimet: bu kadar ettiğini yalnızca bir ilan söylüyor ve o fiyata satılmayabilir',
  'Buy full for a laborer': 'İşçi için dolu al', 'no full journal price': 'dolu günlük fiyatı yok',
  'Buy full for a laborer: what the laborer brings back minus the cheapest full journal in that market, so you skip filling it with fame. Each laborer still works one journal at a time.':
    'İşçi için dolu al: işçinin getirdiği eksi o pazardaki en ucuz dolu günlük; böylece günlüğü şöhretle doldurman gerekmez. Her işçi yine aynı anda tek günlükle çalışır.',
  'after tax': 'vergi sonrası', 'loot has no prices': 'ganimetin fiyatı yok', "A laborer's happiness, from their house's furniture: 50% to 150%": 'İşçinin evindeki mobilyalardan gelen mutluluğu: %50 ile %150 arası',
  "A laborer brings back the journal's item count (from the game files) × their happiness, each item drawn with its chance; the value is what those items sell for after tax. Empty journals are bought and full ones sold in the market above.":
    'İşçi, günlüğün eşya sayısı (oyun dosyalarından) × mutluluğu kadar eşya getirir, her eşya kendi şansıyla gelir; değer, bu eşyaların vergi sonrası satış fiyatıdır. Boş günlükler yukarıdaki pazardan alınır, dolular orada satılır.',
  // your levels
  'Welcome! Enter your crafting levels': 'Hoş geldin! Üretim seviyelerini gir', 'Done, show me what to craft': 'Tamam, ne üreteceğimi göster', 'Skip for now': 'Şimdilik geç',
  'Find a mastery or item': 'Ustalık veya eşya ara', 'Fill everything': 'Hepsini doldur', 'Set every mastery': 'Tüm ustalıkları ayarla', 'Clear all': 'Hepsini temizle', 'Level for everything': 'Hepsi için seviye',
  'claymore, bag, potion, planks…': 'kılıç, çanta, iksir, kalas…', 'Fill them in': 'Doldur', 'Not now': 'Şimdi değil',
  // categories and masteries
  'Weapons': 'Silahlar', 'Swords': 'Kılıçlar', 'Axes': 'Baltalar', 'Maces': 'Gürzler', 'Hammers': 'Çekiçler', 'War Gloves': 'Savaş Eldivenleri', 'Crossbows': 'Arbaletler', 'Bows': 'Yaylar',
  'Spears': 'Mızraklar', 'Daggers': 'Hançerler', 'Quarterstaffs': 'Uzun Sopalar', 'Shapeshifter Staffs': 'Şekil Değiştirici Asaları', 'Nature Staffs': 'Doğa Asaları', 'Fire Staffs': 'Ateş Asaları',
  'Holy Staffs': 'Kutsal Asalar', 'Arcane Staffs': 'Gizem Asaları', 'Frost Staffs': 'Buz Asaları', 'Cursed Staffs': 'Lanetli Asalar', 'Armor': 'Zırh', 'Plate Helmets': 'Plaka Miğferler',
  'Plate Armor': 'Plaka Zırhlar', 'Plate Boots': 'Plaka Botlar', 'Leather Hoods': 'Deri Başlıklar', 'Leather Jackets': 'Deri Ceketler', 'Leather Shoes': 'Deri Ayakkabılar',
  'Cloth Cowls': 'Kumaş Kukuletalar', 'Cloth Robes': 'Kumaş Cüppeler', 'Cloth Sandals': 'Kumaş Sandaletler', 'Off-hands': 'Yan El', 'Shields': 'Kalkanlar',
  'Tomes, Orbs & Totems': 'Kitaplar, Küreler ve Totemler', 'Torches & Horns': 'Meşaleler ve Borular', 'Bags & Capes': 'Çantalar ve Pelerinler', 'Bags': 'Çantalar', 'Capes': 'Pelerinler',
  'It keeps the quality of the item it’s made from, so it never comes out better than that.': 'Yapıldığı eşyanın kalitesini korur; bu yüzden ondan daha iyi çıkmaz.',
  'Gathering': 'Toplama', 'Tools': 'Aletler', 'Harvester Gear': 'Hasatçı Teçhizatı', 'Skinner Gear': 'Deri Yüzücü Teçhizatı',
  'Miner Gear': 'Madenci Teçhizatı', 'Quarrier Gear': 'Taş Ocağı İşçisi Teçhizatı', 'Lumberjack Gear': 'Oduncu Teçhizatı', 'Fisherman Gear': 'Balıkçı Teçhizatı', 'Potions & Food': 'İksirler ve Yemekler',
  'Potions': 'İksirler', 'Food': 'Yemekler', 'Cooking Ingredients': 'Yemek Malzemeleri', 'Butchering': 'Kasaplık', 'Metal Bars': 'Metal Külçeler', 'Stone Blocks': 'Taş Bloklar',
  'Mounts & Furniture': 'Binekler ve Mobilyalar', 'Mounts': 'Binekler', 'Furniture': 'Mobilyalar', 'Cooking': 'Aşçılık', 'Siege Equipment': 'Kuşatma Teçhizatı', 'Tracking Toolkit': 'İz Sürme Alet Seti',
  'Ore Smelter (metal bars)': 'Cevher Eritici (metal külçeler)', 'Wood Planer (planks)': 'Odun Doğrayıcı (kalaslar)', 'Fiber Weaver (cloth)': 'Lif Dokumacı (kumaş)', 'Hide Tanner (leather)': 'Kürkçü (deri)',
  'Stone Cutter (stone blocks)': 'Taş Kesici (taş bloklar)', 'Mount Trainer (mounts)': 'Binek Eğitmeni (binekler)', 'Harvester (sickle and gear)': 'Hasatçı (orak ve teçhizat)',
  'Skinner (skinning knife and gear)': 'Deri Yüzücü (yüzme bıçağı ve teçhizat)', 'Miner (pickaxe and gear)': 'Madenci (kazma ve teçhizat)', 'Quarrier (stone hammer and gear)': 'Taş Ocağı İşçisi (taş çekici ve teçhizat)',
  'Lumberjack (axe and gear)': 'Oduncu (balta ve teçhizat)', 'Fisherman (fishing rod and gear)': 'Balıkçı (olta ve teçhizat)',
  // longer sentences in the item panel
  'Profit per craft without focus on this trip. Click one to switch.': 'Bu yolculukta odaksız üretim başına kâr. Geçmek için birine tıkla.',
  'Profit per craft with focus on this trip. Click one to switch.': 'Bu yolculukta odakla üretim başına kâr. Geçmek için birine tıkla.',
  'Buying on the way earns': 'Yolda alışveriş etmek', 'The materials weigh': 'Malzemelerin ağırlığı', 'Cheapest mount that carries it in one trip:': 'Tek seferde taşıyan en ucuz binek:',
  'Planning a load of': 'Planlanan yük:', 'Least silver per kg:': 'Kg başına en az gümüş:', 'No single mount carries all of it: split it over the trips below.': 'Tek bir binek hepsini taşıyamaz: aşağıdaki seferlere böl.',
  'No mount prices yet. Press Refresh.': 'Henüz binek fiyatı yok. Yenile’ye bas.',
  "Carry weight is the mount's own load from the game files (Elder's Transport Ox 3,200 kg, Transport Mammoth 22,520 kg); your bag and character carry a bit more. Horses and mules add no carry weight. The Mammoth is the slowest (+30% speed).":
    'Taşıma kapasitesi bineğin oyun dosyalarındaki kendi yüküdür (Yüce Yük Öküzü 3.200 kg, Yük Mamutu 22.520 kg); çantan ve karakterin biraz daha taşır. Atlar ve katırlar taşıma kapasitesi eklemez. Mamut en yavaşıdır (+%30 hız).',
  'The highest price someone is offering. Post your own order at about this price and wait for sellers. Usually cheaper; adds a 2.5% fee.': 'Birinin önerdiği en yüksek fiyat. Kendi emrini bu fiyat civarında ver ve satıcıları bekle. Genelde daha ucuz; %2,5 ücret ekler.',
  'List your items at about the cheapest current price and wait for buyers. 2.5% fee plus tax.': 'Eşyalarını şu anki en ucuz fiyat civarında listele ve alıcıları bekle. %2,5 ücret artı vergi.',
  'List at about the cheapest current price and wait for buyers. 2.5% fee plus tax.': 'Şu anki en ucuz fiyat civarında listele ve alıcıları bekle. %2,5 ücret artı vergi.',
  "How many sold a day in that city, every quality, on average over the last 7 days (or 4 weeks if none sold in 7). Market history only goes up to the last time a player with the data client looked, often days ago, so for items that sell most days it is the last 7 days with data (“data 6 days old”). Selling more than this takes longer; for materials it shows where they're traded most.": 'O şehirde her kaliteden, son 7 günde (7 günde hiç satılmadıysa son 4 haftada) ortalama günde kaç tane satıldığı. Pazar geçmişi yalnızca data client açık bir oyuncunun en son baktığı güne kadar gider, bu çoğu zaman birkaç gün öncedir; bu yüzden neredeyse her gün satılan eşyalarda verisi olan son 7 gündür (“veri 6 günlük”). Bundan fazlasını satmak daha uzun sürer; malzemelerde en çok nerede alınıp satıldığını gösterir.',
  'How many sold a day, every quality, on average over the last 7 days (4 weeks if none sold in 7). For items that sell most days: the last 7 days with data.': 'Her kaliteden, son 7 günde (7 günde hiç satılmadıysa son 4 haftada) ortalama günde kaç tane satıldığı. Neredeyse her gün satılan eşyalarda: verisi olan son 7 gün.',
  'How many sold a day on average over the last 7 days (4 weeks if none sold in 7). For items that sell most days: the last 7 days with data.': 'Son 7 günde (7 günde hiç satılmadıysa son 4 haftada) ortalama günde kaç tane satıldığı. Neredeyse her gün satılan eşyalarda: verisi olan son 7 gün.',
  'Average price it actually sold for over the last 7 days (4 weeks if none sold in 7)': 'Son 7 günde (7 günde hiç satılmadıysa son 4 haftada) gerçekte satıldığı ortalama fiyat',
  'Prices come from players who browse the market with the Albion Data Client running. Run it, look at the missing items in that city’s market in game, then press Refresh prices.': 'Fiyatlar, Albion Data Client açıkken pazara bakan oyunculardan gelir. Onu çalıştır, oyunda eksik eşyalara o şehrin pazarında bak, sonra Fiyatları yenile’ye bas.',
  'Get the Albion Data Client': 'Albion Data Client’ı indir',
  'When the sell city has no price, sell elsewhere': 'Satış şehrinde fiyat yoksa başka yerde sat',
  'Check listings against recent sales': 'İlanları son satışlarla karşılaştır', 'listed high': 'yüksek ilan', 'price jumped': 'fiyat sıçradı',
  'A sell listing more than 1.5 times what the item sold for in that city over the last 7 days (4 weeks if none sold in 7; at least 3 sold) counts at that average instead. The row and the item say when this happens. Applies on every page.': 'Bir satış ilanı, eşyanın o şehirde son 7 günde (7 günde satılmadıysa 4 haftada) satıldığı ortalamanın 1,5 katından fazlaysa (en az 3 satış), yerine o ortalama sayılır. Satır ve eşya bunu belirtir. Tüm sayfalarda geçerlidir.',
  'Copy missing list': 'Eksik listesini kopyala', 'Saved as a file': 'Dosya olarak kaydedildi', 'Any market': 'Herhangi bir pazar',
  'Copy the items with no price, city by city, to look them up in the game market with the Albion Data Client running': 'Fiyatı olmayan eşyaları şehir şehir kopyala; Albion Data Client açıkken oyundaki pazarda onlara bak',
  'With the Albion Data Client running, open each one in that city’s market in game, then press Refresh prices.': 'Albion Data Client açıkken her birini oyunda o şehrin pazarında aç, sonra Fiyatları yenile’ye bas.',
  'With no sell order and no recent sales in the sell city, sell now to a buy order there, or else in the best city that has a price. The row and the item say when this happens.': 'Satış şehrinde satış emri ve yakın tarihli satış yoksa oradaki bir alış emrine hemen sat, o da yoksa fiyatı olan en iyi şehirde sat. Bu olduğunda satır ve eşya bunu belirtir.',
  'The kind of price the calculator is using. Switch it with the buttons above the table.': 'Hesaplamanın kullandığı fiyat türü. Tablonun üstündeki düğmelerle değiştir.',
  'Your trip suggests 1 silver above the top buy order and 1 below the cheapest listing, so yours is first in line.': 'Yolculuğun, en yüksek alış emrinin 1 gümüş üstünü ve en ucuz ilanın 1 altını önerir; böylece seninki sırada ilk olur.',
  'Click a city to plan with it.': 'Planlamak için bir şehre tıkla.', 'Sell it': 'Sat',
  'Avoid Brecilien': "Brecilien'den kaçın", 'Never buy, sell or craft in Brecilien, so nothing has to be carried through the mists': "Brecilien'de asla alma, satma veya üretme; böylece sisler içinden hiçbir şey taşınmaz",
  'From raw resources': 'Ham kaynaktan', 'Buy the raw resources, refine them in their bonus city, then craft. The return rates count at every step, so you buy less than the recipes add up to.': 'Ham kaynakları al, bonus şehirlerinde arıt, sonra üret. Geri dönüş oranları her adımda sayılır; bu yüzden tariflerin toplamından daha azını alırsın.',
  'Buy the lower tier refined': 'Alt kademeyi arıtılmış al', 'Refine it from raw too': 'Onu da hamdan arıt', 'Use focus to refine': 'Arıtırken odak kullan', 'Refine with the focus your crafting leaves over': 'Üretimden artan odakla arıt',
  'Buy': 'Al', 'with focus': 'odakla', '≈ estimate': '≈ tahmini', 'Estimate missing prices from recent sales': 'Eksik fiyatları son satışlardan tahmin et',
  'When a city has no current price, use what it sold for on average over the last 7 days, or 4 weeks if none sold in 7 (marked ≈)': 'Bir şehirde güncel fiyat yoksa, son 7 günde (7 günde hiç satılmadıysa son 4 haftada) ortalama satıldığı fiyatı kullan (≈ ile işaretli)', 'Amount': 'Miktar', 'Price each': 'Birim fiyat', 'Then': 'Sonra', 'How many': 'Kaç tane', 'Where': 'Nerede', 'Return rate': 'Geri dönüş oranı', 'Against buying refined': 'Arıtılmış almaya göre',
  'more from refining yourself': 'kendin arıtınca daha fazla', 'buying refined pays more': 'arıtılmış almak daha kârlı', 'needs refined prices': 'arıtılmış fiyatları gerekli', 'Focus to refine': 'Arıtma odağı',
  'Other materials': 'Diğer malzemeler', 'lower tier, bought refined': 'alt kademe, arıtılmış alınır', 'Lower tier material': 'Alt kademe malzeme',
  "Today's plan": 'Bugünün planı', 'Include crafting (high crafting levels)': 'Üretimi de kat (yüksek üretim seviyeleri)', 'Refine': 'Arıt', 'Refine or craft': 'Arıt veya üret',
  'Open on the Refining page': 'Arıtma sayfasında aç', 'Crafted items in view join the plan. Worth it only if your crafting levels are high': 'Görünen üretim eşyaları da plana katılır. Yalnızca üretim seviyelerin yüksekse değer',
  'refining: open to load prices': 'arıtma: fiyatları yüklemek için aç', 'Loading refining prices…': 'Arıtma fiyatları yükleniyor…', 'Sell within (days)': 'Kaç günde satılsın', 'With focus': 'Odakla', 'Without': 'Odaksız', 'Silver needed': 'Gereken gümüş',
  'Nothing to plan yet.': 'Henüz planlanacak bir şey yok.', 'Best return on silver': 'Gümüşe en iyi getiri', 'Silver per hour': 'Saat başına gümüş',
  'One trip takes (minutes)': 'Bir sefer sürer (dakika)', 'Return on silver': 'Gümüş getirisi', 'Which level to raise next': 'Sıradaki hangi seviyeyi yükseltmeli',
  'Raise': 'Yükselt', 'Levels': 'Seviyeler', 'Focus per craft': 'Üretim başına odak', 'Less focus': 'Daha az odak', 'More crafts a day': 'Günde daha fazla üretim',
  'More silver a day': 'Günde daha fazla gümüş', 'maxed': 'en üstte', 'nothing pays within your silver and what sells': 'gümüşün ve satılanlar içinde kâr eden yok',
  'load prices first': 'önce fiyatları yükle', 'Craft no more of an item than its sell city sells in this many days': 'Bir eşyadan, satış şehrinin bu kadar günde sattığından fazla üretme',
  'Buying, crafting, carrying and selling one batch: used for silver per hour': 'Bir partiyi almak, üretmek, taşımak ve satmak: saat başına gümüş için kullanılır',
  'You typed the focus cost from the game, so the level table is off for this item.': 'Odak maliyetini oyundan yazdın; bu yüzden bu eşya için seviye tablosu kapalı.',
  'Focus per craft shown in game': 'Oyunda görünen üretim başına odak',
  'Counting the chance of a better quality, one sells for about': 'Daha iyi kalite şansı hesaba katılınca bir tanesi ortalama yaklaşık',
  "more after tax. Chances are the game's base ones; your specialization and focus raise them a little. * no listing for that quality, so it counts at the price of the quality below.":
    'vergi sonrası daha fazla eder. Şanslar oyunun temel değerleridir; uzmanlığın ve odağın onları biraz artırır. * O kalitede ilan yok, bir alt kalitenin fiyatından sayılır.',
  'Recipes, focus costs, city bonuses and journals come from the game files (': 'Tarifler, odak maliyetleri, şehir bonusları ve günlükler oyun dosyalarından gelir (',
  '). Return rate = 1 − 1 ÷ (1 + production bonus): city 18%, city specialty +15%, focus +59%, daily bonus +10/20%. Focus cost = base × 0.5^(efficiency ÷ 10,000). Tax 4% with Premium (8% without), plus 2.5% for placing an order. Prices from the':
    '). Geri dönüş oranı = 1 − 1 ÷ (1 + üretim bonusu): şehir %18, şehir uzmanlığı +%15, odak +%59, günlük bonus +%10/20. Odak maliyeti = taban × 0,5^(verimlilik ÷ 10.000). Vergi Premium ile %4 (olmadan %8), emir vermek için +%2,5. Fiyatlar:',
  ", normal quality. Transport and risk aren't counted.": ', normal kalite. Taşıma ve risk hesaba katılmaz.',
  'Prices load from the Albion Online Data Project in your browser. If your network blocks it, open a link, copy the whole page, paste it here and press Load. One link at a time.':
    'Fiyatlar tarayıcında Albion Online Data Project’ten yüklenir. Ağın engelliyorsa bir bağlantıyı aç, tüm sayfayı kopyala, buraya yapıştır ve Yükle’ye bas. Her seferinde bir bağlantı.',
  "Your Destiny Board levels decide how much focus each craft costs. Enter them once here and every profit on the site will match your character. They're saved in this browser, so you won't need to enter them again. Playing more than one character? Add each one with the picker at the top right and they keep their own levels. You can skip this and come back any time from":
    'Kader Tahtası seviyelerin her üretimin ne kadar odak harcadığını belirler. Onları burada bir kez gir; sitedeki her kâr karakterine uyar. Bu tarayıcıda kaydedilirler, tekrar girmen gerekmez. Birden fazla karakterin mi var? Her birini sağ üstteki seçiciden ekle; her biri kendi seviyelerini tutar. Bunu geçip istediğin zaman şuradan dönebilirsin:',
  'at the top.': 'üstte.',
  "Focus cost = base × 0.5^(efficiency ÷ 10,000). Each mastery level gives 30 efficiency, each level of an item's own specialization 250, and every specialization level in the same mastery adds 30 (18 for potions) to all its items. The percentage under each box is how much less focus that item costs with these levels. If a number doesn't match the game, type the focus cost the game shows for that item on the Crafting page.":
    'Odak maliyeti = taban × 0,5^(verimlilik ÷ 10.000). Her ustalık seviyesi 30 verimlilik, eşyanın kendi uzmanlığının her seviyesi 250 verir ve aynı ustalıktaki her uzmanlık seviyesi tüm eşyalarına 30 (iksirlerde 18) ekler. Her kutunun altındaki yüzde, bu seviyelerle o eşyanın ne kadar daha az odak harcadığıdır. Bir sayı oyunla uyuşmazsa, oyunun gösterdiği odak maliyetini Üretim sayfasında o eşya için yaz.',
  // Price rows, labels and help on the crafting and refining pages
  'Cheapest seller: you get it instantly': 'En ucuz satıcı: hemen alırsın',
  'Highest buy order: post yours at this price and wait': 'En yüksek alış emri: kendininkini bu fiyattan ver ve bekle',
  'List at the cheapest current price and wait for a buyer': 'Şu anki en ucuz fiyattan listele ve alıcı bekle',
  'Sell instantly to the highest buy order': 'En yüksek alış emrine hemen sat',
  'Your own sell price': 'Kendi satış fiyatın', 'Level to fill': 'Doldurulacak seviye', 'Selected item': 'Seçili eşya', 'Your character': 'Karakterin',
  'Crafting gear fills Blacksmith, Fletcher, Imbuer and Tinker journals': 'Üretim ekipmanı Demirci, Okçu, Aşılayıcı ve Aletçi günlüklerini doldurur',
  'sold': 'satış', 'and': 've', 'what you make': 'ürettiğin', 'What to rank': 'Neyi sırala', 'Refining levels': 'Arıtma seviyeleri',
  'Silver per 100 nutrition, shown on the station': '100 besin başına gümüş, istasyonda gösterildiği gibi',
  'without focus, or': 'odaksız, ya da', 'without focus. Whole chain:': 'odaksız. Tüm zincir:',
  // tracker
  'Tracker': 'Takip', 'Tracker · Albion Crafter': 'Takip · Albion Crafter', 'Your records are saved in this browser': 'Kayıtların bu tarayıcıda saklanır',
  'Runs': 'Partiler', 'Run': 'Parti', 'Ledger': 'Defter', 'New run': 'Yeni parti', 'No run': 'Parti yok', 'All runs': 'Tüm partiler', 'Which runs': 'Hangi partiler',
  'Open': 'Açık', 'Done': 'Bitti', 'Delete run': 'Partiyi sil', 'Run name': 'Parti adı', 'Run status': 'Parti durumu', 'Selected run': 'Seçili parti',
  'Backup file': 'Yedek dosyası', 'Download backup': 'Yedeği indir', 'Restore from a file': 'Dosyadan geri yükle', 'Undo': 'Geri al', 'Close': 'Kapat', 'Cancel': 'Vazgeç',
  'Use it as an app': 'Uygulama olarak kullan', 'Computer or Android': 'Bilgisayar veya Android', 'iPhone or iPad': 'iPhone veya iPad', 'Without a connection': 'Bağlantı olmadan', 'Your records': 'Kayıtların',
  'Press the Install app button at the top (Chrome or Edge), or pick Install in the browser’s menu. It opens in its own window.': 'Üstteki Uygulamayı yükle düğmesine bas (Chrome veya Edge) ya da tarayıcı menüsünden Yükle’yi seç. Kendi penceresinde açılır.',
  'In Safari, press Share, then Add to Home Screen.': 'Safari’de Paylaş’a, sonra Ana Ekrana Ekle’ye bas.',
  'Every page opens offline once you\'ve opened the site online. The Tracker works fully offline; the other pages use the prices saved the last time they loaded.': 'Siteyi bir kez çevrimiçi açtıktan sonra her sayfa çevrimdışı da açılır. Takip tamamen çevrimdışı çalışır; diğer sayfalar en son yüklendiklerinde kaydedilen fiyatları kullanır.',
  'They stay on this device, in this browser. The installed app and the browser share them. To move them to another device, download a backup on this one and restore it on the other.': 'Bu cihazda, bu tarayıcıda kalırlar. Yüklenen uygulama ile tarayıcı aynı kayıtları kullanır. Başka bir cihaza taşımak için bu cihazda yedeği indir, diğerinde geri yükle.',
  'Your records are kept only in this browser. Clearing site data, a private window or another device starts empty, so download a backup now and then.': 'Kayıtların sadece bu tarayıcıda tutulur. Site verilerini silmek, gizli pencere ya da başka bir cihaz boş başlar; bu yüzden ara sıra yedek indir.',
  'Saved in this browser only: nothing is sent anywhere. Download a backup to keep it safe or move it to another device.': 'Sadece bu tarayıcıda saklanır: hiçbir yere gönderilmez. Güvende tutmak ya da başka cihaza taşımak için yedek indir.',
  'No backup yet. Saved in this browser only.': 'Henüz yedek yok. Sadece bu tarayıcıda saklanır.',
  'Install app': 'Uygulamayı yükle', 'Add Albion Crafter to your home screen or desktop: it opens in its own window and works without a connection': 'Albion Crafter’ı ana ekranına ya da masaüstüne ekle: kendi penceresinde açılır ve bağlantı olmadan çalışır',
  'Track this craft': 'Bu üretimi takip et', 'Start a run on the Tracker with these buys filled in, to record what it really costs and sells for': 'Takip sayfasında bu alımlarla dolu bir parti başlat; gerçek maliyeti ve satış fiyatını kaydet',
  'The Tracker is full. Delete old runs there first.': 'Takip dolu. Önce oradan eski partileri sil.', 'Couldn’t save: browser storage is off or full.': 'Kaydedilemedi: tarayıcı depolaması kapalı ya da dolu.',
  'No runs yet. On the Crafting page, open an item and press Track this craft: a run starts with its buys filled in. Or start an empty one with New run.': 'Henüz parti yok. Üretim sayfasında bir eşya aç ve Bu üretimi takip et’e bas: alımları doldurulmuş bir parti başlar. Ya da Yeni parti ile boş bir tane başlat.',
  'Go to the Crafting page': 'Üretim sayfasına git', 'No finished runs.': 'Bitmiş parti yok.', 'No open runs.': 'Açık parti yok.', 'Pick a run on the left.': 'Soldan bir parti seç.',
  'A run is one batch: what you buy, station fees, transport, journals, focus and what it sells for. The tracker works out the market tax and order fees and shows what you really made.': 'Parti tek bir üretim grubudur: aldıkların, istasyon ücretleri, taşıma, günlükler, odak ve satış fiyatı. Takip pazar vergisini ve emir ücretlerini hesaplar, gerçekte ne kazandığını gösterir.',
  '↑ Back to the runs': '↑ Partilere dön', 'Entries': 'Kayıtlar', 'Change anything to what really happened. Market tax and order fees are worked out for you.': 'Her şeyi gerçekte olduğu gibi değiştir. Pazar vergisi ve emir ücretleri senin için hesaplanır.',
  'Add an entry': 'Kayıt ekle', 'What you’re crafting': 'Ne üretiyorsun', "What you're crafting": 'Ne üretiyorsun', 'Item name': 'Eşya adı', 'Notes': 'Notlar',
  'Spent': 'Harcanan', 'Sales': 'Satışlar', 'Market tax and fees': 'Pazar vergisi ve ücretler', 'Estimate': 'Tahmin', 'from the crafting page': 'üretim sayfasından', 'Sold': 'Satılan',
  'Nothing recorded yet. Add what you buy, pay and sell below.': 'Henüz kayıt yok. Aldıklarını, ödediklerini ve sattıklarını aşağıya ekle.',
  'Profit so far': 'Şimdiye kadarki kâr', 'Real profit': 'Gerçek kâr', ', the same as the estimate.': ', tahminle aynı.',
  'Estimate against what happened': 'Tahmin ve gerçekleşen', 'Line': 'Kalem', 'Real': 'Gerçek', 'Better (+) or worse (−)': 'İyi (+) ya da kötü (−)',
  'Materials': 'Malzemeler', 'Crafted items': 'Üretilen eşyalar', 'Station fees': 'İstasyon ücretleri', 'Transport': 'Taşıma', 'Repairs': 'Tamir', 'Other': 'Diğer',
  'Empty journals': 'Boş günlükler', 'Transport and losses': 'Taşıma ve kayıplar', 'Repairs and other costs': 'Tamir ve diğer giderler', 'Sales after tax': 'Vergi sonrası satışlar',
  'Full journals after tax': 'Vergi sonrası dolu günlükler', 'Leftovers and other income': 'Artanlar ve diğer gelir', 'not in it': 'dahil değil', "The calculator doesn't count this": 'Hesaplayıcı bunu saymaz',
  'Bought materials': 'Malzeme alındı', 'Bought empty journals': 'Boş günlük alındı', 'Lost on the road': 'Yolda kaybedilen', 'Other cost': 'Diğer gider',
  'Sold what you crafted': 'Üretilen satıldı', 'Sold full journals': 'Dolu günlük satıldı', 'Sold leftover materials': 'Artan malzeme satıldı', 'Other income': 'Diğer gelir',
  'Not on the market': 'Pazarda değil', 'No city': 'Şehir yok', 'Hideout': 'Sığınak', 'Mount, travel, hauling…': 'Binek, yol, taşıma ücreti…', 'What you lost': 'Ne kaybettin', 'What it was': 'Neydi',
  'Date': 'Tarih', 'What': 'Ne', 'Item or note': 'Eşya veya not', 'Qty': 'Adet', 'Price each': 'Birim fiyat', 'City': 'Şehir', 'How': 'Nasıl', 'Silver': 'Gümüş', 'Note': 'Not', 'Quantity': 'Miktar',
  'focus': 'odak', 'from the plan': 'plandan', 'Remove this entry': 'Bu kaydı sil', 'No entries yet.': 'Henüz kayıt yok.', 'Focus points': 'Odak puanı', '12,000 or 1.2k': '12,000 veya 1.2k', 'Add': 'Ekle',
  'Lines marked “from the plan” were filled in from the crafting page. Change them to what you really paid.': '“plandan” işaretli satırlar üretim sayfasından dolduruldu. Gerçekte ödediğinle değiştir.',
  'Type the focus points used.': 'Kullanılan odak puanını yaz.', 'Type a quantity.': 'Bir miktar yaz.', 'Type a price, like 12,000 or 1.2k.': 'Bir fiyat yaz, örneğin 12,000 veya 1.2k.',
  'That isn’t a quantity.': 'Bu bir miktar değil.', 'That isn’t a price: type it like 12,000 or 1.2k.': 'Bu bir fiyat değil: 12,000 veya 1.2k gibi yaz.',
  'No item with that name. Pick one from the list.': 'Bu adda eşya yok. Listeden birini seç.',
  'Backup downloaded. Keep the file somewhere safe; Restore from a file reads it back.': 'Yedek indirildi. Dosyayı güvenli bir yerde sakla; Dosyadan geri yükle onu geri okur.',
  'That file is too big to be a tracker backup.': 'Bu dosya takip yedeği olamayacak kadar büyük.', 'That isn’t a tracker backup. Pick a file made with Download backup.': 'Bu bir takip yedeği değil. Yedeği indir ile yapılmış bir dosya seç.',
  'Add them to the ones here': 'Buradakilere ekle', 'Replace everything here': 'Buradakilerin hepsini değiştir',
  'Ledger filters': 'Defter filtreleri', 'Period': 'Dönem', 'Totals per': 'Toplamlar', 'Find': 'Bul', 'item, note or run': 'eşya, not veya parti', 'Download as a spreadsheet': 'Tablo olarak indir',
  'Totals': 'Toplamlar', 'For anything outside a run too: a mount, a repair, silver you were paid.': 'Parti dışındaki her şey için de: binek, tamir, sana ödenen gümüş.', 'Every entry': 'Tüm kayıtlar',
  'All time': 'Tüm zamanlar', 'Today': 'Bugün', 'Last 7 days': 'Son 7 gün', 'Last 30 days': 'Son 30 gün', 'This month': 'Bu ay', 'Day': 'Gün', 'Everything': 'Her şey',
  'Paid': 'Ödenen', 'Got': 'Alınan', 'Net': 'Net', 'Total': 'Toplam', 'Tax and fees': 'Vergi ve ücretler',
  'Paid includes the market tax and order fees, listed on their own. Click a category to list only its entries.': 'Ödenen, ayrıca listelenen pazar vergisini ve emir ücretlerini de içerir. Sadece o kategorinin kayıtlarını görmek için bir kategoriye tıkla.',
  'Click an item to list only its entries.': 'Sadece o eşyanın kayıtlarını görmek için bir eşyaya tıkla.', 'Click a run to list only its entries.': 'Sadece o partinin kayıtlarını görmek için bir partiye tıkla.',
  'Nothing recorded for this.': 'Bunun için kayıt yok.', 'No entries match.': 'Eşleşen kayıt yok.', 'Nothing recorded yet. Start a run, or add an entry above.': 'Henüz kayıt yok. Bir parti başlat ya da yukarıdan kayıt ekle.'
};

const AGO = { m: 'dk', h: 'sa', d: 'gün' };
const PRICE_KIND = { 'Buy now': 'Hemen al', 'Buy order': 'Alış emri', 'Sell order': 'Satış emri', 'Sell now': 'Hemen sat', 'Sold for': 'Satıldığı fiyat' };

// Whole sentences with numbers or names in them: [pattern, replacement]
// Missing and estimated prices on the crafting page
const missTr = t => t.split('; ').map(x => x
  .replace(/^no price for (.+) in (.+)$/, (m, n, c) => `${c === 'any city' ? 'hiçbir şehirde' : c + ' şehrinde'} ${n} için fiyat yok`)
  .replace(/^no sell price in (.+)$/, (m, c) => `${c === 'any city' ? 'hiçbir şehirde' : c + ' şehrinde'} satış fiyatı yok`)
  .replace(/^no price$/, 'fiyat yok')).join('; ');
const estTr = t => t
  .replace(/(.+?) has no current (sell order|buy order) in (.+?): this uses the (7-day|4-week) average it sold for there \(([\d.,]+) a day\)\./,
    (m, n, k, c, w, d) => `${n} için ${c} şehrinde şu an ${k === 'sell order' ? 'satış emri' : 'alış emri'} yok: orada son ${w === '7-day' ? '7 günde' : '4 haftada'} satıldığı ortalama fiyat kullanılıyor (günde ${d}).`)
  .replace(/(.+?) has no current (sell order|buy order) in (.+?): this uses the last price seen there, older than your price age limit\./,
    (m, n, k, c) => `${n} için ${c} şehrinde şu an ${k === 'sell order' ? 'satış emri' : 'alış emri'} yok: orada görülen son fiyat kullanılıyor (fiyat yaşı sınırından eski).`)
  .replace(/No current price in (.+?) for (.+?): estimated from recent sales\./, (m, c, n) => `${c} şehrinde ${n} için güncel fiyat yok: son satışlardan tahmin edildi.`)
  .replace(/ ?Type your own price in the table below to replace it\.$/, ' Yerine kendi fiyatını aşağıdaki tabloya yazabilirsin.');

const PATTERNS = [
  // tracker
  [/^\+ (.+)$/, (m, a) => (TR[a] ? '+ ' + TR[a] : m)],
  [/^Last backup (today|yesterday|(\d+) days ago)\. Saved in this browser only\.$/, (m, w, n) => `Son yedek: ${w === 'today' ? 'bugün' : w === 'yesterday' ? 'dün' : n + ' gün önce'}. Sadece bu tarayıcıda saklanır.`],
  [/^Started (.+?)(?: · plan: ([\d,]+) crafts?(?: in (.+?))?, sell ([\d,]+)(?: in (.+?))?(?: at ([\d,]+))?)?$/,
    (m, d, c, cc, n, sc, p) => `Başlangıç: ${d}` + (c ? ` · plan: ${c} üretim${cc ? ` (${TR[cc] || cc})` : ''}, ${n} satış${sc ? ` (${TR[sc] || sc})` : ''}${p ? ' @ ' + p : ''}` : '')],
  [/^(.+?) · ([\d,]+) entr(?:y|ies)(?: · ([\d,]+) \/ ([\d,]+) sold)?$/, (m, d, n, a, b) => `${d} · ${n} kayıt${a ? ` · ${a} / ${b} satıldı` : ''}`],
  [/^\. If the other ([\d,]+) sell at ([\d,]+), about$/, '. Kalan $1 tanesi $2 fiyattan satılırsa yaklaşık'],
  [/^\(the estimate was ([+−]?[\d,]+)\)\.$/, '(tahmin $1 idi).'],
  [/^than the estimate of ([+−]?[\d,]+)\.$/, '(tahmin: $1).'],
  [/^([\d,]+) (more|less)$/, (m, n, w) => `${n} ${w === 'more' ? 'fazla' : 'az'}`],
  [/^(Added|Removed): ([^·]+?)(?: · (.+))?$/, (m, w, k, l) => `${w === 'Added' ? 'Eklendi' : 'Silindi'}: ${TR[k] || k}${l ? ' · ' + l : ''}`],
  [/^Deleted: (.+)$/, 'Silindi: $1'],
  [/^Delete “(.+)” and its ([\d,]+) entr(?:y|ies)\?$/, '“$1” ve $2 kaydı silinsin mi?'],
  [/^Replace your ([\d,]+) runs? and ([\d,]+) entr(?:y|ies) here with the backup\?$/, 'Buradaki $1 parti ve $2 kayıt yedekle değiştirilsin mi?'],
  [/^This backup has ([\d,]+) runs? and ([\d,]+) entr(?:y|ies)(?:, saved (.+))?\.$/, (m, r, e, d) => `Bu yedekte ${r} parti ve ${e} kayıt var${d ? ` (${d} tarihli)` : ''}.`],
  [/^(Restored|Added) ([\d,]+) runs? and ([\d,]+) entr(?:y|ies)(: you already had everything in it)?\.$/, (m, w, r, e, x) => `${r} parti ve ${e} kayıt ${w === 'Restored' ? 'geri yüklendi' : 'eklendi'}${x ? ': hepsi zaten vardı' : ''}.`],
  [/^The tracker holds up to ([\d,]+) entries\. Download a backup and delete old runs to add more\.$/, 'Takip en fazla $1 kayıt tutar. Daha fazla eklemek için yedek indir ve eski partileri sil.'],
  [/^The tracker holds up to ([\d,]+) runs\. Delete old ones to start more\.$/, 'Takip en fazla $1 parti tutar. Yenilerini başlatmak için eskileri sil.'],
  [/^([\d,]+) entr(?:y|ies), newest first$/, '$1 kayıt, en yeniler önce'],
  [/^Showing the first ([\d,]+) of ([\d,]+)\. Pick a shorter period to see the rest\.$/, '$2 grubun ilk $1 tanesi gösteriliyor. Gerisi için daha kısa bir dönem seç.'],
  [/^([\d,]+) focus(?:, (-?[\d.,]+) silver per focus)?$/, (m, n, x) => `${n} odak${x ? `, odak başına ${x} gümüş` : ''}`],
  [/^The estimate counts the materials left over after the batch \(about ([\d,]+)\) as profit\. Record them under Sold leftover materials if you sell them\.$/, 'Tahmin, partiden sonra artan malzemeleri (yaklaşık $1) kâr sayar. Satarsan Artan malzeme satıldı olarak kaydet.'],
  [/^The estimate used ([\d,]+) focus\.$/, 'Tahmin $1 odak kullandı.'],
  [/^([\d,]+) left$/, '$1 kaldı'],
  [/^([\d,]+) tax and fees$/, '$1 vergi ve ücret'],
  [/^(Buy now|Buy order|Sell order|Sell now|Sold for) in (.+?): (.+)$/, (m, k, c, v) => `${PRICE_KIND[k]} (${TR[c] || c}): ${v}`],
  [/^(Buy now|Buy order|Sell order|Sell now|Sold for) ✓$/, (m, k) => `${PRICE_KIND[k]} ✓`],
  [/^([\d,]+) items · ([\d,]+) crafts each · ([\d,]+) without prices$/, '$1 eşya · her biri $2 üretim · $3 fiyatsız'],
  [/^([\d,]+) items · (?:([\d,]+) silver each(?:, sold within ([\d,]+) days?)?|all that sells in ([\d,]+) days?|1 craft each)(?: · ([\d,]+) without prices)?$/,
    (m, n, g, gd, d, u) => `${n} eşya · ${g ? `her biri ${g} gümüşle${gd ? `, ${gd} günde satılan kadar` : ''}` : d ? `${d} günde satılan kadar` : 'her biri 1 üretim'}${u ? ` · ${u} fiyatsız` : ''}`],
  [/^no sales data in (.+), so none sells within ([\d,]+) days?$/, '$1 şehrinde satış verisi yok; $2 günde satış sayılmaz'],
  [/^only ~([\d.,]+) sell in ([\d,]+) days? in (.+)$/, '$3 şehrinde $2 günde yalnızca ~$1 satılıyor'],
  [/^(.+) has no price in (.+?), so this sells in (.+?) instead, the best city that has one\.$/, '$2 şehrinde $1 için fiyat yok, bu yüzden fiyatı olan en iyi şehirde, $3 şehrinde satılıyor.'],
  [/^(.+) has no price in (.+?), so this sells in (.+?) instead, the best city where it sells\.$/, '$2 şehrinde $1 için fiyat yok, bu yüzden satıldığı en iyi şehirde, $3 şehrinde satılıyor.'],
  [/^(.+) is listed at ([\d,]+) in (.+?), but it sold for ([\d,]+) on average there over the last (7 days|4 weeks), so this counts ([\d,]+)\.$/,
    (m, n, l, c, a, w, p) => `${c} şehrinde ${n} ilanı ${l}, ama son ${w === '7 days' ? '7 günde' : '4 haftada'} orada ortalama ${a} fiyatla satıldı; bu yüzden ${p} sayılıyor.`],
  [/^(.+) is listed at ([\d,]+) in (.+?), but only Excellent and Masterpiece sold there over the last (7 days|4 weeks), for ([\d,]+) on average, so this counts ([\d,]+) \(Normal sells for less\)\.$/,
    (m, n, l, c, w, a, p) => `${c} şehrinde ${n} ilanı ${l}, ama son ${w === '7 days' ? '7 günde' : '4 haftada'} orada yalnızca Mükemmel ve Şaheser satıldı, ortalama ${a} fiyatla; bu yüzden ${p} sayılıyor (Normal daha ucuza satılır).`],
  [/^listed ([\d,]+)$/, 'ilan $1'],
  [/^The best single item makes ([+−\d,]+) a trip$/, 'Tek başına en iyi eşya seferde $1 kazandırır'],
  [/^The Black Market pays ([\d,]+) for (.+) now, ([\d.]+) times what it paid on average over the last (7 days|4 weeks) \(([\d,]+)\): the price jumped lately and may fall back before you sell\.$/,
    (m, p, n, r, w, a) => `Kara Pazar şu an ${n} için ${p} ödüyor; son ${w === '7 days' ? '7 günde' : '4 haftada'} ödediği ortalamanın (${a}) ${r} katı: fiyat son günlerde sıçradı, sen satana kadar geri düşebilir.`],
  [/^The top buy order for (.+) in (.+?) is ([\d,]+), ([\d.]+) times what it sold for there on average over the last (7 days|4 weeks) \(([\d,]+)\): the price jumped lately and may fall back before you sell\.$/,
    (m, n, c, p, r, w, a) => `${c} şehrinde ${n} için en yüksek alış emri ${p}; son ${w === '7 days' ? '7 günde' : '4 haftada'} orada satıldığı ortalamanın (${a}) ${r} katı: fiyat son günlerde sıçradı, sen satana kadar geri düşebilir.`],
  [/^Pays ([\d,]+) now, ([\d.]+) times what it sold for there on average over the last (7 days|4 weeks): the price jumped lately and may fall back before you sell$/,
    (m, p, r, w) => `Şu an ${p} ödüyor; son ${w === '7 days' ? '7 günde' : '4 haftada'} orada satıldığı ortalamanın ${r} katı: fiyat son günlerde sıçradı, sen satana kadar geri düşebilir`],
  [/^jumped, avg ([\d,]+)$/, 'sıçradı, ort. $1'],
  [/^([\d,]+) items? · ([\d,]+)(?: of ([\d,]+))? kg · you spend ([\d,]+)(?: of ([\d,]+))?$/,
    (m, n, k, kk, sp, b) => `${n} eşya · ${k}${kk ? ` / ${kk}` : ''} kg · harcadığın ${sp}${b ? ` / ${b}` : ''}`],
  [/^Listed at ([\d,]+), more than 1\.5 times what (it|Excellent and Masterpiece) sold for there over the last (7 days|4 weeks), so this counts that average$/,
    (m, l, who, w) => `İlan ${l}; orada son ${w === '7 days' ? '7 günde' : '4 haftada'} ${who === 'it' ? '' : 'Mükemmel ve Şaheser '}satıldığı ortalamanın 1,5 katından fazla, bu yüzden o ortalama sayılıyor`],
  [/^Copy missing list \(([\d,]+)\)$/, 'Eksik listesini kopyala ($1)'],
  [/^Albion Crafter: prices to check in game \((.+?), (\d{4}-\d\d-\d\d)\)$/, 'Albion Crafter: oyunda bakılacak fiyatlar ($1, $2)'],
  [/^(.+), to sell:$/, '$1, satmak için:'], [/^(.+), to buy:$/, '$1, almak için:'],
  [/^No sell order is up for (.+) in (.+?), so this sells now to the highest buy order\.$/, '$2 şehrinde $1 için satış emri yok, bu yüzden en yüksek alış emrine hemen satılıyor.'],
  [/^No sales data for (.+) in (.+?), so none counts as selling within ([\d,]+) days?\. This shows one craft\.$/, '$2 şehrinde $1 için satış verisi yok; $3 günde satış sayılmaz. Tek üretim gösteriliyor.'],
  [/^Only about ([\d.,]+) (.+) sell in ([\d,]+) days? in (.+), less than one craft makes\. This shows one craft\.$/, '$4 şehrinde $3 günde yalnızca yaklaşık $1 $2 satılıyor, bir üretimden az. Tek üretim gösteriliyor.'],
  [/^No sales data in (.+?), so none counts as selling within ([\d,]+) days?\. This shows one\.$/, '$1 şehrinde satış verisi yok; $2 günde satış sayılmaz. Tek arıtma gösteriliyor.'],
  [/^Only about ([\d.,]+) sell in ([\d,]+) days? in (.+), less than one refine makes\. This shows one\.$/, '$3 şehrinde $2 günde yalnızca yaklaşık $1 satılıyor, bir arıtmadan az. Tek arıtma gösteriliyor.'],
  [/^All that sells in ([\d,]+) days? in (.+?) \(([\d.,]+) a day\)(?:; your ([\d,]+) silver would buy more)?\.$/,
    (m, d, c, n, g) => `${c} şehrinde ${d} günde satılan kadar (günde ${n})${g ? `; ${g} gümüşün daha fazlasına yeterdi` : ''}.`],
  [/^([\d,]+) crafts sell in ([\d,]+) days?, spending ([\d,]+) \(your ([\d,]+) silver would make ([\d,]+)\)\.$/, '$2 günde $1 üretim satılır, $3 harcarsın ($4 gümüşün $5 üretime yeterdi).'],
  [/^~([\d.,]+) in ([\d,]+) days?$/, '$2 günde ~$1'],
  [/^No more than sells in ([\d,]+) days? at the last 7 days' pace\.$/, 'Son 7 günün hızıyla $1 günde satılandan fazlası yok.'],
  [/^one craft costs ([\d,]+), more than your ([\d,]+) silver$/, 'bir üretim $1 tutuyor, $2 gümüşünden fazla'],
  [/^One craft costs ([\d,]+), more than the ([\d,]+) silver you set, so this shows one craft\.$/, 'Bir üretim $1 tutuyor, ayarladığın $2 gümüşten fazla; bu yüzden tek üretim gösteriliyor.'],
  [/^of your ([\d,]+)$/, '$1 gümüşünden'],
  [/^Plan a batch: ([\d,]+) refines?$/, 'Parti planla: $1 arıtma'],
  [/^(.+) · refine here$/, '$1 · burada arıt'], [/^Place buy orders$/, 'Alış emri ver'],
  [/^Total cost \(resources ([\d,]+) \+ station ([\d,]+)\)$/, 'Toplam maliyet (kaynaklar $1 + istasyon $2)'],
  [/^Sell ([\d,]+) in (.+), after tax$/, (m, n, c) => `${c === 'Black Market' ? 'Kara Pazar' : c} şehrinde ${n} sat, vergi sonrası`],
  [/^Days to sell at the current pace$/, 'Bu hızla satış süresi (gün)'],
  [/^([\d,]+) of ([\d,]+)$/, '$1 / $2'],
  [/^One refine costs ([\d,]+), more than the ([\d,]+) silver you set, so this shows one\.$/, 'Bir arıtma $1 tutuyor, ayarladığın $2 gümüşten fazla; bu yüzden tek arıtma gösteriliyor.'],
  [/^Prices are missing, so this shows ([\d,]+) refines\.$/, 'Fiyatlar eksik; bu yüzden $1 arıtma gösteriliyor.'],
  [/^As many as your ([\d,]+) silver buys \(set at the top\)\.$/, '$1 gümüşünün yettiği kadar (yukarıdan ayarlanır).'],
  [/^Left of your ([\d,]+) silver$/, '$1 gümüşünden kalan'],
  [/^one costs ([\d,]+)$/, 'biri $1'],
  [/^(?:Per (\w+)|Profit for ([\d,]+) silver: as many (\w+)s as it buys \(× how many\)(, focus first)?|Profit for ([\d,]+) (\w+)s(, focus first)?|Profit for all the (\w+)s that sell in ([\d,]+) days? \(× how many\)(, focus first)?), (buying with buy orders|buying instantly), (selling with a sell order|selling instantly), station fee ([\d,]+)\.$/,
    (m, per, silver, su, sf, n, nu, nf, du, d, df, buy, sell, fee) => {
      const u = x => ({ bar: 'külçe', block: 'blok', plank: 'kalas', unit: 'birim' }[x] || x);
      const head = per ? `${u(per)} başına` : silver ? `${silver} gümüşle kâr: yettiği kadar ${u(su)} (× kaç tane)${sf ? ', önce odak' : ''}`
        : d ? `${d} günde satılan tüm ${u(du)} için kâr (× kaç tane)${df ? ', önce odak' : ''}` : `${n} ${u(nu)} için kâr${nf ? ', önce odak' : ''}`;
      return `${head}, ${buy === 'buying instantly' ? 'hemen alarak' : 'alış emriyle alarak'}, ${sell === 'selling instantly' ? 'hemen satarak' : 'satış emriyle satarak'}, istasyon ücreti ${fee}.`;
    }],
  [/^no (?:sell )?price(?: .+)?$/, t => missTr(t)],
  [/^(?:≈ )?(?:.+ has no current (?:sell|buy) order in |No current price in ).+$/, t => estTr(t)],
  [/^Some prices are missing \((.+?)(, and no recent sales there to estimate from)?\), so the profit can’t be worked out yet\. (Try selling in the Best city, or type|Type) your own price in the table below\.$/,
    (m, a, b, c) => `Bazı fiyatlar eksik (${missTr(a)}${b ? ' ve orada tahmin için yakın tarihli satış yok' : ''}), bu yüzden kâr henüz hesaplanamıyor. ${c === 'Type' ? 'K' : 'En iyi şehirde satmayı dene ya da k'}endi fiyatını aşağıdaki tabloya yaz.`],
  [/^None of these has a price where you buy and sell(, and you sell in the craft city: try Best city)?\. Click one to see what's missing or type your own price\.$/,
    (m, c) => `Bunların hiçbirinin aldığın ve sattığın yerde fiyatı yok${c ? '; üretim şehrinde satıyorsun: En iyi şehri dene' : ''}. Neyin eksik olduğunu görmek ya da kendi fiyatını yazmak için birine tıkla.`],
  [/^Your trip: ([\d,]+) crafts?$/, 'Yolculuğun: $1 üretim'],
  [/^([\d,]+) items · ([\d,]+) crafts each$/, '$1 eşya · her biri $2 üretim'],
  [/^(Europe|Americas|Asia) · prices just updated$/, (m, s) => `${TR[s]} · fiyatlar yeni güncellendi`],
  [/^(Europe|Americas|Asia) · prices saved$/, (m, s) => `${TR[s]} · fiyatlar kayıtlı`],
  [/^(Europe|Americas|Asia) · prices from just now$/, (m, s) => `${TR[s]} · fiyatlar az önceki`],
  [/^(Europe|Americas|Asia) · prices from (\d+)([mhd]) ago$/, (m, s, n, u) => `${TR[s]} · fiyatlar ${n} ${{ m: 'dk', h: 'sa', d: 'gün' }[u]} önceki`],
  [/^(Europe|Americas|Asia) · prices (now|\d+[mhd]) old$/, (m, s, a) => `${TR[s]} · fiyatlar ${a === 'now' ? 'yeni' : a.replace(/m$/, ' dk').replace(/h$/, ' sa').replace(/d$/, ' gün') + ' eski'}`],
  [/^Loading (Europe|Americas|Asia) prices (\d+)\/(\d+)$/, (m, s, a, b) => `${TR[s]} fiyatları yükleniyor ${a}/${b}`],
  [/^Buy materials in (.+), craft ([\d,]+) in (.+?) and sell there\.$/, (m, a, n, c) => `Malzemeleri ${a.replace(/ and /g, ' ve ')} şehrinden al, ${c} şehrinde ${n} tane üret ve orada sat.`],
  [/^Buy materials in (.+), craft ([\d,]+) in (.+?), sell in (.+)\.$/, (m, a, n, c, s) => `Malzemeleri ${a.replace(/ and /g, ' ve ')} şehrinden al, ${c} şehrinde ${n} tane üret, ${s} şehrinde sat.`],
  [/^Profit ([+−][\d,]+)$/, 'Kâr $1'], [/^Loss ([+−][\d,]+)$/, 'Zarar $1'],
  [/^\(([+−][\d,]+) each\)\.$/, '(tanesi $1).'],
  [/^Buy everything in (.+)$/, '$1 şehrinden hepsini al'], [/^Shop in 1 more city$/, '1 şehirde daha alışveriş'], [/^Shop in 2 more cities$/, '2 şehirde daha alışveriş'], [/^Shop in any city$/, 'Herhangi bir şehirde alışveriş'],
  [/^Your levels: (.+)$/, (m, a) => `Seviyelerin: ${TR[a] || a}`],
  [/^(.+): full journals$/, '$1: dolu günlükler'],
  [/^([\d,]+) of ([\d,]+) items make money · (.+)$/, (m, a, b, c) => `${b} eşyadan ${a} tanesi kâr ediyor · ${c.replace(/([\d,]+) silver$/, '$1 gümüş').replace(/no silver limit$/, 'gümüş sınırı yok')}`],
  [/^one costs ([\d,]+), more than your ([\d,]+) silver$/, 'biri $1 tutuyor, $2 gümüşünden fazla'],
  [/^costs (≈?[\d,]+) in (.+)$/, '$2 şehrinde $1'],
  [/^(\d+)% of your silver$/, 'gümüşünün %$1 kadarı'],
  [/^([\d,]+) journals? · you spend ([\d,]+)$/, '$1 günlük · $2 harcarsın'],
  [/^([+−][\d,]+) more$/, '$1 daha fazla'],
  [/^(\d+)% happiness · (.+?)(?: · ([\d,]+) silver)?$/, (m, h, c, g) => `%${h} mutluluk · ${c === 'best city for each' ? 'her biri için en iyi şehir' : c}${g ? ` · ${g} gümüş` : ''}`],
  [/^([\d,]+) of ([\d,]+) master(?:ies|y) set$/, '$2 ustalıktan $1 tanesi ayarlı'],
  [/^([+−][\d,]+) \/ craft$/, '$1 / üretim'],
  [/^more than buying everything in (.+)\.$/, 'daha fazla kazandırır (hepsini $1 şehrinden almaya göre).'],
  [/^, ([\d,.]+ kg) of it bought outside (.+)\.$/, ', $1 kadarı $2 dışında alındı.'], [/^, all bought outside (.+)\.$/, ', hepsi $1 dışında alındı.'],
  [/^\(([\d,.]+ kg)\) for$/, '($1) fiyatı'], [/^in (.+?) · (\d+) trips? for this load\.$/, '$1 şehrinde · bu yük için $2 sefer.'], [/^in ([A-Z][A-Za-z ]+)\.$/, '$1 şehrinde.'], [/^in ([A-Z][A-Za-z ]+)$/, '$1 şehrinde'],
  [/^All materials for ([\d,]+) crafts from one market, then carry them to (.+)\. Click a city to plan with it\.$/, 'Tüm malzemeleri ($1 üretim için) tek pazardan al, sonra $2 şehrine taşı. Planlamak için bir şehre tıkla.'],
  [/^All materials for ([\d,]+) (.+) from one market, then carry them to (.+)\. Click a city to plan with it\.$/, '$1 $2 için tüm malzemeleri tek pazardan al, sonra $3 şehrine taşı. Planlamak için bir şehre tıkla.'],
  [/^\(([+−][\d,]+) with focus\)\.$/, '(odakla $1).'], [/^([\d,]+) to sell$/, '$1 satılacak'],
  [/^Buy (\d+) empty (.+?)s?$/, 'Boş günlük al: $1 × $2'], [/^Sell (\d+) full journals?$/, 'Dolu günlük sat: $1'],
  [/^Craft and sell · (.+)$/, 'Üret ve sat · $1'], [/^Craft · (.+)$/, 'Üret · $1'],
  [/^Refining them yourself adds$/, 'Kendin arıtırsan kazanç'], [/^without focus$/, 'odaksız'],
  [/^on average instead of ([\d,]+) \(([+−-]?[\d.]+%)\)\. For your ([\d,]+) that is about$/, 'satılır ($1 yerine, $2). $3 tanen için bu yaklaşık'],
  [/^(Sell order|Sell now) in (.+)$/, (m, a, c) => `${c}: ${a === 'Sell order' ? 'satış emri' : 'hemen sat'}`],
  [/^Last 7 days: (.+?) on average,$/, 'Son 7 gün: ortalama $1,'],
  [/^Last 7 days: (.+?) on average\. About ([\d.,]+) sold a day over 30 days\.$/, 'Son 7 gün: ortalama $1. 30 günde günde yaklaşık $2 satıldı.'],
  [/^Only Excellent or Masterpiece quality sold here in the last 30 days, so there is no price line\. About ([\d.,]+) sold a day\.$/, 'Burada son 30 günde yalnızca Mükemmel ya da Şaheser kalite satıldı, bu yüzden fiyat çizgisi yok. Günde yaklaşık $1 satıldı.'],
  [/^against the 30-day ([\d,]+)\. About ([\d.,]+) sold a day over 30 days\.$/, '(30 günlük ortalama $1). 30 günde günde yaklaşık $2 satıldı.'],
  [/^About ([\d.,]+) sell a day in (.+?)(, last 4 weeks)?( \(data [\d,]+ days old\))?\. (.*)$/, (m, n, c, w, a, rest) => `${c} şehrinde ${w ? 'son 4 haftada ' : ''}günde yaklaşık ${n} satılıyor${a || ''}. ${rest}`],
  [/^Type it to match the game exactly for every tier and enchantment of (.+)\.$/, '$1 için her kademe ve efsunda oyunla birebir eşleşmesi için yaz.'],
  [/^Filling journals loses silver at these prices: a full one sells for ([\d,]+) after tax, less than the ([\d,]+) an empty one costs\. So this leaves them out\.$/, 'Bu fiyatlarla günlük doldurmak gümüş kaybettirir: dolu biri vergiden sonra $1 eder, boş birinin fiyatı olan $2’den az. Bu yüzden günlükler hesaba katılmıyor.'],
  [/^Each craft fills ([\d.]+)% of an? (.+) \(([\d.]+) crafts per journal\)(?:: empty ([\d,]+), full sells for ([\d,]+))?\.$/, (m, p, j, n, e, f) => `Her üretim bir ${j} günlüğünün %${p} kadarını doldurur (günlük başına ${n} üretim)${e ? `: boş ${e}, dolu ${f}` : ''}.`],
  [/^For your ([\d,]+) crafts\.$/, '$1 üretimin için.'],
  [/^([\d,]+) with focus \/ ([\d,]+) without$/, '$1 odakla / $2 odaksız'],
  [/^With ([\d,]+) silver you can make ([\d,]+) crafts, spending ([\d,]+)\.$/, '$1 gümüşle $2 üretim yapabilirsin; $3 harcarsın.'],
  [/^Prices are missing, so the most crafts for ([\d,]+) silver can't be worked out yet\.$/, 'Fiyatlar eksik; $1 gümüşle en fazla kaç üretim yapılacağı henüz hesaplanamıyor.'],
  [/^([\d,]+) silver isn't enough for one craft from raw \(one costs about ([\d,]+)\)\. Showing your ([\d,]+) crafts\.$/, '$1 gümüş hamdan bir üretime yetmiyor (biri yaklaşık $2). $3 üretimin gösteriliyor.'],
  [/^Buy the amounts below, refine in (.+?), then carry the refined materials to (.+) and craft\. Everything you buy weighs (.+)\.$/,
    (m, a, c, w) => `Aşağıdaki miktarları al, ${a.replace(/ and /g, ' ve ')} şehrinde arıt, sonra arıtılmış malzemeleri ${c === 'your hideout' ? 'sığınağına' : c + ' şehrine'} götürüp üret. Aldığın her şey ${w}.`],
  [/^raw ([\d,]+)(?: · other ([\d,]+))? · fees ([\d,]+)$/, (m, r, o, f) => `ham ${r}${o ? ` · diğer ${o}` : ''} · ücretler ${f}`],
  [/^for ([\d,]+) crafts$/, '$1 üretim için'],
  [/^Refining leaves about ([\d,]+) of raw resources over \(the last refine's returns, and rounding up\); that's counted in the profit\.$/, 'Arıtmadan yaklaşık $1 değerinde ham kaynak artar (son arıtmanın geri dönüşü ve yuvarlama); kâra dahildir.'],
  [/^([\d.,]+) items$/, '$1 eşya'],
  [/^([+−][\d,]+) from ([\d,]+) crafts of ([\d,]+) items?, using ([\d,]+) focus and ([\d,]+) silver$/, '$2 üretimden $1 ($3 eşya), $4 odak ve $5 gümüş ile'],
  [/^([+−][\d,]+) from ([\d,]+) refines of ([\d,]+) items?, using ([\d,]+) focus and ([\d,]+) silver$/, '$2 arıtmadan $1 ($3 eşya), $4 odak ve $5 gümüş ile'],
  [/^Refining only: unless your crafting levels are high, focus earns more on refining\. Every refined material, T2–T8 and all enchantments, refined in its bonus city with the buy and sell choices from the Refining page\.(?: Plus the ([\d,]+) crafts in view\.)? Uses your ([\d,]+) focus(?:; Premium adds ([\d,]+) a day)?\. Items without sales data are left out\.$/,
    (m, c, f, p) => `Yalnızca arıtma: üretim seviyelerin yüksek değilse odak arıtmada daha çok kazandırır. Tüm arıtılmış malzemeler, T2–T8 ve tüm efsunlar, kendi bonus şehrinde Arıtma sayfasındaki alış ve satış seçimleriyle arıtılır.${c ? ` Ayrıca görünen ${c} üretim.` : ''} ${f} odağını kullanır${p ? `; Premium günde ${p} ekler` : ''}. Satış verisi olmayan eşyalar dışarıda kalır.`],
  [/^From the ([\d,]+) items in view \(change the category or tiers above\)\. Uses your ([\d,]+) focus(?:; Premium adds ([\d,]+) a day)?\. Items without sales data are left out\.$/,
    (m, n, f, p) => `Görünen ${n} eşyadan (yukarıdan kategori veya kademeyi değiştir). ${f} odağını kullanır${p ? `; Premium günde ${p} ekler` : ''}. Satış verisi olmayan eşyalar dışarıda kalır.`],
  [/^(.+) · sells ~([\d.,]+)\/day in (.+)$/, '$1 · $3 şehrinde günde ~$2 satılıyor'],
  [/^([+−-]?[\d.,]+%) a day while it sells$/, 'satılırken günde $1'], [/^for a ([\d,]+)-minute trip$/, '$1 dakikalık sefer için'],
  [/^Left over after the batch \(the last craft's returns, and rounding up\): (.+), worth about ([\d,]+)\. That's counted in the profit; use it in your next batch\.$/,
    'Partiden artan (son üretimin geri dönüşü ve yuvarlama): $1, değeri yaklaşık $2. Kâra dahil; bir sonraki partide kullan.'],
  [/^For 10 more levels, with ([\d,]+) focus a day \(Premium\) spent on this item\. This item's own specialization saves the most here; the mastery and the other (.+) specializations save a little on every item in it\.$/,
    (m, f, l) => `10 seviye daha için, günde ${f} odak (Premium) bu eşyaya harcanırsa. En çok bu eşyanın kendi uzmanlığı kazandırır; ${TR[l] || l} ustalığı ve diğer uzmanlıklar içindeki her eşyada biraz kazandırır.`],
  [/^(?!Every )(.+) mastery$/, (m, a) => (TR[a] ? `${TR[a]} ustalığı` : m)], [/^Another (.+) specialization$/, (m, a) => `Başka bir ${TR[a] || a} uzmanlığı`],
  [/^Every (.+) mastery$/, (m, a) => `Tüm ${TR[a] || a} ustalıkları`], [/^Fill (.+)$/, (m, a) => `${TR[a] || a} doldur`], [/^All of (.+)$/, (m, a) => `${TR[a] || a} hepsi`], [/^Clear (.+)$/, (m, a) => `${TR[a] || a} temizle`],
  // Crafting page
  [/^Show more \(([\d,]+) left\)$/, 'Daha fazla göster ($1 kaldı)'], [/^Prices (\d+)$/, 'Fiyatlar $1'], [/^Sales history (\d+)$/, 'Satış geçmişi $1'],
  [/^(\d\d-\d\d): ([\d,]+) sold$/, '$1: $2 satıldı'], [/^Average price and sales over (\d+) days$/, '$1 günlük ortalama fiyat ve satışlar'],
  [/^No Normal-quality price in (.+?) yet\. Chances are the game's base ones; your specialization and focus raise them a little\. \* no listing for that quality, so it counts at the price of the quality below\.$/,
    '$1 şehrinde henüz Normal kalite fiyatı yok. Şanslar oyunun temel değerleridir; uzmanlığın ve odağın onları biraz artırır. * O kalitede ilan yok, bir alt kalitenin fiyatından sayılır.'],
  [/^Your ([\d,]+) take about ([\d.,]+) days? to sell at the current pace$/, '$1 tanenin bu hızla satılması yaklaşık $2 gün sürer'],
  [/^Your own price for (.+)$/, '$1 için kendi fiyatın'], [/^using ([\d,]+) focus\. Whole chain:$/, '$1 odakla. Tüm zincir:'],
  [/^What you make weighs (.+?)(?: \(to carry to (.+)\))?\.$/, (m, w, c) => `Ürettiklerin ${w} tutar${c ? ` (${c} şehrine taşınacak)` : ''}.`],
  [/^Buy every material in (.+)$/, '$1 şehrinden tüm malzemeleri al'],
  // Refining page
  [/^\+(\d+)% day$/, '+%$1 günü'],
  [/^(.+) (\d\.\d): (No focus|Focus|No price|Skip|\+\d+% day), (.+)$/, (m, n, te, v, x) => `${n} ${te}: ${TR[v] || v.replace(/^\+(\d+)% day$/, '+%$1 günü')}, ${x}`],
  [/^Green is the best price in each row\. Outlined is (.+?), where you refine\. ✓ marks the price the calculator uses; change it with$/,
    'Her satırda yeşil olan en iyi fiyattır. Çerçeveli olan $1, yani arıttığın yer. ✓ hesaplayıcının kullandığı fiyatı gösterir; değiştirmek için yukarıdaki'],
  [/^above\.(?: Buying in the cheapest cities instead of (.+?) saves about)?$/, (m, c) => `seçenekleri kullan.${c ? ` ${c} yerine en ucuz şehirlerden almak yaklaşık` : ''}`],
  [/^per ([\d,]+)\.$/, (m, n) => `kazandırır (${n.replace(/,/g, '.')} başına).`],
  [/^Sells in (.+?) for ([\d,]+|—)(?: · about ([\d.,]+) sold a day( over the last 4 weeks)?(?: \(data ([\d,]+) days old\))?)?\. Refining doesn’t fill laborer journals: in the game files they fill from gathering or from crafting gear, so there is no journal profit here\.$/,
    (m, c, p, n, w, a) => `${c} şehrinde ${p} fiyatına satılır${n ? ` · ${w ? 'son 4 haftada ' : ''}günde yaklaşık ${n} satılıyor${a ? ` (veri ${a} günlük)` : ''}` : ''}. Arıtma işçi günlüklerini doldurmaz: oyun dosyalarına göre günlükler toplamayla ya da üretim ekipmanı yapımıyla dolar, bu yüzden burada günlük kârı yok.`],
  [/^All (.+) tiers$/, (m, a) => `Tüm ${TR[a] || a} kademeleri`],
  [/^T(\d) has no Destiny Board node; only T4 to T8 do\.$/, 'T$1 için Kader Tahtası düğümü yok; yalnızca T4–T8 için var.'],
  [/^Focus per T(\d) refine in game$/, 'Oyunda T$1 arıtma başına odak'],
  // Your levels page
  [/^([\d,]+) of ([\d,]+) masteries have levels for (.+)\. Everything saves as you type\.$/,
    (m, a, b, c) => `${b} ustalıktan ${a} tanesinin ${c === 'this browser' ? 'bu tarayıcıda' : c + ' için'} seviyesi var. Yazdıkça her şey kaydedilir.`],
  [/^−(\d+)% focus$/, '−%$1 odak'], [/^Level for (.+)$/, (m, a) => `${TR[a] || a} için seviye`],
  // Last, as they are loose: "Sell <item>", "<mastery> levels", "All weapons"
  [/^Sell ([A-ZÇĞİÖŞÜ].*)$/, 'Sat: $1'], [/^(.+) levels$/, (m, a) => (TR[a] ? `${TR[a]} seviyeleri` : m)],
  [/^All ([a-z][a-z &-]*)$/, (m, a) => { const k = Object.keys(TR).find(x => x.toLowerCase() === a); return k ? `Tüm ${TR[k].toLocaleLowerCase('tr')}` : m; }]
];

// Pieces inside longer sentences
const TOKENS = [
  [/^([\d,]+) crafts?, all that sells in ([\d,]+) days? · /, '$1 üretim, $2 günde satılan kadar · '],
  [/^([\d,]+) crafts? · /, '$1 üretim · '],
  [/(\d)\/day\b/g, '$1/gün'], [/ → sell /g, ' → sat: '], [/ \(no price in (.+?)\)/g, ' ($1 şehrinde fiyat yok)'], [/\bslow: ~([\d.,]+) days\b/g, 'yavaş: ~$1 gün'],
  [/ · craft in /g, ' · üretim yeri: '], [/ · return /g, ' · geri dönüş '], [/ · no resources returned\b/g, ' · kaynak geri dönmez'], [/, with focus /g, ', odakla '], [/ focus per craft\b/g, ' odak / üretim'], [/\bfocus each\b/g, 'odak / adet'],
  [/\bwith your focus\b/g, 'odağınla'], [/ per craft · you need /g, ' / üretim · gereken '], [/ per craft\b/g, ' / üretim'], [/\bnever returned\b/g, 'geri dönmez'], [/ per refine\b/g, ' / arıtma'],
  [/^Buy now: /, 'Hemen al: '], [/^Buy order: /, 'Alış emri: '], [/^Sell order: /, 'Satış emri: '], [/^Sell now: /, 'Hemen sat: '], [/^Use your own: /, 'Kendininkini kullan: '],
  [/\(top bid; post at ([\d,]+)\)/, '(en yüksek teklif; $1 ile ver)'], [/\(cheapest listing; list at ([\d,]+)\)/, '(en ucuz ilan; $1 ile listele)'],
  [/\(the (7-day|4-week) average sale( of Excellent and Masterpiece)?; cheapest listing ([\d,]+)\)/, (m, w, hq, l) => `(${hq ? 'Mükemmel ve Şaheser için ' : ''}${w === '7-day' ? '7 günlük' : '4 haftalık'} ortalama satış; en ucuz ilan ${l})`],
  [/^Craft ([\d,]+) × /, 'Üret: $1 × '], [/\(([\d,]+) with focus\)/g, '($1 odakla)'], [/ bonus\b/g, ' bonus'],
  [/ · ≈ no one is selling (.+) there now$/, ' · ≈ $1 orada şu an satışta yok'], [/\bcarry to\b/g, 'taşınacak yer:'], [/\bno price for\b/g, 'fiyatı yok:'], [/\bbuy where you make it: nothing to carry\b/g, 'ürettiğin yerden al: taşıma yok'],
  [/\byour mount is full\b/g, 'binek dolu'], [/\byour silver runs out\b/g, 'gümüş biter'], [/\ball that sells in time\b/g, 'zamanında satılan kadar'], [/\bno sales data there\b/g, 'orada satış verisi yok'],
  [/\ball that sells in (.+?) in time\b/g, '$1 şehrinde zamanında satılan kadar'], [/ · no sales data in (.+)$/, ' · $1 şehrinde satış verisi yok'], [/: no data$/, ': veri yok'],
  [/\bbuy now\b/g, 'hemen al'], [/\bbuy order\b/g, 'alış emri'], [/\bsell order\b/g, 'satış emri'], [/\bsell now\b/g, 'hemen sat'], [/, after tax\b/g, ', vergi sonrası'],
  [/ sell a day in /g, ' satılıyor (gün): '], [/\bitems: /g, 'eşya: '], [/ silver each\b/g, ' gümüş / adet'], [/\bspeed\b/g, 'hız'],
  [/^Silver per focus point\. Spend focus from the top; flat T4–T6 usually pay without it\./, 'Odak puanı başına gümüş. Odağı en üstten harca; düz T4–T6 genelde odaksız kâr eder.'],
  [/ · ~([\d.,]+) days of trading here(, may fill slowly|, likely not all at this price)?/g, (m, d, slow) => ` · burada ~${d} günlük ticaret${slow ? (/fill/.test(slow) ? ', yavaş dolabilir' : ', muhtemelen hepsi bu fiyattan değil') : ''}`],
  [/ · none sold here in 4 weeks(, may not fill|, likely few at this price)/g, (m, x) => ` · burada 4 haftadır satış yok${/fill/.test(x) ? ', dolmayabilir' : ', bu fiyattan muhtemelen az var'}`],
  [/ · ([\d.]+%) a day on your silver/g, ' · gümüşüne günde $1'], [/\/hour\b/g, '/saat'],
  [/ at (≈?[\d,]+)(?= \(|$| ·)/g, ' @ $1'], [/\bTax 4% with Premium\./g, 'Vergi: Premium ile %4.'], [/\bTax 8% without Premium\./g, 'Vergi: Premium olmadan %8.'],
  [/\bStation fee ([\d,]+) per craft\./g, 'İstasyon ücreti: üretim başına $1.'], [/ sold a day over the last 4 weeks\b/g, ' satılıyor (günde, son 4 hafta)'], [/ at about ([\d,]+)$/, ', ortalama $1'], [/ sold a day\b/g, ' satılıyor (günde)'], [/, last 4 weeks\b/g, ', son 4 hafta'], [/ \(data ([\d,]+) days old\)/g, ' (veri $1 günlük)'],
  [/\bfull in (\d+) days?\b/g, '$1 günde dolar'], [/\ba day\b/g, 'günde'], [/\bfocus refills only with Premium\b/g, 'odak sadece Premium ile dolar'],
  [/^([\d,]+) focus(?= ·)/, '$1 odak'], [/ · full$/, ' · dolu'], [/^· refined in (.+?)(?= · )/, '· arıtma yeri: $1'], [/ · refine in (.+?)(?= · )/g, ' · arıtma yeri: $1'],
  [/ · station fee ([\d.,]+) each\b/g, ' · istasyon ücreti $1 / adet'],
  [/, just now\b/g, ', az önce'], [/, (\d+)([mhd]) ago\b/g, (m, n, u) => `, ${n} ${AGO[u]} önce`], [/, now old\b/g, ', yeni'], [/, (\d+)([mhd]) old\b/g, (m, n, u) => `, ${n} ${AGO[u]} eski`],
  [/ \(you avoid Brecilien(; click to use it anyway)?\)/g, (m, c) => ` (Brecilien'den kaçınıyorsun${c ? '; yine de kullanmak için tıkla' : ''})`],
  [/ \(you skip Caerleon when (selling|buying)(; click to (?:sell|buy) here anyway)?\)/g, (m, k, c) => ` (${k === 'selling' ? 'satarken' : 'alırken'} Caerleon'u atlıyorsun${c ? `; yine de burada ${k === 'selling' ? 'satmak' : 'almak'} için tıkla` : ''})`]
];

export function tr(text) {
  if (lang !== 'tr') return text;
  const t = text.replace(/\s+/g, ' ');
  if (TR[t] != null) return TR[t];
  let out = t;
  const p = PATTERNS.find(([re]) => re.test(t));
  if (p) out = t.replace(p[0], p[1]);
  for (const [re, rep] of TOKENS) out = out.replace(re, rep); // also finishes sentences a pattern only began
  out = out.replace(/^([^·]+?) · /, (m, a) => (TR[a.trim()] ? TR[a.trim()] + ' · ' : m)); // "Swords · craft in …"
  return out === t ? text : out;
}

const ATTRS = ['placeholder', 'title', 'aria-label', 'label'];
function translateText(node) {
  const raw = node.nodeValue, t = raw.trim();
  if (!t || !/[A-Za-z]/.test(t)) return;
  const out = tr(t);
  if (out !== t) node.nodeValue = raw.match(/^\s*/)[0] + out + raw.match(/\s*$/)[0];
}
function translateAttrs(el) {
  for (const a of ATTRS) {
    const v = el.getAttribute && el.getAttribute(a);
    if (v && /[A-Za-z]/.test(v)) { const out = tr(v.trim()); if (out !== v.trim()) el.setAttribute(a, out); }
  }
}
function translateTree(root) {
  if (root.nodeType === 3) { translateText(root); return; }
  if (root.nodeType !== 1 || root.closest && root.closest('script,style,[data-no-tr]')) return;
  translateAttrs(root);
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (n.nodeType === 3) { if (!n.parentElement.closest('script,style,[data-no-tr]')) translateText(n); }
    else translateAttrs(n);
  }
}

// Turkish item names, and specialization names keyed "line|spec" as in D.specs (D.specsEn keeps the English ones)
export async function localizeData(D) {
  if (lang !== 'tr' || !D) return;
  try {
    const r = await fetch('data/names-tr.json');
    if (!r.ok) return;
    const names = await r.json();
    if (D.specs) D.specsEn = { ...D.specs };
    for (const [k, v] of Object.entries(names)) {
      if (!k.includes('|')) D.names[k] = v;
      else if (D.specs && k in D.specs) D.specs[k] = v;
    }
  } catch { /* English names stay */ }
}

function mount() {
  const bar = document.querySelector('.bar-right');
  if (bar && !document.getElementById('langBtn')) {
    bar.insertAdjacentHTML('beforeend', `<button type="button" class="btn theme-btn" id="langBtn" data-no-tr title="${lang === 'tr' ? 'Switch to English' : 'Türkçeye geç'}">${lang === 'tr' ? 'EN' : 'TR'}</button>`);
    document.getElementById('langBtn').addEventListener('click', () => {
      try { localStorage.setItem(KEY, lang === 'tr' ? 'en' : 'tr'); } catch { /* ignore */ }
      location.reload();
    });
  }
  if (lang !== 'tr') return;
  document.documentElement.lang = 'tr';
  document.title = tr(document.title);
  translateTree(document.body);
  new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'childList') m.addedNodes.forEach(translateTree);
      else if (m.type === 'characterData') translateText(m.target);
      else if (m.type === 'attributes') translateAttrs(m.target);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
}
